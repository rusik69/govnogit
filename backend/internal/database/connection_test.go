package database

import (
	"os"
	"testing"
)

func TestInitDB(t *testing.T) {
	// Use a temporary database file for testing
	testDBPath := "./test_govnogit.db"
	defer func() { _ = os.Remove(testDBPath) }() // Ignore error in test cleanup

	// Test database initialization
	config := DatabaseConfig{
		Driver: "sqlite3",
		DBName: testDBPath,
	}
	err := InitDB(config)
	if err != nil {
		t.Fatalf("Failed to initialize database: %v", err)
	}

	// Test that we can get the database connection
	db := GetDB()
	if db == nil {
		t.Fatal("Database connection is nil")
	}

	// Test that we can ping the database
	err = db.Ping()
	if err != nil {
		t.Fatalf("Failed to ping database: %v", err)
	}

	// Test closing the database
	err = CloseDB()
	if err != nil {
		t.Fatalf("Failed to close database: %v", err)
	}
}

func TestRunMigrations(t *testing.T) {
	// Use a temporary database file for testing
	testDBPath := "./test_migrations.db"
	defer func() { _ = os.Remove(testDBPath) }() // Ignore error in test cleanup

	// Initialize database
	config := DatabaseConfig{
		Driver: "sqlite3",
		DBName: testDBPath,
	}
	err := InitDB(config)
	if err != nil {
		t.Fatalf("Failed to initialize database: %v", err)
	}
	defer func() { _ = CloseDB() }() // Ignore error in test cleanup

	// Run migrations
	err = RunMigrations()
	if err != nil {
		t.Fatalf("Failed to run migrations: %v", err)
	}

	// Verify that tables were created
	db := GetDB()

	// Check users table
	var count int
	err = db.QueryRow("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='users'").Scan(&count)
	if err != nil {
		t.Fatalf("Failed to check users table: %v", err)
	}
	if count != 1 {
		t.Errorf("Expected users table to exist, but it doesn't")
	}

	// Check repositories table
	err = db.QueryRow("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='repositories'").Scan(&count)
	if err != nil {
		t.Fatalf("Failed to check repositories table: %v", err)
	}
	if count != 1 {
		t.Errorf("Expected repositories table to exist, but it doesn't")
	}

	// Check schema_migrations table
	err = db.QueryRow("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='schema_migrations'").Scan(&count)
	if err != nil {
		t.Fatalf("Failed to check schema_migrations table: %v", err)
	}
	if count != 1 {
		t.Errorf("Expected schema_migrations table to exist, but it doesn't")
	}

	// Check organizations table
	err = db.QueryRow("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='organizations'").Scan(&count)
	if err != nil {
		t.Fatalf("Failed to check organizations table: %v", err)
	}
	if count != 1 {
		t.Errorf("Expected organizations table to exist, but it doesn't")
	}

	// Check organization_members table
	err = db.QueryRow("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='organization_members'").Scan(&count)
	if err != nil {
		t.Fatalf("Failed to check organization_members table: %v", err)
	}
	if count != 1 {
		t.Errorf("Expected organization_members table to exist, but it doesn't")
	}

	// Check organization_invitations table
	err = db.QueryRow("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='organization_invitations'").Scan(&count)
	if err != nil {
		t.Fatalf("Failed to check organization_invitations table: %v", err)
	}
	if count != 1 {
		t.Errorf("Expected organization_invitations table to exist, but it doesn't")
	}

	// Check repository_collaborators table
	err = db.QueryRow("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='repository_collaborators'").Scan(&count)
	if err != nil {
		t.Fatalf("Failed to check repository_collaborators table: %v", err)
	}
	if count != 1 {
		t.Errorf("Expected repository_collaborators table to exist, but it doesn't")
	}

	// Verify migration records
	var migrationCount int
	err = db.QueryRow("SELECT COUNT(*) FROM schema_migrations").Scan(&migrationCount)
	if err != nil {
		t.Fatalf("Failed to count migrations: %v", err)
	}
	if migrationCount != 15 {
		t.Errorf("Expected 15 migrations, got %d", migrationCount)
	}
}
