package services

import (
	"testing"
	"time"

	"github.com/rusik69/govnogit/backend/internal/models"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestOrganizationService_SearchOrganizations(t *testing.T) {
	// Setup test database
	db := setupTestDB(t)
	defer db.Close()

	orgService := NewOrganizationServiceWithDB(db)
	userService := NewUserServiceWithDB(db)

	// First create an admin user to have permissions for creating other users
	adminUser := &models.User{
		Username: "admin",
		Email:    "admin@example.com",
		Role:     models.RoleAdmin,
		IsActive: true,
	}
	
	// Create admin user directly in database without permission check
	query := `
		INSERT INTO users (username, email, password_hash, role, is_active, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?)
	`
	now := time.Now()
	result, err := userService.db.Exec(query, adminUser.Username, adminUser.Email, "hashed_password", adminUser.Role, true, now, now)
	require.NoError(t, err)
	adminIDInt64, err := result.LastInsertId()
	require.NoError(t, err)
	adminID := int(adminIDInt64)

	// Create test user
	user, err := userService.CreateUser(&models.User{
		Username: "testuser",
		Email:    "test@example.com",
		Role:     models.RoleUser,
		IsActive: true,
	}, "password123", adminID)
	require.NoError(t, err)

	// Create test organizations
	testOrgs := []struct {
		name        string
		displayName string
		description string
		location    string
	}{
		{
			name:        "acme-corp",
			displayName: "ACME Corporation",
			description: "Leading technology company",
			location:    "San Francisco, CA",
		},
		{
			name:        "tech-startup",
			displayName: "Tech Startup Inc",
			description: "Innovative software solutions",
			location:    "Austin, TX",
		},
		{
			name:        "consulting-firm",
			displayName: "Consulting Firm LLC",
			description: "Business consulting services",
			location:    "New York, NY",
		},
	}

	var createdOrgs []*models.Organization
	for _, orgData := range testOrgs {
		org, err := orgService.CreateOrganization(orgData.name, orgData.displayName, orgData.description, user.ID)
		require.NoError(t, err)

		// Update with location
		updatedOrg, err := orgService.UpdateOrganization(org.ID, org.Name, org.DisplayName, org.Description, "", "", orgData.location, user.ID)
		require.NoError(t, err)
		createdOrgs = append(createdOrgs, updatedOrg)
	}

	tests := []struct {
		name     string
		filters  OrganizationSearchFilters
		expected int
		checkFn  func(t *testing.T, orgs []*OrganizationWithStats)
	}{
		{
			name: "search by name",
			filters: OrganizationSearchFilters{
				Query: "acme",
			},
			expected: 1,
			checkFn: func(t *testing.T, orgs []*OrganizationWithStats) {
				assert.Equal(t, "acme-corp", orgs[0].Name)
			},
		},
		{
			name: "search by display name",
			filters: OrganizationSearchFilters{
				Query: "Corporation",
			},
			expected: 1,
			checkFn: func(t *testing.T, orgs []*OrganizationWithStats) {
				assert.Equal(t, "ACME Corporation", orgs[0].DisplayName)
			},
		},
		{
			name: "search by description",
			filters: OrganizationSearchFilters{
				Query: "software",
			},
			expected: 1,
			checkFn: func(t *testing.T, orgs []*OrganizationWithStats) {
				assert.Contains(t, orgs[0].Description, "software")
			},
		},
		{
			name: "filter by location",
			filters: OrganizationSearchFilters{
				Location: "San Francisco",
			},
			expected: 1,
			checkFn: func(t *testing.T, orgs []*OrganizationWithStats) {
				assert.Contains(t, orgs[0].Location, "San Francisco")
			},
		},
		{
			name: "filter by active status",
			filters: OrganizationSearchFilters{
				IsActive: &[]bool{true}[0],
			},
			expected: 3,
		},
		{
			name: "sort by name ascending",
			filters: OrganizationSearchFilters{
				SortBy:    "name",
				SortOrder: "ASC",
			},
			expected: 3,
			checkFn: func(t *testing.T, orgs []*OrganizationWithStats) {
				assert.Equal(t, "acme-corp", orgs[0].Name)
				assert.Equal(t, "consulting-firm", orgs[1].Name)
				assert.Equal(t, "tech-startup", orgs[2].Name)
			},
		},
		{
			name: "sort by display name descending",
			filters: OrganizationSearchFilters{
				SortBy:    "display_name",
				SortOrder: "DESC",
			},
			expected: 3,
			checkFn: func(t *testing.T, orgs []*OrganizationWithStats) {
				assert.Equal(t, "Tech Startup Inc", orgs[0].DisplayName)
				assert.Equal(t, "Consulting Firm LLC", orgs[1].DisplayName)
				assert.Equal(t, "ACME Corporation", orgs[2].DisplayName)
			},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result, err := orgService.SearchOrganizations(tt.filters, 10, 0)
			require.NoError(t, err)
			assert.Equal(t, tt.expected, len(result.Organizations))
			assert.Equal(t, tt.expected, result.Total)

			if tt.checkFn != nil {
				tt.checkFn(t, result.Organizations)
			}
		})
	}
}

func TestOrganizationService_SearchMembersInOrganization(t *testing.T) {
	// Setup test database
	db := setupTestDB(t)
	defer db.Close()

	orgService := NewOrganizationServiceWithDB(db)
	userService := NewUserServiceWithDB(db)

	// Create test users
	users := []*models.User{
		{
			Username: "alice",
			Email:    "alice@example.com",
			FullName: "Alice Johnson",
			Role:     models.RoleUser,
			IsActive: true,
		},
		{
			Username: "bob",
			Email:    "bob@example.com",
			FullName: "Bob Smith",
			Role:     models.RoleUser,
			IsActive: true,
		},
		{
			Username: "charlie",
			Email:    "charlie@example.com",
			FullName: "Charlie Brown",
			Role:     models.RoleUser,
			IsActive: true,
		},
	}

	var createdUsers []*models.User
	for _, userData := range users {
		user, err := userService.CreateUser(userData, "password123", 1)
		require.NoError(t, err)
		createdUsers = append(createdUsers, user)
	}

	// Create organization
	org, err := orgService.CreateOrganization("test-org", "Test Organization", "Test description", createdUsers[0].ID)
	require.NoError(t, err)

	// Add members with different roles
	err = orgService.AddMember(org.ID, createdUsers[1].ID, models.OrgRoleAdmin, createdUsers[0].ID)
	require.NoError(t, err)

	err = orgService.AddMember(org.ID, createdUsers[2].ID, models.OrgRoleDeveloper, createdUsers[0].ID)
	require.NoError(t, err)

	tests := []struct {
		name     string
		query    string
		role     models.OrganizationMemberRole
		expected int
		checkFn  func(t *testing.T, members []*MemberWithUser)
	}{
		{
			name:     "search by username",
			query:    "alice",
			expected: 1,
			checkFn: func(t *testing.T, members []*MemberWithUser) {
				assert.Equal(t, "alice", members[0].User.Username)
			},
		},
		{
			name:     "search by full name",
			query:    "Johnson",
			expected: 1,
			checkFn: func(t *testing.T, members []*MemberWithUser) {
				assert.Equal(t, "Alice Johnson", members[0].User.FullName)
			},
		},
		{
			name:     "filter by role - owner",
			role:     models.OrgRoleOwner,
			expected: 1,
			checkFn: func(t *testing.T, members []*MemberWithUser) {
				assert.Equal(t, models.OrgRoleOwner, members[0].Role)
			},
		},
		{
			name:     "filter by role - admin",
			role:     models.OrgRoleAdmin,
			expected: 1,
			checkFn: func(t *testing.T, members []*MemberWithUser) {
				assert.Equal(t, models.OrgRoleAdmin, members[0].Role)
				assert.Equal(t, "bob", members[0].User.Username)
			},
		},
		{
			name:     "filter by role - developer",
			role:     models.OrgRoleDeveloper,
			expected: 1,
			checkFn: func(t *testing.T, members []*MemberWithUser) {
				assert.Equal(t, models.OrgRoleDeveloper, members[0].Role)
				assert.Equal(t, "charlie", members[0].User.Username)
			},
		},
		{
			name:     "search with query and role",
			query:    "Bob",
			role:     models.OrgRoleAdmin,
			expected: 1,
			checkFn: func(t *testing.T, members []*MemberWithUser) {
				assert.Equal(t, "bob", members[0].User.Username)
				assert.Equal(t, models.OrgRoleAdmin, members[0].Role)
			},
		},
		{
			name:     "no filters - all members",
			expected: 3,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result, err := orgService.SearchMembersInOrganization(org.ID, tt.query, tt.role, 10, 0, createdUsers[0].ID)
			require.NoError(t, err)
			assert.Equal(t, tt.expected, len(result.Members))
			assert.Equal(t, tt.expected, result.Total)

			if tt.checkFn != nil {
				tt.checkFn(t, result.Members)
			}
		})
	}
}

func TestOrganizationService_SearchMembersInOrganization_Permissions(t *testing.T) {
	// Setup test database
	db := setupTestDB(t)
	defer db.Close()

	orgService := NewOrganizationServiceWithDB(db)
	userService := NewUserServiceWithDB(db)

	// Create test users
	owner, err := userService.CreateUser(&models.User{
		Username: "owner",
		Email:    "owner@example.com",
		Role:     models.RoleUser,
		IsActive: true,
	}, "password123", 1)
	require.NoError(t, err)

	nonMember, err := userService.CreateUser(&models.User{
		Username: "nonmember",
		Email:    "nonmember@example.com",
		Role:     models.RoleUser,
		IsActive: true,
	}, "password123", 1)
	require.NoError(t, err)

	admin, err := userService.CreateUser(&models.User{
		Username: "admin",
		Email:    "admin@example.com",
		Role:     models.RoleAdmin,
		IsActive: true,
	}, "password123", 1)
	require.NoError(t, err)

	// Create organization
	org, err := orgService.CreateOrganization("test-org", "Test Organization", "Test description", owner.ID)
	require.NoError(t, err)

	tests := []struct {
		name        string
		requestedBy int
		expectError bool
	}{
		{
			name:        "owner can search members",
			requestedBy: owner.ID,
			expectError: false,
		},
		{
			name:        "admin can search members",
			requestedBy: admin.ID,
			expectError: false,
		},
		{
			name:        "non-member cannot search members",
			requestedBy: nonMember.ID,
			expectError: true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, err := orgService.SearchMembersInOrganization(org.ID, "", "", 10, 0, tt.requestedBy)
			if tt.expectError {
				assert.Error(t, err)
				assert.Contains(t, err.Error(), "insufficient permissions")
			} else {
				assert.NoError(t, err)
			}
		})
	}
}