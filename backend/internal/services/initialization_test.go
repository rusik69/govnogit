package services

import (
	"os"
	"testing"

	"github.com/rusik69/govnogit/backend/internal/database"
	"github.com/rusik69/govnogit/backend/internal/models"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestInitializationService(t *testing.T) {
	// Setup test database
	config := database.GetTestDatabaseConfig()
	err := database.InitDB(config)
	require.NoError(t, err)
	defer func() {
		if err := database.CloseDB(); err != nil {
			t.Logf("Error closing database: %v", err)
		}
	}()

	// Reset database for clean test
	err = database.ResetDatabase()
	require.NoError(t, err)

	t.Run("NewInitializationService", func(t *testing.T) {
		service := NewInitializationService()
		assert.NotNil(t, service)
		assert.NotNil(t, service.userService)
	})

	t.Run("InitializeSystem_FirstTime", func(t *testing.T) {
		// Reset database for clean test
		err := database.ResetDatabase()
		require.NoError(t, err)

		service := NewInitializationService()
		result, err := service.InitializeSystem()

		assert.NoError(t, err)
		assert.NotNil(t, result)
		assert.True(t, result.DatabaseInitialized)
		assert.True(t, result.MigrationsRun)
		assert.True(t, result.RootUserCreated)
		assert.NotEmpty(t, result.RootPassword)
		assert.True(t, result.SystemReady)
		assert.Empty(t, result.Errors)

		// Verify root user was created
		userService := NewUserService()
		rootUsers, err := userService.GetUsersByRole(models.RoleRoot)
		assert.NoError(t, err)
		assert.Len(t, rootUsers, 1)
		assert.Equal(t, "root", rootUsers[0].Username)
		assert.Equal(t, "root@localhost", rootUsers[0].Email)
		assert.Equal(t, models.RoleRoot, rootUsers[0].Role)
		assert.True(t, rootUsers[0].IsActive)
	})

	t.Run("InitializeSystem_RootUserExists", func(t *testing.T) {
		// Initialize system first time
		service := NewInitializationService()
		_, err := service.InitializeSystem()
		require.NoError(t, err)

		// Initialize again - should not create another root user
		result, err := service.InitializeSystem()
		assert.NoError(t, err)
		assert.NotNil(t, result)
		assert.True(t, result.DatabaseInitialized)
		assert.True(t, result.MigrationsRun)
		assert.False(t, result.RootUserCreated)
		assert.Empty(t, result.RootPassword)
		assert.True(t, result.SystemReady)
		assert.Empty(t, result.Errors)
		assert.Contains(t, result.Warnings, "Root user already exists")

		// Verify only one root user exists
		userService := NewUserService()
		rootUsers, err := userService.GetUsersByRole(models.RoleRoot)
		assert.NoError(t, err)
		assert.Len(t, rootUsers, 1)
	})

	t.Run("ValidateDatabaseConnection", func(t *testing.T) {
		service := NewInitializationService()
		err := service.validateDatabaseConnection()
		assert.NoError(t, err)
	})

	t.Run("ValidateDatabaseConnection_NilDB", func(t *testing.T) {
		// Temporarily set DB to nil
		originalDB := database.DB
		database.DB = nil
		defer func() {
			database.DB = originalDB
		}()

		service := NewInitializationService()
		err := service.validateDatabaseConnection()
		assert.Error(t, err)
		assert.Contains(t, err.Error(), "database connection is nil")
	})

	t.Run("InitializeRootUser", func(t *testing.T) {
		// Reset database for clean test
		err := database.ResetDatabase()
		require.NoError(t, err)

		service := NewInitializationService()
		password, created, err := service.initializeRootUser()

		assert.NoError(t, err)
		assert.True(t, created)
		assert.NotEmpty(t, password)
		assert.GreaterOrEqual(t, len(password), 16) // Should be at least 16 characters

		// Verify root user was created
		userService := NewUserService()
		rootUsers, err := userService.GetUsersByRole(models.RoleRoot)
		assert.NoError(t, err)
		assert.Len(t, rootUsers, 1)
	})

	t.Run("InitializeRootUser_AlreadyExists", func(t *testing.T) {
		// Create root user first
		service := NewInitializationService()
		_, _, err := service.initializeRootUser()
		require.NoError(t, err)

		// Try to create again
		password, created, err := service.initializeRootUser()
		assert.NoError(t, err)
		assert.False(t, created)
		assert.Empty(t, password)
	})

	t.Run("PerformHealthChecks", func(t *testing.T) {
		// Initialize system first
		service := NewInitializationService()
		_, err := service.InitializeSystem()
		require.NoError(t, err)

		// Perform health checks - may have warnings but should not error fatally
		err = service.performHealthChecks()
		// Health checks may return warnings (like "No admin users found") which is expected
		if err != nil {
			assert.Contains(t, err.Error(), "health check warnings")
		}
	})

	t.Run("CheckRequiredTables", func(t *testing.T) {
		service := NewInitializationService()
		err := service.checkRequiredTables()
		assert.NoError(t, err)
	})

	t.Run("ValidateSystemConfiguration", func(t *testing.T) {
		service := NewInitializationService()
		err := service.validateSystemConfiguration()
		// May have warnings but should not error
		if err != nil {
			assert.Contains(t, err.Error(), "configuration warnings")
		}
	})

	t.Run("GetSystemStatus", func(t *testing.T) {
		// Initialize system first
		service := NewInitializationService()
		_, err := service.InitializeSystem()
		require.NoError(t, err)

		status, err := service.GetSystemStatus()
		assert.NoError(t, err)
		assert.NotNil(t, status)
		assert.Contains(t, status, "database")
		assert.Contains(t, status, "users")
		assert.Contains(t, status, "migrations")
		assert.Contains(t, status, "uptime")
		assert.Contains(t, status, "timestamp")

		// Check database status
		assert.Equal(t, "connected", status["database"])

		// Check migration status
		migrations, ok := status["migrations"].(map[string]interface{})
		assert.True(t, ok)
		assert.Contains(t, migrations, "current_version")
		assert.Contains(t, migrations, "latest_version")
	})

	t.Run("IsSystemInitialized", func(t *testing.T) {
		// Initialize system first
		service := NewInitializationService()
		_, err := service.InitializeSystem()
		require.NoError(t, err)

		initialized, err := service.IsSystemInitialized()
		assert.NoError(t, err)
		assert.True(t, initialized)
	})

	t.Run("IsSystemInitialized_NotInitialized", func(t *testing.T) {
		// Reset database to uninitialized state
		err := database.ResetDatabase()
		require.NoError(t, err)

		// Drop all tables to simulate uninitialized state
		db := database.GetDB()
		tables := []string{
			"audit_logs", "user_activity_logs", "repository_collaborators",
			"organization_invitations", "organization_members", 
			"repositories", "organizations", "users", "schema_migrations",
		}
		for _, table := range tables {
			_, _ = db.Exec("DROP TABLE IF EXISTS " + table)
		}

		service := NewInitializationService()
		initialized, err := service.IsSystemInitialized()
		assert.Error(t, err)
		assert.False(t, initialized)
	})
}

func TestInitializationService_Integration(t *testing.T) {
	// Setup test database
	config := database.GetTestDatabaseConfig()
	err := database.InitDB(config)
	require.NoError(t, err)
	defer func() {
		if err := database.CloseDB(); err != nil {
			t.Logf("Error closing database: %v", err)
		}
	}()

	t.Run("FullSystemInitialization", func(t *testing.T) {
		// Reset database for clean test
		err := database.ResetDatabase()
		require.NoError(t, err)

		service := NewInitializationService()
		
		// Test system initialization
		result, err := service.InitializeSystem()
		require.NoError(t, err)
		require.NotNil(t, result)

		// Verify all initialization steps completed
		assert.True(t, result.DatabaseInitialized)
		assert.True(t, result.MigrationsRun)
		assert.True(t, result.RootUserCreated)
		assert.NotEmpty(t, result.RootPassword)
		assert.True(t, result.SystemReady)
		assert.Empty(t, result.Errors)

		// Verify system is properly initialized
		initialized, err := service.IsSystemInitialized()
		assert.NoError(t, err)
		assert.True(t, initialized)

		// Verify system status
		status, err := service.GetSystemStatus()
		assert.NoError(t, err)
		assert.NotNil(t, status)
		assert.Equal(t, "connected", status["database"])

		// Verify root user can be retrieved
		userService := NewUserService()
		rootUser, err := userService.GetUserByUsername("root")
		assert.NoError(t, err)
		assert.NotNil(t, rootUser)
		assert.Equal(t, models.RoleRoot, rootUser.Role)
		assert.True(t, rootUser.IsActive)

		// Verify password works - need to get user with password hash
		rootUserWithPassword, err := userService.GetUserByEmail("root@localhost")
		assert.NoError(t, err)
		assert.NotNil(t, rootUserWithPassword)
		
		err = userService.VerifyPassword(rootUserWithPassword, result.RootPassword)
		assert.NoError(t, err)
	})

	t.Run("MultipleInitializationCalls", func(t *testing.T) {
		// Reset database for clean test
		err := database.ResetDatabase()
		require.NoError(t, err)

		service := NewInitializationService()

		// First initialization
		result1, err := service.InitializeSystem()
		require.NoError(t, err)
		assert.True(t, result1.RootUserCreated)
		assert.NotEmpty(t, result1.RootPassword)

		// Second initialization - should be idempotent
		result2, err := service.InitializeSystem()
		require.NoError(t, err)
		assert.False(t, result2.RootUserCreated)
		assert.Empty(t, result2.RootPassword)
		assert.Contains(t, result2.Warnings, "Root user already exists")

		// Verify only one root user exists
		userService := NewUserService()
		rootUsers, err := userService.GetUsersByRole(models.RoleRoot)
		assert.NoError(t, err)
		assert.Len(t, rootUsers, 1)
	})
}

func TestInitializationService_ErrorHandling(t *testing.T) {
	t.Run("InitializeSystem_DatabaseError", func(t *testing.T) {
		// Close database to simulate error
		err := database.CloseDB()
		require.NoError(t, err)

		service := NewInitializationService()
		result, err := service.InitializeSystem()

		assert.Error(t, err)
		assert.NotNil(t, result)
		assert.NotEmpty(t, result.Errors)
		assert.False(t, result.SystemReady)
	})
}

func TestInitializationService_EnvironmentVariables(t *testing.T) {
	// Setup test database
	config := database.GetTestDatabaseConfig()
	err := database.InitDB(config)
	require.NoError(t, err)
	defer func() {
		if err := database.CloseDB(); err != nil {
			t.Logf("Error closing database: %v", err)
		}
	}()

	t.Run("ValidateSystemConfiguration_WithEnvVars", func(t *testing.T) {
		// Set some environment variables
		os.Setenv("JWT_SECRET", "test-secret")
		os.Setenv("CORS_ORIGINS", "http://localhost:3000")
		defer func() {
			os.Unsetenv("JWT_SECRET")
			os.Unsetenv("CORS_ORIGINS")
		}()

		service := NewInitializationService()
		err := service.validateSystemConfiguration()
		
		// Should have fewer warnings with env vars set
		if err != nil {
			assert.Contains(t, err.Error(), "configuration warnings")
		}
	})

	t.Run("ValidateSystemConfiguration_MissingEnvVars", func(t *testing.T) {
		// Ensure env vars are not set
		os.Unsetenv("JWT_SECRET")
		os.Unsetenv("CORS_ORIGINS")

		service := NewInitializationService()
		err := service.validateSystemConfiguration()
		
		// Should have warnings about missing env vars
		assert.Error(t, err)
		assert.Contains(t, err.Error(), "configuration warnings")
	})
}

// Benchmark tests
func BenchmarkInitializationService_InitializeSystem(b *testing.B) {
	// Setup test database
	config := database.GetTestDatabaseConfig()
	err := database.InitDB(config)
	require.NoError(b, err)
	defer func() {
		if err := database.CloseDB(); err != nil {
			b.Logf("Error closing database: %v", err)
		}
	}()

	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		// Reset database for each iteration
		err := database.ResetDatabase()
		require.NoError(b, err)

		service := NewInitializationService()
		_, err = service.InitializeSystem()
		require.NoError(b, err)
	}
}

func BenchmarkInitializationService_GetSystemStatus(b *testing.B) {
	// Setup test database
	config := database.GetTestDatabaseConfig()
	err := database.InitDB(config)
	require.NoError(b, err)
	defer func() {
		if err := database.CloseDB(); err != nil {
			b.Logf("Error closing database: %v", err)
		}
	}()

	// Initialize system once
	err = database.ResetDatabase()
	require.NoError(b, err)
	
	service := NewInitializationService()
	_, err = service.InitializeSystem()
	require.NoError(b, err)

	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		_, err := service.GetSystemStatus()
		require.NoError(b, err)
	}
}