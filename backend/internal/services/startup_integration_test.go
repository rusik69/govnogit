package services

import (
	"testing"

	"github.com/rusik69/govnogit/backend/internal/database"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// TestStartupIntegration tests the complete startup flow as it would happen in main.go
func TestStartupIntegration(t *testing.T) {
	// Setup test database
	config := database.GetTestDatabaseConfig()
	err := database.InitDB(config)
	require.NoError(t, err)
	defer func() {
		if err := database.CloseDB(); err != nil {
			t.Logf("Error closing database: %v", err)
		}
	}()

	t.Run("CompleteStartupFlow", func(t *testing.T) {
		// Reset database to simulate fresh installation
		err := database.ResetDatabase()
		require.NoError(t, err)

		// Simulate the startup flow from main.go
		initService := NewInitializationService()
		
		// Step 1: Initialize system (this includes migrations and root user creation)
		initResult, err := initService.InitializeSystem()
		require.NoError(t, err)
		require.NotNil(t, initResult)

		// Verify initialization results
		assert.True(t, initResult.DatabaseInitialized, "Database should be initialized")
		assert.True(t, initResult.MigrationsRun, "Migrations should be run")
		assert.True(t, initResult.RootUserCreated, "Root user should be created")
		assert.NotEmpty(t, initResult.RootPassword, "Root password should be generated")
		assert.True(t, initResult.SystemReady, "System should be ready")
		assert.Empty(t, initResult.Errors, "Should have no errors")

		// Step 2: Verify system is properly initialized
		initialized, err := initService.IsSystemInitialized()
		assert.NoError(t, err)
		assert.True(t, initialized, "System should be initialized")

		// Step 3: Verify system status
		status, err := initService.GetSystemStatus()
		assert.NoError(t, err)
		assert.NotNil(t, status)
		assert.Equal(t, "connected", status["database"])

		// Step 4: Verify root user exists and is functional
		userService := NewUserService()
		rootUser, err := userService.GetUserByUsername("root")
		assert.NoError(t, err)
		assert.NotNil(t, rootUser)
		assert.Equal(t, "root", rootUser.Username)
		assert.Equal(t, "root@localhost", rootUser.Email)
		assert.True(t, rootUser.IsActive)

		// Step 5: Test idempotency - running initialization again should not create duplicate root user
		initResult2, err := initService.InitializeSystem()
		require.NoError(t, err)
		assert.False(t, initResult2.RootUserCreated, "Root user should not be created again")
		assert.Empty(t, initResult2.RootPassword, "No new password should be generated")
		assert.Contains(t, initResult2.Warnings, "Root user already exists")

		// Verify still only one root user
		rootUsers, err := userService.GetUsersByRole("root")
		assert.NoError(t, err)
		assert.Len(t, rootUsers, 1, "Should have exactly one root user")
	})

	t.Run("StartupWithExistingData", func(t *testing.T) {
		// This test assumes the previous test has already initialized the system
		initService := NewInitializationService()
		
		// Initialize system again - should handle existing data gracefully
		initResult, err := initService.InitializeSystem()
		require.NoError(t, err)
		
		// Should not create new root user
		assert.False(t, initResult.RootUserCreated)
		assert.Empty(t, initResult.RootPassword)
		assert.True(t, initResult.SystemReady)
		assert.Empty(t, initResult.Errors)
	})
}

// TestStartupErrorScenarios tests various error conditions during startup
func TestStartupErrorScenarios(t *testing.T) {
	t.Run("DatabaseConnectionFailure", func(t *testing.T) {
		// Close database to simulate connection failure
		err := database.CloseDB()
		require.NoError(t, err)

		initService := NewInitializationService()
		result, err := initService.InitializeSystem()

		assert.Error(t, err)
		assert.NotNil(t, result)
		assert.NotEmpty(t, result.Errors)
		assert.False(t, result.SystemReady)
		assert.Contains(t, err.Error(), "database connection validation failed")
	})
}

// TestStartupPerformance tests the performance of the startup process
func TestStartupPerformance(t *testing.T) {
	// Setup test database
	config := database.GetTestDatabaseConfig()
	err := database.InitDB(config)
	require.NoError(t, err)
	defer func() {
		if err := database.CloseDB(); err != nil {
			t.Logf("Error closing database: %v", err)
		}
	}()

	t.Run("StartupTime", func(t *testing.T) {
		// Reset database for clean test
		err := database.ResetDatabase()
		require.NoError(t, err)

		initService := NewInitializationService()
		
		// Measure startup time
		start := testing.Short()
		if !start {
			t.Skip("Skipping performance test in short mode")
		}

		_, err = initService.InitializeSystem()
		assert.NoError(t, err)

		// Startup should be reasonably fast (this is more of a smoke test)
		// In a real scenario, you might want to measure actual time
	})
}