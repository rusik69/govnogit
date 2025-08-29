package services

import (
	"database/sql"
	"testing"
	"time"

	"github.com/rusik69/govnogit/backend/internal/models"
	_ "github.com/lib/pq"
)

func setupOrganizationTestDB(t *testing.T) *sql.DB {
	db, err := sql.Open("sqlite3", ":memory:")
	if err != nil {
		t.Skipf("Skipping test: %v", err)
	}

	// Create test tables
	createTables := []string{
		`CREATE TABLE IF NOT EXISTS users (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			username TEXT UNIQUE NOT NULL,
			email TEXT UNIQUE NOT NULL,
			password_hash TEXT NOT NULL,
			full_name TEXT,
			avatar_url TEXT,
			bio TEXT,
			location TEXT,
			website TEXT,
			role TEXT DEFAULT 'user',
			is_active INTEGER DEFAULT 1,
			last_login_at TEXT,
			created_at TEXT DEFAULT CURRENT_TIMESTAMP,
			updated_at TEXT DEFAULT CURRENT_TIMESTAMP
		)`,
		`CREATE TABLE IF NOT EXISTS organizations (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			name TEXT UNIQUE NOT NULL,
			display_name TEXT NOT NULL,
			description TEXT,
			avatar_url TEXT,
			website TEXT,
			location TEXT,
			owner_id INTEGER,
			created_by INTEGER NOT NULL,
			is_active INTEGER DEFAULT 1,
			created_at TEXT DEFAULT CURRENT_TIMESTAMP,
			updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
			FOREIGN KEY (created_by) REFERENCES users(id)
		)`,
		`CREATE TABLE IF NOT EXISTS organization_members (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			organization_id INTEGER NOT NULL,
			user_id INTEGER NOT NULL,
			role TEXT NOT NULL,
			invited_by INTEGER,
			joined_at TEXT DEFAULT CURRENT_TIMESTAMP,
			FOREIGN KEY (organization_id) REFERENCES organizations(id),
			FOREIGN KEY (user_id) REFERENCES users(id),
			FOREIGN KEY (invited_by) REFERENCES users(id),
			UNIQUE(organization_id, user_id)
		)`,
		`CREATE TABLE IF NOT EXISTS organization_invitations (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			organization_id INTEGER NOT NULL,
			email TEXT NOT NULL,
			role TEXT NOT NULL,
			token TEXT UNIQUE NOT NULL,
			invited_by INTEGER NOT NULL,
			created_at TEXT DEFAULT CURRENT_TIMESTAMP,
			expires_at TEXT NOT NULL,
			accepted_at TEXT,
			FOREIGN KEY (organization_id) REFERENCES organizations(id),
			FOREIGN KEY (invited_by) REFERENCES users(id)
		)`,
		`CREATE TABLE IF NOT EXISTS repositories (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			name TEXT NOT NULL,
			description TEXT,
			owner_id INTEGER NOT NULL,
			owner_type TEXT DEFAULT 'user',
			visibility TEXT DEFAULT 'private',
			default_branch TEXT DEFAULT 'main',
			is_archived INTEGER DEFAULT 0,
			size INTEGER DEFAULT 0,
			stars_count INTEGER DEFAULT 0,
			forks_count INTEGER DEFAULT 0,
			created_at TEXT DEFAULT CURRENT_TIMESTAMP,
			updated_at TEXT DEFAULT CURRENT_TIMESTAMP
		)`,
	}

	for _, query := range createTables {
		if _, err := db.Exec(query); err != nil {
			t.Fatalf("Failed to create test table: %v", err)
		}
	}

	return db
}

func cleanupOrganizationTestDB(t *testing.T, db *sql.DB) {
	tables := []string{
		"organization_invitations",
		"organization_members", 
		"repositories",
		"organizations",
		"users",
	}

	for _, table := range tables {
		if _, err := db.Exec("DROP TABLE IF EXISTS " + table); err != nil {
			t.Logf("Warning: Failed to drop table %s: %v", table, err)
		}
	}

	if err := db.Close(); err != nil {
		t.Logf("Warning: Failed to close database: %v", err)
	}
}

func createTestUser(t *testing.T, db *sql.DB, username, email string, role models.UserRole) int {
	query := `
		INSERT INTO users (username, email, password_hash, full_name, role, is_active, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
		RETURNING id
	`
	now := time.Now().Format(time.RFC3339)
	var userID int
	err := db.QueryRow(query, username, email, "hashed_password", username+" Full", role, 1, now, now).Scan(&userID)
	if err != nil {
		t.Fatalf("Failed to create test user: %v", err)
	}
	return userID
}

func TestOrganizationService_CreateOrganization(t *testing.T) {
	db := setupOrganizationTestDB(t)
	defer cleanupOrganizationTestDB(t, db)

	service := NewOrganizationServiceWithDB(db)

	// Create test user
	userID := createTestUser(t, db, "testuser", "test@example.com", models.RoleUser)

	tests := []struct {
		name        string
		orgName     string
		displayName string
		description string
		createdBy   int
		wantErr     bool
	}{
		{
			name:        "Valid organization creation",
			orgName:     "testorg",
			displayName: "Test Organization",
			description: "A test organization",
			createdBy:   userID,
			wantErr:     false,
		},
		{
			name:        "Invalid user",
			orgName:     "testorg2",
			displayName: "Test Organization 2",
			description: "Another test organization",
			createdBy:   999999,
			wantErr:     true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			org, err := service.CreateOrganization(tt.orgName, tt.displayName, tt.description, tt.createdBy)
			
			if tt.wantErr {
				if err == nil {
					t.Errorf("CreateOrganization() expected error, got nil")
				}
				return
			}

			if err != nil {
				t.Errorf("CreateOrganization() error = %v", err)
				return
			}

			if org == nil {
				t.Errorf("CreateOrganization() returned nil organization")
				return
			}

			if org.Name != tt.orgName {
				t.Errorf("CreateOrganization() name = %v, want %v", org.Name, tt.orgName)
			}

			if org.DisplayName != tt.displayName {
				t.Errorf("CreateOrganization() display_name = %v, want %v", org.DisplayName, tt.displayName)
			}

			// Verify creator is added as owner
			role, err := service.GetUserRole(org.ID, tt.createdBy)
			if err != nil {
				t.Errorf("Failed to get user role: %v", err)
			}
			if role != models.OrgRoleOwner {
				t.Errorf("Creator role = %v, want %v", role, models.OrgRoleOwner)
			}
		})
	}
}

func TestOrganizationService_GetOrganization(t *testing.T) {
	db := setupOrganizationTestDB(t)
	defer cleanupOrganizationTestDB(t, db)

	service := NewOrganizationServiceWithDB(db)

	// Create test user and organization
	userID := createTestUser(t, db, "testuser", "test@example.com", models.RoleUser)
	org, err := service.CreateOrganization("testorg", "Test Organization", "A test organization", userID)
	if err != nil {
		t.Fatalf("Failed to create test organization: %v", err)
	}

	tests := []struct {
		name    string
		orgID   int
		wantErr bool
	}{
		{
			name:    "Valid organization ID",
			orgID:   org.ID,
			wantErr: false,
		},
		{
			name:    "Invalid organization ID",
			orgID:   999999,
			wantErr: true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result, err := service.GetOrganization(tt.orgID)
			
			if tt.wantErr {
				if err == nil {
					t.Errorf("GetOrganization() expected error, got nil")
				}
				return
			}

			if err != nil {
				t.Errorf("GetOrganization() error = %v", err)
				return
			}

			if result == nil {
				t.Errorf("GetOrganization() returned nil")
				return
			}

			if result.ID != tt.orgID {
				t.Errorf("GetOrganization() ID = %v, want %v", result.ID, tt.orgID)
			}
		})
	}
}

func TestOrganizationService_AddMember(t *testing.T) {
	db := setupOrganizationTestDB(t)
	defer cleanupOrganizationTestDB(t, db)

	service := NewOrganizationServiceWithDB(db)

	// Create test users and organization
	ownerID := createTestUser(t, db, "owner", "owner@example.com", models.RoleUser)
	memberID := createTestUser(t, db, "member", "member@example.com", models.RoleUser)
	nonMemberID := createTestUser(t, db, "nonmember", "nonmember@example.com", models.RoleUser)

	org, err := service.CreateOrganization("testorg", "Test Organization", "A test organization", ownerID)
	if err != nil {
		t.Fatalf("Failed to create test organization: %v", err)
	}

	tests := []struct {
		name     string
		orgID    int
		userID   int
		role     models.OrganizationMemberRole
		addedBy  int
		wantErr  bool
	}{
		{
			name:    "Owner adds member",
			orgID:   org.ID,
			userID:  memberID,
			role:    models.OrgRoleDeveloper,
			addedBy: ownerID,
			wantErr: false,
		},
		{
			name:    "Non-member tries to add member",
			orgID:   org.ID,
			userID:  memberID,
			role:    models.OrgRoleDeveloper,
			addedBy: nonMemberID,
			wantErr: true,
		},
		{
			name:    "Add non-existent user",
			orgID:   org.ID,
			userID:  999999,
			role:    models.OrgRoleDeveloper,
			addedBy: ownerID,
			wantErr: true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := service.AddMember(tt.orgID, tt.userID, tt.role, tt.addedBy)
			
			if tt.wantErr {
				if err == nil {
					t.Errorf("AddMember() expected error, got nil")
				}
				return
			}

			if err != nil {
				t.Errorf("AddMember() error = %v", err)
				return
			}

			// Verify member was added with correct role
			role, err := service.GetUserRole(tt.orgID, tt.userID)
			if err != nil {
				t.Errorf("Failed to get user role: %v", err)
			}
			if role != tt.role {
				t.Errorf("Member role = %v, want %v", role, tt.role)
			}
		})
	}
}

func TestOrganizationService_CreateInvitation(t *testing.T) {
	db := setupOrganizationTestDB(t)
	defer cleanupOrganizationTestDB(t, db)

	service := NewOrganizationServiceWithDB(db)

	// Create test users and organization
	ownerID := createTestUser(t, db, "owner", "owner@example.com", models.RoleUser)
	nonMemberID := createTestUser(t, db, "nonmember", "nonmember@example.com", models.RoleUser)

	org, err := service.CreateOrganization("testorg", "Test Organization", "A test organization", ownerID)
	if err != nil {
		t.Fatalf("Failed to create test organization: %v", err)
	}

	tests := []struct {
		name      string
		orgID     int
		email     string
		role      models.OrganizationMemberRole
		invitedBy int
		wantErr   bool
	}{
		{
			name:      "Valid invitation",
			orgID:     org.ID,
			email:     "newmember@example.com",
			role:      models.OrgRoleDeveloper,
			invitedBy: ownerID,
			wantErr:   false,
		},
		{
			name:      "Non-member tries to invite",
			orgID:     org.ID,
			email:     "anothermember@example.com",
			role:      models.OrgRoleDeveloper,
			invitedBy: nonMemberID,
			wantErr:   true,
		},
		{
			name:      "Invite existing member",
			orgID:     org.ID,
			email:     "owner@example.com",
			role:      models.OrgRoleDeveloper,
			invitedBy: ownerID,
			wantErr:   true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			invitation, err := service.CreateInvitation(tt.orgID, tt.email, tt.role, tt.invitedBy)
			
			if tt.wantErr {
				if err == nil {
					t.Errorf("CreateInvitation() expected error, got nil")
				}
				return
			}

			if err != nil {
				t.Errorf("CreateInvitation() error = %v", err)
				return
			}

			if invitation == nil {
				t.Errorf("CreateInvitation() returned nil invitation")
				return
			}

			if invitation.Email != tt.email {
				t.Errorf("Invitation email = %v, want %v", invitation.Email, tt.email)
			}

			if invitation.Role != tt.role {
				t.Errorf("Invitation role = %v, want %v", invitation.Role, tt.role)
			}

			if invitation.Token == "" {
				t.Errorf("Invitation token is empty")
			}
		})
	}
}

func TestOrganizationService_AcceptInvitation(t *testing.T) {
	db := setupOrganizationTestDB(t)
	defer cleanupOrganizationTestDB(t, db)

	service := NewOrganizationServiceWithDB(db)

	// Create test users and organization
	ownerID := createTestUser(t, db, "owner", "owner@example.com", models.RoleUser)
	inviteeID := createTestUser(t, db, "invitee", "invitee@example.com", models.RoleUser)

	org, err := service.CreateOrganization("testorg", "Test Organization", "A test organization", ownerID)
	if err != nil {
		t.Fatalf("Failed to create test organization: %v", err)
	}

	// Create invitation
	invitation, err := service.CreateInvitation(org.ID, "invitee@example.com", models.OrgRoleDeveloper, ownerID)
	if err != nil {
		t.Fatalf("Failed to create test invitation: %v", err)
	}

	tests := []struct {
		name    string
		token   string
		userID  int
		wantErr bool
	}{
		{
			name:    "Valid invitation acceptance",
			token:   invitation.Token,
			userID:  inviteeID,
			wantErr: false,
		},
		{
			name:    "Invalid token",
			token:   "invalid_token",
			userID:  inviteeID,
			wantErr: true,
		},
		{
			name:    "Non-existent user",
			token:   invitation.Token,
			userID:  999999,
			wantErr: true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := service.AcceptInvitation(tt.token, tt.userID)
			
			if tt.wantErr {
				if err == nil {
					t.Errorf("AcceptInvitation() expected error, got nil")
				}
				return
			}

			if err != nil {
				t.Errorf("AcceptInvitation() error = %v", err)
				return
			}

			// Verify user is now a member
			role, err := service.GetUserRole(org.ID, tt.userID)
			if err != nil {
				t.Errorf("Failed to get user role after acceptance: %v", err)
			}
			if role != models.OrgRoleDeveloper {
				t.Errorf("User role after acceptance = %v, want %v", role, models.OrgRoleDeveloper)
			}
		})
	}
}

func TestOrganizationService_UpdateMemberRole(t *testing.T) {
	db := setupOrganizationTestDB(t)
	defer cleanupOrganizationTestDB(t, db)

	service := NewOrganizationServiceWithDB(db)

	// Create test users and organization
	ownerID := createTestUser(t, db, "owner", "owner@example.com", models.RoleUser)
	memberID := createTestUser(t, db, "member", "member@example.com", models.RoleUser)
	nonMemberID := createTestUser(t, db, "nonmember", "nonmember@example.com", models.RoleUser)

	org, err := service.CreateOrganization("testorg", "Test Organization", "A test organization", ownerID)
	if err != nil {
		t.Fatalf("Failed to create test organization: %v", err)
	}

	// Add member
	err = service.AddMember(org.ID, memberID, models.OrgRoleDeveloper, ownerID)
	if err != nil {
		t.Fatalf("Failed to add test member: %v", err)
	}

	tests := []struct {
		name      string
		orgID     int
		userID    int
		newRole   models.OrganizationMemberRole
		updatedBy int
		wantErr   bool
	}{
		{
			name:      "Owner updates member role",
			orgID:     org.ID,
			userID:    memberID,
			newRole:   models.OrgRoleMaintainer,
			updatedBy: ownerID,
			wantErr:   false,
		},
		{
			name:      "Non-member tries to update role",
			orgID:     org.ID,
			userID:    memberID,
			newRole:   models.OrgRoleAdmin,
			updatedBy: nonMemberID,
			wantErr:   true,
		},
		{
			name:      "Try to change last owner role",
			orgID:     org.ID,
			userID:    ownerID,
			newRole:   models.OrgRoleDeveloper,
			updatedBy: ownerID,
			wantErr:   true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := service.UpdateMemberRole(tt.orgID, tt.userID, tt.newRole, tt.updatedBy)
			
			if tt.wantErr {
				if err == nil {
					t.Errorf("UpdateMemberRole() expected error, got nil")
				}
				return
			}

			if err != nil {
				t.Errorf("UpdateMemberRole() error = %v", err)
				return
			}

			// Verify role was updated
			role, err := service.GetUserRole(tt.orgID, tt.userID)
			if err != nil {
				t.Errorf("Failed to get updated user role: %v", err)
			}
			if role != tt.newRole {
				t.Errorf("Updated role = %v, want %v", role, tt.newRole)
			}
		})
	}
}

func TestOrganizationService_GetOrganizationStats(t *testing.T) {
	db := setupOrganizationTestDB(t)
	defer cleanupOrganizationTestDB(t, db)

	service := NewOrganizationServiceWithDB(db)

	// Create test users and organization
	ownerID := createTestUser(t, db, "owner", "owner@example.com", models.RoleUser)
	memberID := createTestUser(t, db, "member", "member@example.com", models.RoleUser)

	org, err := service.CreateOrganization("testorg", "Test Organization", "A test organization", ownerID)
	if err != nil {
		t.Fatalf("Failed to create test organization: %v", err)
	}

	// Add member
	err = service.AddMember(org.ID, memberID, models.OrgRoleDeveloper, ownerID)
	if err != nil {
		t.Fatalf("Failed to add test member: %v", err)
	}

	stats, err := service.GetOrganizationStats(org.ID)
	if err != nil {
		t.Errorf("GetOrganizationStats() error = %v", err)
		return
	}

	if stats == nil {
		t.Errorf("GetOrganizationStats() returned nil")
		return
	}

	// Check total members
	if totalMembers, ok := stats["total_members"].(int); !ok || totalMembers != 2 {
		t.Errorf("Expected total_members = 2, got %v", stats["total_members"])
	}

	// Check members by role
	if membersByRole, ok := stats["members_by_role"].(map[string]int); ok {
		if ownerCount, exists := membersByRole["owner"]; !exists || ownerCount != 1 {
			t.Errorf("Expected 1 owner, got %v", ownerCount)
		}
		if devCount, exists := membersByRole["developer"]; !exists || devCount != 1 {
			t.Errorf("Expected 1 developer, got %v", devCount)
		}
	} else {
		t.Errorf("members_by_role not found or wrong type")
	}
}