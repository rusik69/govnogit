package services

import (
	"database/sql"
	"testing"
	"time"

	"github.com/rusik69/govnogit/backend/internal/models"
)

func setupPermissionTestDB(t *testing.T) *sql.DB {
	db, err := sql.Open("sqlite3", ":memory:")
	if err != nil {
		t.Fatalf("Failed to open test database: %v", err)
	}

	// Create tables for testing
	schema := `
		CREATE TABLE users (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			username TEXT NOT NULL UNIQUE,
			email TEXT NOT NULL UNIQUE,
			password_hash TEXT NOT NULL,
			full_name TEXT DEFAULT '',
			avatar_url TEXT DEFAULT '',
			bio TEXT DEFAULT '',
			location TEXT DEFAULT '',
			website TEXT DEFAULT '',
			role TEXT DEFAULT 'user',
			is_active INTEGER DEFAULT 1,
			last_login_at DATETIME NULL,
			created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
			updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
		);

		CREATE TABLE organizations (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			name TEXT NOT NULL UNIQUE,
			display_name TEXT NOT NULL,
			description TEXT DEFAULT '',
			avatar_url TEXT DEFAULT '',
			website TEXT DEFAULT '',
			location TEXT DEFAULT '',
			owner_id INTEGER NULL,
			created_by INTEGER NOT NULL,
			is_active INTEGER DEFAULT 1,
			created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
			updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
			FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
		);

		CREATE TABLE organization_members (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			organization_id INTEGER NOT NULL,
			user_id INTEGER NOT NULL,
			role TEXT DEFAULT 'developer',
			invited_by INTEGER NULL,
			joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
			FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
			FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
			UNIQUE(organization_id, user_id)
		);

		CREATE TABLE repositories (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			name TEXT NOT NULL,
			description TEXT DEFAULT '',
			owner_id INTEGER NOT NULL,
			owner_type TEXT DEFAULT 'user',
			path TEXT NOT NULL UNIQUE,
			is_private INTEGER DEFAULT 0,
			visibility TEXT DEFAULT 'private',
			default_branch TEXT DEFAULT 'main',
			is_archived INTEGER DEFAULT 0,
			size INTEGER DEFAULT 0,
			stars_count INTEGER DEFAULT 0,
			forks_count INTEGER DEFAULT 0,
			created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
			updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
		);

		CREATE TABLE repository_collaborators (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			repository_id INTEGER NOT NULL,
			user_id INTEGER NOT NULL,
			permission TEXT DEFAULT 'read',
			added_at DATETIME DEFAULT CURRENT_TIMESTAMP,
			FOREIGN KEY (repository_id) REFERENCES repositories(id) ON DELETE CASCADE,
			FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
			UNIQUE(repository_id, user_id)
		);

		CREATE TABLE audit_logs (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			user_id INTEGER NULL,
			action TEXT NOT NULL,
			resource_id INTEGER NULL,
			resource_type TEXT DEFAULT '',
			details TEXT DEFAULT '',
			ip_address TEXT DEFAULT '',
			user_agent TEXT DEFAULT '',
			created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
			FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
		);
	`

	if _, err := db.Exec(schema); err != nil {
		t.Fatalf("Failed to create test schema: %v", err)
	}

	return db
}

func createPermissionTestUser(t *testing.T, db *sql.DB, username, email string, role models.UserRole, isActive bool) int {
	query := `
		INSERT INTO users (username, email, password_hash, role, is_active, created_at, updated_at)
		VALUES (?, ?, 'hashed_password', ?, ?, ?, ?)
	`
	now := time.Now()
	result, err := db.Exec(query, username, email, role, isActive, now, now)
	if err != nil {
		t.Fatalf("Failed to create test user: %v", err)
	}

	id, err := result.LastInsertId()
	if err != nil {
		t.Fatalf("Failed to get user ID: %v", err)
	}

	return int(id)
}

func createTestOrganization(t *testing.T, db *sql.DB, name, displayName string, createdBy int) int {
	query := `
		INSERT INTO organizations (name, display_name, description, created_by, is_active, created_at, updated_at)
		VALUES (?, ?, 'Test organization', ?, 1, ?, ?)
	`
	now := time.Now()
	result, err := db.Exec(query, name, displayName, createdBy, now, now)
	if err != nil {
		t.Fatalf("Failed to create test organization: %v", err)
	}

	id, err := result.LastInsertId()
	if err != nil {
		t.Fatalf("Failed to get organization ID: %v", err)
	}

	// Add creator as owner
	memberQuery := `
		INSERT INTO organization_members (organization_id, user_id, role, joined_at)
		VALUES (?, ?, 'owner', ?)
	`
	_, err = db.Exec(memberQuery, id, createdBy, now)
	if err != nil {
		t.Fatalf("Failed to add creator as owner: %v", err)
	}

	return int(id)
}

func createTestRepository(t *testing.T, db *sql.DB, name string, ownerID int, ownerType models.OwnerType, visibility string) int {
	query := `
		INSERT INTO repositories (name, description, owner_id, owner_type, path, visibility, created_at, updated_at)
		VALUES (?, 'Test repository', ?, ?, ?, ?, ?, ?)
	`
	now := time.Now()
	path := "/test/repos/" + name
	result, err := db.Exec(query, name, ownerID, ownerType, path, visibility, now, now)
	if err != nil {
		t.Fatalf("Failed to create test repository: %v", err)
	}

	id, err := result.LastInsertId()
	if err != nil {
		t.Fatalf("Failed to get repository ID: %v", err)
	}

	return int(id)
}

func TestPermissionService_CanManageUsers(t *testing.T) {
	db := setupPermissionTestDB(t)
	defer db.Close()

	service := NewPermissionServiceWithDB(db)

	// Create test users
	rootUser := createPermissionTestUser(t, db, "root", "root@test.com", models.RoleRoot, true)
	adminUser := createPermissionTestUser(t, db, "admin", "admin@test.com", models.RoleAdmin, true)
	regularUser := createPermissionTestUser(t, db, "user", "user@test.com", models.RoleUser, true)
	inactiveUser := createPermissionTestUser(t, db, "inactive", "inactive@test.com", models.RoleAdmin, false)

	tests := []struct {
		name     string
		userID   int
		expected bool
	}{
		{"Root user can manage users", rootUser, true},
		{"Admin user can manage users", adminUser, true},
		{"Regular user cannot manage users", regularUser, false},
		{"Inactive user cannot manage users", inactiveUser, false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result, err := service.CanManageUsers(tt.userID)
			if err != nil {
				t.Fatalf("Unexpected error: %v", err)
			}
			if result != tt.expected {
				t.Errorf("Expected %v, got %v", tt.expected, result)
			}
		})
	}
}

func TestPermissionService_CanManageUser(t *testing.T) {
	db := setupPermissionTestDB(t)
	defer db.Close()

	service := NewPermissionServiceWithDB(db)

	// Create test users
	rootUser := createPermissionTestUser(t, db, "root", "root@test.com", models.RoleRoot, true)
	adminUser := createPermissionTestUser(t, db, "admin", "admin@test.com", models.RoleAdmin, true)
	regularUser := createPermissionTestUser(t, db, "user", "user@test.com", models.RoleUser, true)
	anotherAdmin := createPermissionTestUser(t, db, "admin2", "admin2@test.com", models.RoleAdmin, true)

	tests := []struct {
		name      string
		managerID int
		targetID  int
		expected  bool
	}{
		{"Root can manage anyone", rootUser, adminUser, true},
		{"Root can manage regular user", rootUser, regularUser, true},
		{"Admin can manage regular user", adminUser, regularUser, true},
		{"Admin cannot manage another admin", adminUser, anotherAdmin, false},
		{"Admin cannot manage root", adminUser, rootUser, false},
		{"User can manage themselves", regularUser, regularUser, true},
		{"User cannot manage others", regularUser, adminUser, false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result, err := service.CanManageUser(tt.managerID, tt.targetID)
			if err != nil {
				t.Fatalf("Unexpected error: %v", err)
			}
			if result != tt.expected {
				t.Errorf("Expected %v, got %v", tt.expected, result)
			}
		})
	}
}

func TestPermissionService_CanChangeUserRole(t *testing.T) {
	db := setupPermissionTestDB(t)
	defer db.Close()

	service := NewPermissionServiceWithDB(db)

	// Create test users
	rootUser := createPermissionTestUser(t, db, "root", "root@test.com", models.RoleRoot, true)
	adminUser := createPermissionTestUser(t, db, "admin", "admin@test.com", models.RoleAdmin, true)
	regularUser := createPermissionTestUser(t, db, "user", "user@test.com", models.RoleUser, true)

	tests := []struct {
		name      string
		managerID int
		targetID  int
		newRole   models.UserRole
		expected  bool
	}{
		{"Root can promote user to admin", rootUser, regularUser, models.RoleAdmin, true},
		{"Root can promote user to root", rootUser, regularUser, models.RoleRoot, true},
		{"Root can change admin to user", rootUser, adminUser, models.RoleUser, true},
		{"Admin can promote user to admin", adminUser, regularUser, models.RoleAdmin, true},
		{"Admin cannot promote user to root", adminUser, regularUser, models.RoleRoot, false},
		{"Admin cannot change root user", adminUser, rootUser, models.RoleUser, false},
		{"Regular user cannot change roles", regularUser, adminUser, models.RoleUser, false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result, err := service.CanChangeUserRole(tt.managerID, tt.targetID, tt.newRole)
			if err != nil {
				t.Fatalf("Unexpected error: %v", err)
			}
			if result != tt.expected {
				t.Errorf("Expected %v, got %v", tt.expected, result)
			}
		})
	}
}

func TestPermissionService_CanManageOrganization(t *testing.T) {
	db := setupPermissionTestDB(t)
	defer db.Close()

	service := NewPermissionServiceWithDB(db)

	// Create test users
	rootUser := createPermissionTestUser(t, db, "root", "root@test.com", models.RoleRoot, true)
	ownerUser := createPermissionTestUser(t, db, "owner", "owner@test.com", models.RoleUser, true)
	adminUser := createPermissionTestUser(t, db, "admin", "admin@test.com", models.RoleUser, true)
	memberUser := createPermissionTestUser(t, db, "member", "member@test.com", models.RoleUser, true)
	outsideUser := createPermissionTestUser(t, db, "outside", "outside@test.com", models.RoleUser, true)

	// Create test organization
	orgID := createTestOrganization(t, db, "testorg", "Test Organization", ownerUser)

	// Add members with different roles
	_, err := db.Exec("INSERT INTO organization_members (organization_id, user_id, role, joined_at) VALUES (?, ?, 'admin', ?)", orgID, adminUser, time.Now())
	if err != nil {
		t.Fatalf("Failed to add admin member: %v", err)
	}

	_, err = db.Exec("INSERT INTO organization_members (organization_id, user_id, role, joined_at) VALUES (?, ?, 'developer', ?)", orgID, memberUser, time.Now())
	if err != nil {
		t.Fatalf("Failed to add developer member: %v", err)
	}

	tests := []struct {
		name     string
		userID   int
		expected bool
	}{
		{"Root user can manage any organization", rootUser, true},
		{"Owner can manage organization", ownerUser, true},
		{"Admin can manage organization", adminUser, true},
		{"Regular member cannot manage organization", memberUser, false},
		{"Outside user cannot manage organization", outsideUser, false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result, err := service.CanManageOrganization(tt.userID, orgID)
			if err != nil {
				t.Fatalf("Unexpected error: %v", err)
			}
			if result != tt.expected {
				t.Errorf("Expected %v, got %v", tt.expected, result)
			}
		})
	}
}

func TestPermissionService_CanAccessRepository(t *testing.T) {
	db := setupPermissionTestDB(t)
	defer db.Close()

	service := NewPermissionServiceWithDB(db)

	// Create test users
	rootUser := createPermissionTestUser(t, db, "root", "root@test.com", models.RoleRoot, true)
	ownerUser := createPermissionTestUser(t, db, "owner", "owner@test.com", models.RoleUser, true)
	orgMember := createPermissionTestUser(t, db, "orgmember", "orgmember@test.com", models.RoleUser, true)
	collaborator := createPermissionTestUser(t, db, "collaborator", "collaborator@test.com", models.RoleUser, true)
	outsideUser := createPermissionTestUser(t, db, "outside", "outside@test.com", models.RoleUser, true)

	// Create test organization and add member
	orgID := createTestOrganization(t, db, "testorg", "Test Organization", ownerUser)
	_, err := db.Exec("INSERT INTO organization_members (organization_id, user_id, role, joined_at) VALUES (?, ?, 'developer', ?)", orgID, orgMember, time.Now())
	if err != nil {
		t.Fatalf("Failed to add org member: %v", err)
	}

	// Create test repositories
	publicUserRepo := createTestRepository(t, db, "public-user-repo", ownerUser, models.OwnerTypeUser, "public")
	privateUserRepo := createTestRepository(t, db, "private-user-repo", ownerUser, models.OwnerTypeUser, "private")
	_ = createTestRepository(t, db, "public-org-repo", orgID, models.OwnerTypeOrganization, "public")
	privateOrgRepo := createTestRepository(t, db, "private-org-repo", orgID, models.OwnerTypeOrganization, "private")

	// Add collaborator to private user repo
	_, err = db.Exec("INSERT INTO repository_collaborators (repository_id, user_id, permission, added_at) VALUES (?, ?, 'read', ?)", privateUserRepo, collaborator, time.Now())
	if err != nil {
		t.Fatalf("Failed to add collaborator: %v", err)
	}

	tests := []struct {
		name     string
		userID   int
		repoID   int
		expected bool
	}{
		{"Root can access any repository", rootUser, privateUserRepo, true},
		{"Owner can access their own repository", ownerUser, privateUserRepo, true},
		{"Anyone can access public repository", outsideUser, publicUserRepo, true},
		{"Org member can access private org repository", orgMember, privateOrgRepo, true},
		{"Collaborator can access repository they have access to", collaborator, privateUserRepo, true},
		{"Outside user cannot access private repository", outsideUser, privateUserRepo, false},
		{"Outside user cannot access private org repository", outsideUser, privateOrgRepo, false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result, err := service.CanAccessRepository(tt.userID, tt.repoID)
			if err != nil {
				t.Fatalf("Unexpected error: %v", err)
			}
			if result != tt.expected {
				t.Errorf("Expected %v, got %v", tt.expected, result)
			}
		})
	}
}

func TestPermissionService_CanModifyRepository(t *testing.T) {
	db := setupPermissionTestDB(t)
	defer db.Close()

	service := NewPermissionServiceWithDB(db)

	// Create test users
	rootUser := createPermissionTestUser(t, db, "root", "root@test.com", models.RoleRoot, true)
	ownerUser := createPermissionTestUser(t, db, "owner", "owner@test.com", models.RoleUser, true)
	orgOwner := createPermissionTestUser(t, db, "orgowner", "orgowner@test.com", models.RoleUser, true)
	orgMaintainer := createPermissionTestUser(t, db, "maintainer", "maintainer@test.com", models.RoleUser, true)
	orgDeveloper := createPermissionTestUser(t, db, "developer", "developer@test.com", models.RoleUser, true)
	writeCollaborator := createPermissionTestUser(t, db, "writer", "writer@test.com", models.RoleUser, true)
	readCollaborator := createPermissionTestUser(t, db, "reader", "reader@test.com", models.RoleUser, true)
	outsideUser := createPermissionTestUser(t, db, "outside", "outside@test.com", models.RoleUser, true)

	// Create test organization and add members
	orgID := createTestOrganization(t, db, "testorg", "Test Organization", orgOwner)
	_, err := db.Exec("INSERT INTO organization_members (organization_id, user_id, role, joined_at) VALUES (?, ?, 'maintainer', ?)", orgID, orgMaintainer, time.Now())
	if err != nil {
		t.Fatalf("Failed to add maintainer: %v", err)
	}
	_, err = db.Exec("INSERT INTO organization_members (organization_id, user_id, role, joined_at) VALUES (?, ?, 'developer', ?)", orgID, orgDeveloper, time.Now())
	if err != nil {
		t.Fatalf("Failed to add developer: %v", err)
	}

	// Create test repositories
	userRepo := createTestRepository(t, db, "user-repo", ownerUser, models.OwnerTypeUser, "private")
	orgRepo := createTestRepository(t, db, "org-repo", orgID, models.OwnerTypeOrganization, "private")

	// Add collaborators
	_, err = db.Exec("INSERT INTO repository_collaborators (repository_id, user_id, permission, added_at) VALUES (?, ?, 'write', ?)", userRepo, writeCollaborator, time.Now())
	if err != nil {
		t.Fatalf("Failed to add write collaborator: %v", err)
	}
	_, err = db.Exec("INSERT INTO repository_collaborators (repository_id, user_id, permission, added_at) VALUES (?, ?, 'read', ?)", userRepo, readCollaborator, time.Now())
	if err != nil {
		t.Fatalf("Failed to add read collaborator: %v", err)
	}

	tests := []struct {
		name     string
		userID   int
		repoID   int
		expected bool
	}{
		{"Root can modify any repository", rootUser, userRepo, true},
		{"Owner can modify their repository", ownerUser, userRepo, true},
		{"Org owner can modify org repository", orgOwner, orgRepo, true},
		{"Org maintainer can modify org repository", orgMaintainer, orgRepo, true},
		{"Org developer cannot modify org repository", orgDeveloper, orgRepo, false},
		{"Write collaborator can modify repository", writeCollaborator, userRepo, true},
		{"Read collaborator cannot modify repository", readCollaborator, userRepo, false},
		{"Outside user cannot modify repository", outsideUser, userRepo, false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result, err := service.CanModifyRepository(tt.userID, tt.repoID)
			if err != nil {
				t.Fatalf("Unexpected error: %v", err)
			}
			if result != tt.expected {
				t.Errorf("Expected %v, got %v", tt.expected, result)
			}
		})
	}
}

func TestPermissionService_LogAuditEvent(t *testing.T) {
	db := setupPermissionTestDB(t)
	defer db.Close()

	service := NewPermissionServiceWithDB(db)

	// Create test user
	userID := createPermissionTestUser(t, db, "testuser", "test@test.com", models.RoleUser, true)

	// Test logging audit event
	err := service.LogAuditEvent(&userID, AuditActionLogin, nil, "user", "User logged in", "192.168.1.1", "Mozilla/5.0")
	if err != nil {
		t.Fatalf("Failed to log audit event: %v", err)
	}

	// Verify the audit log was created
	var count int
	err = db.QueryRow("SELECT COUNT(*) FROM audit_logs WHERE user_id = ? AND action = ?", userID, AuditActionLogin).Scan(&count)
	if err != nil {
		t.Fatalf("Failed to query audit logs: %v", err)
	}

	if count != 1 {
		t.Errorf("Expected 1 audit log entry, got %d", count)
	}
}

func TestPermissionService_GetAuditLogs(t *testing.T) {
	db := setupPermissionTestDB(t)
	defer db.Close()

	service := NewPermissionServiceWithDB(db)

	// Create test user
	userID := createPermissionTestUser(t, db, "testuser", "test@test.com", models.RoleUser, true)

	// Create multiple audit log entries
	events := []AuditAction{AuditActionLogin, AuditActionUserUpdate, AuditActionLogout}
	for _, event := range events {
		err := service.LogAuditEvent(&userID, event, nil, "user", "Test event", "192.168.1.1", "Mozilla/5.0")
		if err != nil {
			t.Fatalf("Failed to log audit event: %v", err)
		}
	}

	// Test getting all audit logs
	logs, err := service.GetAuditLogs(nil, "", "", 10, 0)
	if err != nil {
		t.Fatalf("Failed to get audit logs: %v", err)
	}

	if len(logs) != 3 {
		t.Errorf("Expected 3 audit logs, got %d", len(logs))
	}

	// Test filtering by user
	logs, err = service.GetAuditLogs(&userID, "", "", 10, 0)
	if err != nil {
		t.Fatalf("Failed to get audit logs by user: %v", err)
	}

	if len(logs) != 3 {
		t.Errorf("Expected 3 audit logs for user, got %d", len(logs))
	}

	// Test filtering by action
	logs, err = service.GetAuditLogs(nil, AuditActionLogin, "", 10, 0)
	if err != nil {
		t.Fatalf("Failed to get audit logs by action: %v", err)
	}

	if len(logs) != 1 {
		t.Errorf("Expected 1 audit log for login action, got %d", len(logs))
	}
}

func TestPermissionService_DetectSuspiciousActivity(t *testing.T) {
	db := setupPermissionTestDB(t)
	defer db.Close()

	service := NewPermissionServiceWithDB(db)

	// Create test user
	userID := createPermissionTestUser(t, db, "testuser", "test@test.com", models.RoleUser, true)

	// Test normal activity (should not be suspicious)
	suspicious, err := service.DetectSuspiciousActivity(userID, "192.168.1.1", time.Hour)
	if err != nil {
		t.Fatalf("Failed to detect suspicious activity: %v", err)
	}
	if suspicious {
		t.Error("Expected normal activity to not be suspicious")
	}

	// Create multiple failed login attempts
	for i := 0; i < 6; i++ {
		err := service.LogAuditEvent(&userID, AuditActionLoginFailed, nil, "user", "Failed login", "192.168.1.1", "Mozilla/5.0")
		if err != nil {
			t.Fatalf("Failed to log failed login: %v", err)
		}
	}

	// Test suspicious activity detection
	suspicious, err = service.DetectSuspiciousActivity(userID, "192.168.1.1", time.Hour)
	if err != nil {
		t.Fatalf("Failed to detect suspicious activity: %v", err)
	}
	if !suspicious {
		t.Error("Expected multiple failed logins to be suspicious")
	}
}

func TestPermissionService_ValidatePermissionLevel(t *testing.T) {
	service := &PermissionService{}

	tests := []struct {
		name       string
		permission models.RepositoryPermissionLevel
		expected   bool
	}{
		{"Valid read permission", models.PermissionRead, true},
		{"Valid write permission", models.PermissionWrite, true},
		{"Valid admin permission", models.PermissionAdmin, true},
		{"Invalid permission", models.RepositoryPermissionLevel("invalid"), false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result := service.ValidatePermissionLevel(tt.permission)
			if result != tt.expected {
				t.Errorf("Expected %v, got %v", tt.expected, result)
			}
		})
	}
}

func TestPermissionService_ValidateOrganizationRole(t *testing.T) {
	service := &PermissionService{}

	tests := []struct {
		name     string
		role     models.OrganizationMemberRole
		expected bool
	}{
		{"Valid owner role", models.OrgRoleOwner, true},
		{"Valid admin role", models.OrgRoleAdmin, true},
		{"Valid maintainer role", models.OrgRoleMaintainer, true},
		{"Valid developer role", models.OrgRoleDeveloper, true},
		{"Valid guest role", models.OrgRoleGuest, true},
		{"Invalid role", models.OrganizationMemberRole("invalid"), false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result := service.ValidateOrganizationRole(tt.role)
			if result != tt.expected {
				t.Errorf("Expected %v, got %v", tt.expected, result)
			}
		})
	}
}

func TestPermissionService_ValidateUserRole(t *testing.T) {
	service := &PermissionService{}

	tests := []struct {
		name     string
		role     models.UserRole
		expected bool
	}{
		{"Valid root role", models.RoleRoot, true},
		{"Valid admin role", models.RoleAdmin, true},
		{"Valid user role", models.RoleUser, true},
		{"Invalid role", models.UserRole("invalid"), false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result := service.ValidateUserRole(tt.role)
			if result != tt.expected {
				t.Errorf("Expected %v, got %v", tt.expected, result)
			}
		})
	}
}