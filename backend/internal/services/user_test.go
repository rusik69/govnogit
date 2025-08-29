package services

import (
	"database/sql"
	"fmt"
	"testing"

	"github.com/rusik69/govnogit/backend/internal/database"
	"github.com/rusik69/govnogit/backend/internal/models"
)

// setupTestDB creates a test database for testing
func setupTestDB(t *testing.T) *sql.DB {
	db, err := sql.Open("sqlite3", ":memory:")
	if err != nil {
		t.Fatalf("Failed to create test database: %v", err)
	}

	// Create users table
	createUsersTable := `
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
	`
	if _, err := db.Exec(createUsersTable); err != nil {
		t.Fatalf("Failed to create users table: %v", err)
	}

	// Create repositories table for statistics
	createReposTable := `
		CREATE TABLE repositories (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			name TEXT NOT NULL,
			owner_id INTEGER NOT NULL,
			owner_type TEXT DEFAULT 'user',
			created_at DATETIME DEFAULT CURRENT_TIMESTAMP
		);
	`
	if _, err := db.Exec(createReposTable); err != nil {
		t.Fatalf("Failed to create repositories table: %v", err)
	}

	// Create organizations table with all required columns
	createOrganizationsTable := `
		CREATE TABLE organizations (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			name TEXT NOT NULL UNIQUE,
			display_name TEXT NOT NULL,
			description TEXT DEFAULT '',
			created_by INTEGER NOT NULL,
			avatar_url TEXT DEFAULT '',
			website TEXT DEFAULT '',
			location TEXT DEFAULT '',
			owner_id INTEGER NULL,
			is_active INTEGER DEFAULT 1,
			created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
			updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
		);
	`
	if _, err := db.Exec(createOrganizationsTable); err != nil {
		t.Fatalf("Failed to create organizations table: %v", err)
	}

	// Create organization_members table for statistics
	createOrgMembersTable := `
		CREATE TABLE organization_members (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			organization_id INTEGER NOT NULL,
			user_id INTEGER NOT NULL,
			role TEXT DEFAULT 'developer',
			joined_at DATETIME DEFAULT CURRENT_TIMESTAMP
		);
	`
	if _, err := db.Exec(createOrgMembersTable); err != nil {
		t.Fatalf("Failed to create organization_members table: %v", err)
	}

	return db
}

// setupUserService creates a UserService with test database
func setupUserService(t *testing.T) (*UserService, *sql.DB) {
	db := setupTestDB(t)
	
	// Override the global database connection for testing
	originalDB := database.DB
	database.DB = db
	
	service := NewUserService()
	
	// Restore original DB connection after test
	t.Cleanup(func() {
		db.Close()
		database.DB = originalDB
	})
	
	return service, db
}

func TestCreateRootUser(t *testing.T) {
	service, _ := setupUserService(t)

	// Test creating root user
	password, err := service.CreateRootUser()
	if err != nil {
		t.Fatalf("Failed to create root user: %v", err)
	}

	if password == "" {
		t.Error("Expected password to be returned")
	}

	// Test that root user exists
	user, err := service.GetUserByUsername("root")
	if err != nil {
		t.Fatalf("Failed to get root user: %v", err)
	}

	if user.Role != models.RoleRoot {
		t.Errorf("Expected role to be 'root', got %s", user.Role)
	}

	if user.Username != "root" {
		t.Errorf("Expected username to be 'root', got %s", user.Username)
	}

	// Test that creating root user again returns empty password
	password2, err := service.CreateRootUser()
	if err != nil {
		t.Fatalf("Failed to handle existing root user: %v", err)
	}

	if password2 != "" {
		t.Error("Expected empty password when root user already exists")
	}
}

func TestCreateUser(t *testing.T) {
	service, _ := setupUserService(t)

	// Create root user first
	_, err := service.CreateRootUser()
	if err != nil {
		t.Fatalf("Failed to create root user: %v", err)
	}

	rootUser, err := service.GetUserByUsername("root")
	if err != nil {
		t.Fatalf("Failed to get root user: %v", err)
	}

	// Test creating a new user
	newUser := &models.User{
		Username: "testuser",
		Email:    "test@example.com",
		FullName: "Test User",
		Bio:      "Test bio",
		Role:     models.RoleUser,
		IsActive: true,
	}

	createdUser, err := service.CreateUser(newUser, "password123", rootUser.ID)
	if err != nil {
		t.Fatalf("Failed to create user: %v", err)
	}

	if createdUser.ID == 0 {
		t.Error("Expected user ID to be set")
	}

	if createdUser.Username != "testuser" {
		t.Errorf("Expected username to be 'testuser', got %s", createdUser.Username)
	}

	if !createdUser.IsActive {
		t.Error("Expected user to be active")
	}

	// Test creating user with invalid permissions
	regularUser := &models.User{
		Username: "regular",
		Email:    "regular@example.com",
		Role:     models.RoleUser,
	}

	_, err = service.CreateUser(regularUser, "password123", createdUser.ID)
	if err == nil {
		t.Error("Expected error when creating user without permissions")
	}
}

func TestGetUser(t *testing.T) {
	service, _ := setupUserService(t)

	// Create root user
	_, err := service.CreateRootUser()
	if err != nil {
		t.Fatalf("Failed to create root user: %v", err)
	}

	rootUser, err := service.GetUserByUsername("root")
	if err != nil {
		t.Fatalf("Failed to get root user: %v", err)
	}

	// Test getting user by ID
	user, err := service.GetUser(rootUser.ID)
	if err != nil {
		t.Fatalf("Failed to get user by ID: %v", err)
	}

	if user.Username != "root" {
		t.Errorf("Expected username to be 'root', got %s", user.Username)
	}

	// Test getting non-existent user
	_, err = service.GetUser(999)
	if err == nil {
		t.Error("Expected error when getting non-existent user")
	}
}

func TestGetUserByUsername(t *testing.T) {
	service, _ := setupUserService(t)

	// Create root user
	_, err := service.CreateRootUser()
	if err != nil {
		t.Fatalf("Failed to create root user: %v", err)
	}

	// Test getting user by username
	user, err := service.GetUserByUsername("root")
	if err != nil {
		t.Fatalf("Failed to get user by username: %v", err)
	}

	if user.Role != models.RoleRoot {
		t.Errorf("Expected role to be 'root', got %s", user.Role)
	}

	// Test getting non-existent user
	_, err = service.GetUserByUsername("nonexistent")
	if err == nil {
		t.Error("Expected error when getting non-existent user")
	}
}

func TestGetUserByEmail(t *testing.T) {
	service, _ := setupUserService(t)

	// Create root user
	_, err := service.CreateRootUser()
	if err != nil {
		t.Fatalf("Failed to create root user: %v", err)
	}

	// Test getting user by email
	user, err := service.GetUserByEmail("root@localhost")
	if err != nil {
		t.Fatalf("Failed to get user by email: %v", err)
	}

	if user.Username != "root" {
		t.Errorf("Expected username to be 'root', got %s", user.Username)
	}

	// Test getting non-existent user
	_, err = service.GetUserByEmail("nonexistent@example.com")
	if err == nil {
		t.Error("Expected error when getting non-existent user")
	}
}

func TestUpdateUser(t *testing.T) {
	service, _ := setupUserService(t)

	// Create root user
	_, err := service.CreateRootUser()
	if err != nil {
		t.Fatalf("Failed to create root user: %v", err)
	}

	rootUser, err := service.GetUserByUsername("root")
	if err != nil {
		t.Fatalf("Failed to get root user: %v", err)
	}

	// Create a test user
	testUser := &models.User{
		Username: "testuser",
		Email:    "test@example.com",
		FullName: "Test User",
		Role:     models.RoleUser,
	}

	createdUser, err := service.CreateUser(testUser, "password123", rootUser.ID)
	if err != nil {
		t.Fatalf("Failed to create test user: %v", err)
	}

	// Update user profile
	createdUser.FullName = "Updated Test User"
	createdUser.Bio = "Updated bio"
	createdUser.Location = "Test Location"

	err = service.UpdateUser(createdUser, rootUser.ID)
	if err != nil {
		t.Fatalf("Failed to update user: %v", err)
	}

	// Verify update
	updatedUser, err := service.GetUser(createdUser.ID)
	if err != nil {
		t.Fatalf("Failed to get updated user: %v", err)
	}

	if updatedUser.FullName != "Updated Test User" {
		t.Errorf("Expected full name to be 'Updated Test User', got %s", updatedUser.FullName)
	}

	if updatedUser.Bio != "Updated bio" {
		t.Errorf("Expected bio to be 'Updated bio', got %s", updatedUser.Bio)
	}
}

func TestUpdateUserProfile(t *testing.T) {
	service, _ := setupUserService(t)

	// Create root user
	_, err := service.CreateRootUser()
	if err != nil {
		t.Fatalf("Failed to create root user: %v", err)
	}

	rootUser, err := service.GetUserByUsername("root")
	if err != nil {
		t.Fatalf("Failed to get root user: %v", err)
	}

	// Update profile
	err = service.UpdateUserProfile(rootUser.ID, "Root Administrator", "https://example.com/avatar.jpg", "System admin", "Server Room", "https://example.com")
	if err != nil {
		t.Fatalf("Failed to update user profile: %v", err)
	}

	// Verify update
	updatedUser, err := service.GetUser(rootUser.ID)
	if err != nil {
		t.Fatalf("Failed to get updated user: %v", err)
	}

	if updatedUser.FullName != "Root Administrator" {
		t.Errorf("Expected full name to be 'Root Administrator', got %s", updatedUser.FullName)
	}

	if updatedUser.Bio != "System admin" {
		t.Errorf("Expected bio to be 'System admin', got %s", updatedUser.Bio)
	}
}

func TestUpdatePassword(t *testing.T) {
	service, _ := setupUserService(t)

	// Create root user
	_, err := service.CreateRootUser()
	if err != nil {
		t.Fatalf("Failed to create root user: %v", err)
	}

	rootUser, err := service.GetUserByUsername("root")
	if err != nil {
		t.Fatalf("Failed to get root user: %v", err)
	}

	// Update password
	err = service.UpdatePassword(rootUser.ID, "newpassword123", rootUser.ID)
	if err != nil {
		t.Fatalf("Failed to update password: %v", err)
	}

	// Verify password was updated by getting user with password hash
	updatedUser, err := service.GetUserByEmail("root@localhost")
	if err != nil {
		t.Fatalf("Failed to get updated user: %v", err)
	}

	// Verify new password works
	err = service.VerifyPassword(updatedUser, "newpassword123")
	if err != nil {
		t.Error("New password should be valid")
	}
}

func TestUpdateLastLogin(t *testing.T) {
	service, _ := setupUserService(t)

	// Create root user
	_, err := service.CreateRootUser()
	if err != nil {
		t.Fatalf("Failed to create root user: %v", err)
	}

	rootUser, err := service.GetUserByUsername("root")
	if err != nil {
		t.Fatalf("Failed to get root user: %v", err)
	}

	// Update last login
	err = service.UpdateLastLogin(rootUser.ID)
	if err != nil {
		t.Fatalf("Failed to update last login: %v", err)
	}

	// Verify last login was updated
	updatedUser, err := service.GetUser(rootUser.ID)
	if err != nil {
		t.Fatalf("Failed to get updated user: %v", err)
	}

	if updatedUser.LastLoginAt == nil {
		t.Error("Expected last login to be set")
	}
}

func TestUpdateUserStatus(t *testing.T) {
	service, _ := setupUserService(t)

	// Create root user
	_, err := service.CreateRootUser()
	if err != nil {
		t.Fatalf("Failed to create root user: %v", err)
	}

	rootUser, err := service.GetUserByUsername("root")
	if err != nil {
		t.Fatalf("Failed to get root user: %v", err)
	}

	// Create test user
	testUser := &models.User{
		Username: "testuser",
		Email:    "test@example.com",
		Role:     models.RoleUser,
	}

	createdUser, err := service.CreateUser(testUser, "password123", rootUser.ID)
	if err != nil {
		t.Fatalf("Failed to create test user: %v", err)
	}

	// Deactivate user
	err = service.UpdateUserStatus(createdUser.ID, false, rootUser.ID)
	if err != nil {
		t.Fatalf("Failed to update user status: %v", err)
	}

	// Verify status was updated
	updatedUser, err := service.GetUser(createdUser.ID)
	if err != nil {
		t.Fatalf("Failed to get updated user: %v", err)
	}

	if updatedUser.IsActive {
		t.Error("Expected user to be inactive")
	}
}

func TestListUsers(t *testing.T) {
	service, _ := setupUserService(t)

	// Create root user
	_, err := service.CreateRootUser()
	if err != nil {
		t.Fatalf("Failed to create root user: %v", err)
	}

	rootUser, err := service.GetUserByUsername("root")
	if err != nil {
		t.Fatalf("Failed to get root user: %v", err)
	}

	// Create test users
	for i := 0; i < 5; i++ {
		testUser := &models.User{
			Username: fmt.Sprintf("user%d", i),
			Email:    fmt.Sprintf("user%d@example.com", i),
			Role:     models.RoleUser,
		}
		_, err := service.CreateUser(testUser, "password123", rootUser.ID)
		if err != nil {
			t.Fatalf("Failed to create test user %d: %v", i, err)
		}
	}

	// List users
	users, err := service.ListUsers(10, 0)
	if err != nil {
		t.Fatalf("Failed to list users: %v", err)
	}

	if len(users) != 6 { // 5 test users + 1 root user
		t.Errorf("Expected 6 users, got %d", len(users))
	}

	// Test pagination
	users, err = service.ListUsers(3, 0)
	if err != nil {
		t.Fatalf("Failed to list users with pagination: %v", err)
	}

	if len(users) != 3 {
		t.Errorf("Expected 3 users, got %d", len(users))
	}
}

func TestSearchUsers(t *testing.T) {
	service, _ := setupUserService(t)

	// Create root user
	_, err := service.CreateRootUser()
	if err != nil {
		t.Fatalf("Failed to create root user: %v", err)
	}

	rootUser, err := service.GetUserByUsername("root")
	if err != nil {
		t.Fatalf("Failed to get root user: %v", err)
	}

	// Create test users
	testUsers := []*models.User{
		{Username: "alice", Email: "alice@example.com", FullName: "Alice Smith", Role: models.RoleUser},
		{Username: "bob", Email: "bob@example.com", FullName: "Bob Johnson", Role: models.RoleAdmin},
		{Username: "charlie", Email: "charlie@example.com", FullName: "Charlie Brown", Role: models.RoleUser},
	}

	for _, user := range testUsers {
		_, err := service.CreateUser(user, "password123", rootUser.ID)
		if err != nil {
			t.Fatalf("Failed to create test user %s: %v", user.Username, err)
		}
	}

	// Search by username
	result, err := service.SearchUsers("alice", "", nil, 10, 0)
	if err != nil {
		t.Fatalf("Failed to search users: %v", err)
	}

	if result.Total != 1 {
		t.Errorf("Expected 1 user, got %d", result.Total)
	}

	if len(result.Users) != 1 || result.Users[0].Username != "alice" {
		t.Error("Expected to find alice")
	}

	// Search by role
	result, err = service.SearchUsers("", models.RoleAdmin, nil, 10, 0)
	if err != nil {
		t.Fatalf("Failed to search users by role: %v", err)
	}

	if result.Total != 1 {
		t.Errorf("Expected 1 admin user, got %d", result.Total)
	}

	// Search by full name
	result, err = service.SearchUsers("Smith", "", nil, 10, 0)
	if err != nil {
		t.Fatalf("Failed to search users by full name: %v", err)
	}

	if result.Total != 1 {
		t.Errorf("Expected 1 user with Smith, got %d", result.Total)
	}
}

func TestPermissionMethods(t *testing.T) {
	service, _ := setupUserService(t)

	// Create root user
	_, err := service.CreateRootUser()
	if err != nil {
		t.Fatalf("Failed to create root user: %v", err)
	}

	rootUser, err := service.GetUserByUsername("root")
	if err != nil {
		t.Fatalf("Failed to get root user: %v", err)
	}

	// Create admin and regular users
	adminUser := &models.User{
		Username: "admin",
		Email:    "admin@example.com",
		Role:     models.RoleAdmin,
		IsActive: true,
	}
	createdAdmin, err := service.CreateUser(adminUser, "password123", rootUser.ID)
	if err != nil {
		t.Fatalf("Failed to create admin user: %v", err)
	}

	regularUser := &models.User{
		Username: "user",
		Email:    "user@example.com",
		Role:     models.RoleUser,
		IsActive: true,
	}
	createdUser, err := service.CreateUser(regularUser, "password123", rootUser.ID)
	if err != nil {
		t.Fatalf("Failed to create regular user: %v", err)
	}

	// Test CanManageUsers
	if !service.CanManageUsers(rootUser.ID) {
		t.Error("Root user should be able to manage users")
	}

	if !service.CanManageUsers(createdAdmin.ID) {
		t.Error("Admin user should be able to manage users")
	}

	if service.CanManageUsers(createdUser.ID) {
		t.Error("Regular user should not be able to manage users")
	}

	// Test CanManageUser
	if !service.CanManageUser(rootUser.ID, createdUser.ID) {
		t.Error("Root user should be able to manage any user")
	}

	if !service.CanManageUser(createdAdmin.ID, createdUser.ID) {
		t.Error("Admin user should be able to manage regular users")
	}

	if service.CanManageUser(createdAdmin.ID, rootUser.ID) {
		t.Error("Admin user should not be able to manage root user")
	}

	if !service.CanManageUser(createdUser.ID, createdUser.ID) {
		t.Error("User should be able to manage themselves")
	}

	// Test CanManageSystem
	if !service.CanManageSystem(rootUser.ID) {
		t.Error("Root user should be able to manage system")
	}

	if service.CanManageSystem(createdAdmin.ID) {
		t.Error("Admin user should not be able to manage system")
	}

	if service.CanManageSystem(createdUser.ID) {
		t.Error("Regular user should not be able to manage system")
	}
}

func TestValidateUserData(t *testing.T) {
	service, _ := setupUserService(t)

	// Test valid user
	validUser := &models.User{
		Username: "testuser",
		Email:    "test@example.com",
		FullName: "Test User",
		Role:     models.RoleUser,
	}

	err := service.validateUserData(validUser)
	if err != nil {
		t.Errorf("Valid user should pass validation: %v", err)
	}

	// Test invalid username
	invalidUser := &models.User{
		Username: "ab", // Too short
		Email:    "test@example.com",
		Role:     models.RoleUser,
	}

	err = service.validateUserData(invalidUser)
	if err == nil {
		t.Error("Should fail validation for short username")
	}

	// Test invalid email
	invalidUser = &models.User{
		Username: "testuser",
		Email:    "", // Empty email
		Role:     models.RoleUser,
	}

	err = service.validateUserData(invalidUser)
	if err == nil {
		t.Error("Should fail validation for empty email")
	}

	// Test invalid role
	invalidUser = &models.User{
		Username: "testuser",
		Email:    "test@example.com",
		Role:     "invalid", // Invalid role
	}

	err = service.validateUserData(invalidUser)
	if err == nil {
		t.Error("Should fail validation for invalid role")
	}
}

func TestIsUsernameAvailable(t *testing.T) {
	service, _ := setupUserService(t)

	// Create root user
	_, err := service.CreateRootUser()
	if err != nil {
		t.Fatalf("Failed to create root user: %v", err)
	}

	// Test existing username
	available, err := service.IsUsernameAvailable("root", 0)
	if err != nil {
		t.Fatalf("Failed to check username availability: %v", err)
	}

	if available {
		t.Error("Username 'root' should not be available")
	}

	// Test new username
	available, err = service.IsUsernameAvailable("newuser", 0)
	if err != nil {
		t.Fatalf("Failed to check username availability: %v", err)
	}

	if !available {
		t.Error("Username 'newuser' should be available")
	}
}

func TestIsEmailAvailable(t *testing.T) {
	service, _ := setupUserService(t)

	// Create root user
	_, err := service.CreateRootUser()
	if err != nil {
		t.Fatalf("Failed to create root user: %v", err)
	}

	// Test existing email
	available, err := service.IsEmailAvailable("root@localhost", 0)
	if err != nil {
		t.Fatalf("Failed to check email availability: %v", err)
	}

	if available {
		t.Error("Email 'root@localhost' should not be available")
	}

	// Test new email
	available, err = service.IsEmailAvailable("new@example.com", 0)
	if err != nil {
		t.Fatalf("Failed to check email availability: %v", err)
	}

	if !available {
		t.Error("Email 'new@example.com' should be available")
	}
}

func TestGetUserCount(t *testing.T) {
	service, _ := setupUserService(t)

	// Initially should be 0
	count, err := service.GetUserCount()
	if err != nil {
		t.Fatalf("Failed to get user count: %v", err)
	}

	if count != 0 {
		t.Errorf("Expected 0 users, got %d", count)
	}

	// Create root user
	_, err = service.CreateRootUser()
	if err != nil {
		t.Fatalf("Failed to create root user: %v", err)
	}

	count, err = service.GetUserCount()
	if err != nil {
		t.Fatalf("Failed to get user count: %v", err)
	}

	if count != 1 {
		t.Errorf("Expected 1 user, got %d", count)
	}
}

func TestGetActiveUserCount(t *testing.T) {
	service, _ := setupUserService(t)

	// Create root user
	_, err := service.CreateRootUser()
	if err != nil {
		t.Fatalf("Failed to create root user: %v", err)
	}

	rootUser, err := service.GetUserByUsername("root")
	if err != nil {
		t.Fatalf("Failed to get root user: %v", err)
	}

	// Create and deactivate a user
	testUser := &models.User{
		Username: "testuser",
		Email:    "test@example.com",
		Role:     models.RoleUser,
		IsActive: true,
	}

	createdUser, err := service.CreateUser(testUser, "password123", rootUser.ID)
	if err != nil {
		t.Fatalf("Failed to create test user: %v", err)
	}

	// Should have 2 active users
	count, err := service.GetActiveUserCount()
	if err != nil {
		t.Fatalf("Failed to get active user count: %v", err)
	}

	if count != 2 {
		t.Errorf("Expected 2 active users, got %d", count)
	}

	// Deactivate user
	err = service.UpdateUserStatus(createdUser.ID, false, rootUser.ID)
	if err != nil {
		t.Fatalf("Failed to deactivate user: %v", err)
	}

	// Should have 1 active user
	count, err = service.GetActiveUserCount()
	if err != nil {
		t.Fatalf("Failed to get active user count: %v", err)
	}

	if count != 1 {
		t.Errorf("Expected 1 active user, got %d", count)
	}
}

func TestVerifyPassword(t *testing.T) {
	service, _ := setupUserService(t)

	// Create root user
	password, err := service.CreateRootUser()
	if err != nil {
		t.Fatalf("Failed to create root user: %v", err)
	}

	rootUser, err := service.GetUserByEmail("root@localhost")
	if err != nil {
		t.Fatalf("Failed to get root user: %v", err)
	}

	// Test correct password
	err = service.VerifyPassword(rootUser, password)
	if err != nil {
		t.Error("Correct password should verify successfully")
	}

	// Test incorrect password
	err = service.VerifyPassword(rootUser, "wrongpassword")
	if err == nil {
		t.Error("Incorrect password should fail verification")
	}
}