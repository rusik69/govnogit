package services

import (
	"fmt"
	"log"
	"os"
	"time"

	"github.com/rusik69/govnogit/backend/internal/database"
)

// InitializationService handles application startup initialization
type InitializationService struct {
	userService *UserService
}

// NewInitializationService creates a new initialization service
func NewInitializationService() *InitializationService {
	return &InitializationService{
		userService: NewUserService(),
	}
}

// InitializationResult contains the results of system initialization
type InitializationResult struct {
	DatabaseInitialized bool   `json:"database_initialized"`
	MigrationsRun       bool   `json:"migrations_run"`
	RootUserCreated     bool   `json:"root_user_created"`
	RootPassword        string `json:"root_password,omitempty"`
	SystemReady         bool   `json:"system_ready"`
	Errors              []string `json:"errors,omitempty"`
	Warnings            []string `json:"warnings,omitempty"`
}

// InitializeSystem performs complete system initialization
func (s *InitializationService) InitializeSystem() (*InitializationResult, error) {
	result := &InitializationResult{
		Errors:   []string{},
		Warnings: []string{},
	}

	log.Println("Starting system initialization...")

	// Step 1: Validate database connection
	if err := s.validateDatabaseConnection(); err != nil {
		result.Errors = append(result.Errors, fmt.Sprintf("Database connection failed: %v", err))
		return result, fmt.Errorf("database connection validation failed: %w", err)
	}
	result.DatabaseInitialized = true
	log.Println("✓ Database connection validated")

	// Step 2: Run database migrations
	if err := s.runMigrations(); err != nil {
		result.Errors = append(result.Errors, fmt.Sprintf("Migration failed: %v", err))
		return result, fmt.Errorf("database migration failed: %w", err)
	}
	result.MigrationsRun = true
	log.Println("✓ Database migrations completed")

	// Step 3: Initialize root user
	rootPassword, created, err := s.initializeRootUser()
	if err != nil {
		result.Errors = append(result.Errors, fmt.Sprintf("Root user initialization failed: %v", err))
		return result, fmt.Errorf("root user initialization failed: %w", err)
	}
	
	if created {
		result.RootUserCreated = true
		result.RootPassword = rootPassword
		log.Println("✓ Root user created successfully")
		
		// Display root credentials prominently
		s.displayRootCredentials(rootPassword)
	} else {
		result.Warnings = append(result.Warnings, "Root user already exists")
		log.Println("✓ Root user already exists")
	}

	// Step 4: Perform system health checks
	if err := s.performHealthChecks(); err != nil {
		result.Warnings = append(result.Warnings, fmt.Sprintf("Health check warnings: %v", err))
		log.Printf("⚠ Health check warnings: %v", err)
	} else {
		log.Println("✓ System health checks passed")
	}

	// Step 5: Validate system configuration
	if err := s.validateSystemConfiguration(); err != nil {
		result.Warnings = append(result.Warnings, fmt.Sprintf("Configuration warnings: %v", err))
		log.Printf("⚠ Configuration warnings: %v", err)
	} else {
		log.Println("✓ System configuration validated")
	}

	result.SystemReady = true
	log.Println("✓ System initialization completed successfully")

	return result, nil
}

// validateDatabaseConnection ensures the database is accessible
func (s *InitializationService) validateDatabaseConnection() error {
	db := database.GetDB()
	if db == nil {
		return fmt.Errorf("database connection is nil")
	}

	// Test connection with timeout
	ctx, cancel := database.GetContextWithTimeout(30 * time.Second)
	defer cancel()

	if err := db.PingContext(ctx); err != nil {
		return fmt.Errorf("database ping failed: %w", err)
	}

	// Test basic query execution
	var result int
	if err := db.QueryRowContext(ctx, "SELECT 1").Scan(&result); err != nil {
		return fmt.Errorf("basic query test failed: %w", err)
	}

	if result != 1 {
		return fmt.Errorf("unexpected query result: expected 1, got %d", result)
	}

	return nil
}

// runMigrations executes database migrations
func (s *InitializationService) runMigrations() error {
	return database.RunMigrations()
}

// initializeRootUser creates the root user if it doesn't exist
func (s *InitializationService) initializeRootUser() (password string, created bool, err error) {
	// Check if root user already exists
	rootUsers, err := s.userService.GetUsersByRole("root")
	if err != nil {
		return "", false, fmt.Errorf("failed to check for existing root users: %w", err)
	}

	if len(rootUsers) > 0 {
		// Root user already exists
		log.Printf("Root user already exists: %s", rootUsers[0].Username)
		return "", false, nil
	}

	// Create root user
	password, err = s.userService.CreateRootUser()
	if err != nil {
		return "", false, fmt.Errorf("failed to create root user: %w", err)
	}

	if password == "" {
		// Root user already existed
		return "", false, nil
	}

	return password, true, nil
}

// displayRootCredentials shows the root user credentials prominently
func (s *InitializationService) displayRootCredentials(password string) {
	fmt.Println()
	fmt.Println("================================================================================")
	fmt.Println("                           ROOT USER CREDENTIALS")
	fmt.Println("================================================================================")
	fmt.Printf("  Username: root\n")
	fmt.Printf("  Password: %s\n", password)
	fmt.Println()
	fmt.Println("  IMPORTANT: Please save these credentials securely!")
	fmt.Println("  You can change the password after logging in.")
	fmt.Println("================================================================================")
	fmt.Println()

	// Also log to application logs
	log.Printf("Root user created - Username: root, Password: %s", password)
}

// performHealthChecks runs basic system health checks
func (s *InitializationService) performHealthChecks() error {
	var warnings []string

	// Check database table existence
	if err := s.checkRequiredTables(); err != nil {
		warnings = append(warnings, fmt.Sprintf("Table check failed: %v", err))
	}

	// Check user count
	userCount, err := s.userService.GetUserCount()
	if err != nil {
		warnings = append(warnings, fmt.Sprintf("User count check failed: %v", err))
	} else if userCount == 0 {
		warnings = append(warnings, "No users found in database")
	}

	// Check for admin users
	adminUsers, err := s.userService.GetUsersByRole("admin")
	if err != nil {
		warnings = append(warnings, fmt.Sprintf("Admin user check failed: %v", err))
	} else if len(adminUsers) == 0 {
		warnings = append(warnings, "No admin users found")
	}

	// Check database connectivity
	db := database.GetDB()
	if err := db.Ping(); err != nil {
		warnings = append(warnings, fmt.Sprintf("Database connectivity issue: %v", err))
	}

	if len(warnings) > 0 {
		return fmt.Errorf("health check warnings: %v", warnings)
	}

	return nil
}

// checkRequiredTables verifies that all required tables exist
func (s *InitializationService) checkRequiredTables() error {
	requiredTables := []string{
		"users",
		"organizations", 
		"organization_members",
		"organization_invitations",
		"repositories",
		"repository_collaborators",
		"user_activity_logs",
		"audit_logs",
		"schema_migrations",
	}

	db := database.GetDB()
	for _, table := range requiredTables {
		var exists bool
		var query string

		if database.GetDriverName() == "postgres" {
			query = "SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = $1)"
		} else {
			query = "SELECT COUNT(*) > 0 FROM sqlite_master WHERE type='table' AND name = ?"
		}

		err := db.QueryRow(query, table).Scan(&exists)
		if err != nil {
			return fmt.Errorf("failed to check table %s: %w", table, err)
		}

		if !exists {
			return fmt.Errorf("required table %s does not exist", table)
		}
	}

	return nil
}

// validateSystemConfiguration checks system configuration
func (s *InitializationService) validateSystemConfiguration() error {
	var warnings []string

	// Check environment variables
	requiredEnvVars := []string{
		"DB_HOST", "DB_PORT", "DB_USER", "DB_PASSWORD", "DB_NAME",
	}

	for _, envVar := range requiredEnvVars {
		if os.Getenv(envVar) == "" && database.GetDriverName() == "postgres" {
			warnings = append(warnings, fmt.Sprintf("Environment variable %s is not set", envVar))
		}
	}

	// Check JWT secret
	if os.Getenv("JWT_SECRET") == "" {
		warnings = append(warnings, "JWT_SECRET environment variable is not set")
	}

	// Check CORS configuration
	if os.Getenv("CORS_ORIGINS") == "" {
		warnings = append(warnings, "CORS_ORIGINS not configured, using defaults")
	}

	// Check file permissions for SQLite
	if database.GetDriverName() == "sqlite3" {
		dbPath := os.Getenv("DB_PATH")
		if dbPath == "" {
			dbPath = "./data/govnogit.db"
		}
		
		if _, err := os.Stat(dbPath); err == nil {
			// File exists, check if writable
			file, err := os.OpenFile(dbPath, os.O_WRONLY, 0)
			if err != nil {
				warnings = append(warnings, fmt.Sprintf("Database file is not writable: %v", err))
			} else {
				file.Close()
			}
		}
	}

	if len(warnings) > 0 {
		return fmt.Errorf("configuration warnings: %v", warnings)
	}

	return nil
}

// GetSystemStatus returns current system status
func (s *InitializationService) GetSystemStatus() (map[string]interface{}, error) {
	status := make(map[string]interface{})

	// Database status
	db := database.GetDB()
	if db != nil && db.Ping() == nil {
		status["database"] = "connected"
	} else {
		status["database"] = "disconnected"
	}

	// User statistics
	userStats, err := s.userService.GetUserStatistics()
	if err != nil {
		status["users"] = map[string]interface{}{"error": err.Error()}
	} else {
		status["users"] = userStats
	}

	// Migration status
	currentVersion, err := database.GetCurrentMigrationVersion()
	if err != nil {
		status["migrations"] = map[string]interface{}{"error": err.Error()}
	} else {
		status["migrations"] = map[string]interface{}{
			"current_version": currentVersion,
			"latest_version":  database.GetLatestMigrationVersion(),
		}
	}

	// System uptime (approximate)
	status["uptime"] = time.Since(time.Now().Truncate(24 * time.Hour)).String()
	status["timestamp"] = time.Now()

	return status, nil
}

// IsSystemInitialized checks if the system has been properly initialized
func (s *InitializationService) IsSystemInitialized() (bool, error) {
	// Check if database is connected
	db := database.GetDB()
	if db == nil || db.Ping() != nil {
		return false, fmt.Errorf("database not connected")
	}

	// Check if migrations have been run
	currentVersion, err := database.GetCurrentMigrationVersion()
	if err != nil {
		return false, fmt.Errorf("failed to get migration version: %w", err)
	}

	if currentVersion == 0 {
		return false, fmt.Errorf("no migrations have been run")
	}

	// Check if root user exists
	rootUsers, err := s.userService.GetUsersByRole("root")
	if err != nil {
		return false, fmt.Errorf("failed to check for root users: %w", err)
	}

	if len(rootUsers) == 0 {
		return false, fmt.Errorf("no root user found")
	}

	return true, nil
}