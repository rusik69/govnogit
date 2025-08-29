package services

import (
	"fmt"
	"testing"
	"time"

	"github.com/rusik69/govnogit/backend/internal/models"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestUserService_SearchUsersAdvanced(t *testing.T) {
	// Setup test database
	db := setupTestDB(t)
	defer db.Close()

	userService := NewUserServiceWithDB(db)

	// Create test users
	testUsers := []*models.User{
		{
			Username: "alice",
			Email:    "alice@example.com",
			FullName: "Alice Johnson",
			Bio:      "Software developer from New York",
			Location: "New York, NY",
			Role:     models.RoleUser,
			IsActive: true,
		},
		{
			Username: "bob",
			Email:    "bob@example.com",
			FullName: "Bob Smith",
			Bio:      "DevOps engineer from California",
			Location: "San Francisco, CA",
			Role:     models.RoleAdmin,
			IsActive: true,
		},
		{
			Username: "charlie",
			Email:    "charlie@example.com",
			FullName: "Charlie Brown",
			Bio:      "Product manager",
			Location: "Austin, TX",
			Role:     models.RoleUser,
			IsActive: false,
		},
	}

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

	// Create users in database using admin permissions
	for _, user := range testUsers {
		createdUser, err := userService.CreateUser(user, "password123", adminID)
		require.NoError(t, err)
		user.ID = createdUser.ID
		user.CreatedAt = createdUser.CreatedAt
		user.UpdatedAt = createdUser.UpdatedAt
	}

	tests := []struct {
		name     string
		filters  UserSearchFilters
		expected int
		checkFn  func(t *testing.T, users []*UserWithStats)
	}{
		{
			name: "search by query - username",
			filters: UserSearchFilters{
				Query: "alice",
			},
			expected: 1,
			checkFn: func(t *testing.T, users []*UserWithStats) {
				assert.Equal(t, "alice", users[0].Username)
			},
		},
		{
			name: "search by query - full name",
			filters: UserSearchFilters{
				Query: "Johnson",
			},
			expected: 1,
			checkFn: func(t *testing.T, users []*UserWithStats) {
				assert.Equal(t, "Alice Johnson", users[0].FullName)
			},
		},
		{
			name: "search by query - bio",
			filters: UserSearchFilters{
				Query: "DevOps",
			},
			expected: 1,
			checkFn: func(t *testing.T, users []*UserWithStats) {
				assert.Equal(t, "bob", users[0].Username)
			},
		},
		{
			name: "filter by role",
			filters: UserSearchFilters{
				Role: models.RoleAdmin,
			},
			expected: 2, // bob + admin user we created
			checkFn: func(t *testing.T, users []*UserWithStats) {
				assert.Equal(t, models.RoleAdmin, users[0].Role)
			},
		},
		{
			name: "filter by active status",
			filters: UserSearchFilters{
				IsActive: &[]bool{true}[0],
			},
			expected: 3, // alice, bob, admin (charlie is inactive)
		},
		{
			name: "filter by inactive status",
			filters: UserSearchFilters{
				IsActive: &[]bool{false}[0],
			},
			expected: 1,
			checkFn: func(t *testing.T, users []*UserWithStats) {
				assert.False(t, users[0].IsActive)
			},
		},
		{
			name: "filter by location",
			filters: UserSearchFilters{
				Location: "New York",
			},
			expected: 1,
			checkFn: func(t *testing.T, users []*UserWithStats) {
				assert.Contains(t, users[0].Location, "New York")
			},
		},
		{
			name: "sort by username ascending",
			filters: UserSearchFilters{
				SortBy:    "username",
				SortOrder: "ASC",
			},
			expected: 4, // admin, alice, bob, charlie
			checkFn: func(t *testing.T, users []*UserWithStats) {
				assert.Equal(t, "admin", users[0].Username)
				assert.Equal(t, "alice", users[1].Username)
				assert.Equal(t, "bob", users[2].Username)
				assert.Equal(t, "charlie", users[3].Username)
			},
		},
		{
			name: "sort by username descending",
			filters: UserSearchFilters{
				SortBy:    "username",
				SortOrder: "DESC",
			},
			expected: 4, // charlie, bob, alice, admin
			checkFn: func(t *testing.T, users []*UserWithStats) {
				assert.Equal(t, "charlie", users[0].Username)
				assert.Equal(t, "bob", users[1].Username)
				assert.Equal(t, "alice", users[2].Username)
				assert.Equal(t, "admin", users[3].Username)
			},
		},
		{
			name: "combined filters",
			filters: UserSearchFilters{
				Query:    "developer",
				IsActive: &[]bool{true}[0],
				Location: "New York",
			},
			expected: 1,
			checkFn: func(t *testing.T, users []*UserWithStats) {
				assert.Equal(t, "alice", users[0].Username)
				assert.True(t, users[0].IsActive)
				assert.Contains(t, users[0].Location, "New York")
			},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result, err := userService.SearchUsersAdvanced(tt.filters, 10, 0)
			require.NoError(t, err)
			assert.Equal(t, tt.expected, len(result.Users))
			assert.Equal(t, tt.expected, result.Total)

			if tt.checkFn != nil {
				tt.checkFn(t, result.Users)
			}
		})
	}
}

func TestUserService_SearchUsersAdvanced_DateFilters(t *testing.T) {
	// Setup test database
	db := setupTestDB(t)
	defer db.Close()

	userService := NewUserServiceWithDB(db)

	// Create test users with different creation dates
	now := time.Now()
	yesterday := now.AddDate(0, 0, -1)
	lastWeek := now.AddDate(0, 0, -7)

	testUsers := []*models.User{
		{
			Username:  "recent",
			Email:     "recent@example.com",
			Role:      models.RoleUser,
			IsActive:  true,
			CreatedAt: now,
		},
		{
			Username:  "yesterday",
			Email:     "yesterday@example.com",
			Role:      models.RoleUser,
			IsActive:  true,
			CreatedAt: yesterday,
		},
		{
			Username:  "lastweek",
			Email:     "lastweek@example.com",
			Role:      models.RoleUser,
			IsActive:  true,
			CreatedAt: lastWeek,
		},
	}

	// Create users in database
	for _, user := range testUsers {
		// Manually insert to control created_at timestamp
		query := `
			INSERT INTO users (username, email, password_hash, role, is_active, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?)
		`
		_, err := db.Exec(query, user.Username, user.Email, "hashedpassword", user.Role, user.IsActive, user.CreatedAt, user.CreatedAt)
		require.NoError(t, err)
	}

	tests := []struct {
		name     string
		filters  UserSearchFilters
		expected int
	}{
		{
			name: "created after yesterday",
			filters: UserSearchFilters{
				CreatedAfter: &yesterday,
			},
			expected: 2, // recent and yesterday
		},
		{
			name: "created before yesterday",
			filters: UserSearchFilters{
				CreatedBefore: &yesterday,
			},
			expected: 2, // yesterday and lastweek
		},
		{
			name: "created between last week and yesterday",
			filters: UserSearchFilters{
				CreatedAfter:  &lastWeek,
				CreatedBefore: &now,
			},
			expected: 3, // all users
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result, err := userService.SearchUsersAdvanced(tt.filters, 10, 0)
			require.NoError(t, err)
			assert.Equal(t, tt.expected, len(result.Users))
		})
	}
}

func TestUserService_SearchUsersAdvanced_Pagination(t *testing.T) {
	// Setup test database
	db := setupTestDB(t)
	defer db.Close()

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

	// Create 25 test users
	for i := 0; i < 25; i++ {
		user := &models.User{
			Username: fmt.Sprintf("user%02d", i),
			Email:    fmt.Sprintf("user%02d@example.com", i),
			Role:     models.RoleUser,
			IsActive: true,
		}
		_, err := userService.CreateUser(user, "password123", adminID)
		require.NoError(t, err)
	}

	// Test pagination (26 total users: 25 test users + 1 admin user)
	result1, err := userService.SearchUsersAdvanced(UserSearchFilters{}, 10, 0)
	require.NoError(t, err)
	assert.Equal(t, 10, len(result1.Users))
	assert.Equal(t, 26, result1.Total)
	assert.Equal(t, 1, result1.Page)
	assert.Equal(t, 3, result1.TotalPages)

	result2, err := userService.SearchUsersAdvanced(UserSearchFilters{}, 10, 10)
	require.NoError(t, err)
	assert.Equal(t, 10, len(result2.Users))
	assert.Equal(t, 26, result2.Total)
	assert.Equal(t, 2, result2.Page)

	result3, err := userService.SearchUsersAdvanced(UserSearchFilters{}, 10, 20)
	require.NoError(t, err)
	assert.Equal(t, 6, len(result3.Users)) // 6 remaining users on page 3
	assert.Equal(t, 26, result3.Total)
	assert.Equal(t, 3, result3.Page)
}