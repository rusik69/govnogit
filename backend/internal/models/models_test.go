package models

import (
	"os"
	"testing"

	"github.com/rusik69/govnogit/backend/internal/database"
)

func TestMain(m *testing.M) {
	// Setup test database
	testDBPath := "./test_models.db"

	if err := database.InitDB(database.DatabaseConfig{Driver: "sqlite3", DBName: testDBPath}); err != nil {
		panic("Failed to initialize test database: " + err.Error())
	}

	if err := database.RunMigrations(); err != nil {
		panic("Failed to run migrations: " + err.Error())
	}

	// Run tests
	code := m.Run()

	// Cleanup
	_ = database.CloseDB()    // Ignore error in test cleanup
	_ = os.Remove(testDBPath) // Ignore error in test cleanup

	os.Exit(code)
}

func TestUserModel(t *testing.T) {
	db := database.GetDB()
	if db == nil {
		t.Fatal("Database connection is nil")
	}

	// Test inserting a user
	user := User{
		Username: "testuser",
		Email:    "test@example.com",
		Password: "hashedpassword",
	}

	result, err := db.Exec(
		"INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)",
		user.Username, user.Email, user.Password,
	)
	if err != nil {
		t.Fatalf("Failed to insert user: %v", err)
	}

	userID, err := result.LastInsertId()
	if err != nil {
		t.Fatalf("Failed to get user ID: %v", err)
	}

	// Test retrieving the user
	var retrievedUser User
	err = db.QueryRow(
		"SELECT id, username, email, password_hash, created_at FROM users WHERE id = ?",
		userID,
	).Scan(&retrievedUser.ID, &retrievedUser.Username, &retrievedUser.Email, &retrievedUser.Password, &retrievedUser.CreatedAt)

	if err != nil {
		t.Fatalf("Failed to retrieve user: %v", err)
	}

	// Verify user data
	if retrievedUser.Username != user.Username {
		t.Errorf("Expected username %s, got %s", user.Username, retrievedUser.Username)
	}
	if retrievedUser.Email != user.Email {
		t.Errorf("Expected email %s, got %s", user.Email, retrievedUser.Email)
	}
	if retrievedUser.Password != user.Password {
		t.Errorf("Expected password %s, got %s", user.Password, retrievedUser.Password)
	}
}

func TestRepositoryModel(t *testing.T) {
	db := database.GetDB()
	if db == nil {
		t.Fatal("Database connection is nil")
	}

	// First create a user
	userResult, err := db.Exec(
		"INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)",
		"repoowner", "owner@example.com", "hashedpassword",
	)
	if err != nil {
		t.Fatalf("Failed to insert user: %v", err)
	}

	userID, err := userResult.LastInsertId()
	if err != nil {
		t.Fatalf("Failed to get user ID: %v", err)
	}

	// Test inserting a repository
	repo := Repository{
		Name:        "test-repo",
		Description: "A test repository",
		OwnerID:     int(userID),
		Path:        "/repos/test-repo",
	}

	result, err := db.Exec(
		"INSERT INTO repositories (name, description, owner_id, path) VALUES (?, ?, ?, ?)",
		repo.Name, repo.Description, repo.OwnerID, repo.Path,
	)
	if err != nil {
		t.Fatalf("Failed to insert repository: %v", err)
	}

	repoID, err := result.LastInsertId()
	if err != nil {
		t.Fatalf("Failed to get repository ID: %v", err)
	}

	// Test retrieving the repository
	var retrievedRepo Repository
	err = db.QueryRow(
		"SELECT id, name, description, owner_id, path, created_at, updated_at FROM repositories WHERE id = ?",
		repoID,
	).Scan(&retrievedRepo.ID, &retrievedRepo.Name, &retrievedRepo.Description,
		&retrievedRepo.OwnerID, &retrievedRepo.Path, &retrievedRepo.CreatedAt, &retrievedRepo.UpdatedAt)

	if err != nil {
		t.Fatalf("Failed to retrieve repository: %v", err)
	}

	// Verify repository data
	if retrievedRepo.Name != repo.Name {
		t.Errorf("Expected name %s, got %s", repo.Name, retrievedRepo.Name)
	}
	if retrievedRepo.Description != repo.Description {
		t.Errorf("Expected description %s, got %s", repo.Description, retrievedRepo.Description)
	}
	if retrievedRepo.OwnerID != repo.OwnerID {
		t.Errorf("Expected owner_id %d, got %d", repo.OwnerID, retrievedRepo.OwnerID)
	}
	if retrievedRepo.Path != repo.Path {
		t.Errorf("Expected path %s, got %s", repo.Path, retrievedRepo.Path)
	}

	// Verify timestamps are set
	if retrievedRepo.CreatedAt.IsZero() {
		t.Error("Expected created_at to be set")
	}
	if retrievedRepo.UpdatedAt.IsZero() {
		t.Error("Expected updated_at to be set")
	}
}
