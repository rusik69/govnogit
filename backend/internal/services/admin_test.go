package services

import (
	"testing"

	"github.com/rusik69/govnogit/backend/internal/database"
	"github.com/rusik69/govnogit/backend/internal/models"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func setupAdminServiceTest(t *testing.T) (*AdminService, func()) {
	// Initialize test database
	config := database.DatabaseConfig{
		Driver:   "sqlite3",
		Host:     "",
		Port:     0,
		DBName:   ":memory:",
		User:     "",
		Password: "",
		SSLMode:  "",
	}

	err := database.InitDB(config)
	require.NoError(t, err)

	// Run migrations
	err = database.RunMigrations()
	require.NoError(t, err)

	// Create admin service
	adminService := NewAdminService()

	cleanup := func() {
		database.CloseDB()
	}

	return adminService, cleanup
}

func TestAdminService_GetSystemStatistics(t *testing.T) {
	adminService, cleanup := setupAdminServiceTest(t)
	defer cleanup()

	// Create a root user first
	userService := NewUserService()
	_, err := userService.CreateRootUser()
	require.NoError(t, err)

	// Get system statistics
	stats, err := adminService.GetSystemStatistics()
	require.NoError(t, err)
	assert.NotNil(t, stats)

	// Check that all required sections are present
	assert.NotNil(t, stats.Users)
	assert.NotNil(t, stats.Organizations)
	assert.NotNil(t, stats.Repositories)
	assert.NotNil(t, stats.System)
	assert.NotNil(t, stats.Activity)

	// Check user statistics
	assert.Contains(t, stats.Users, "total_users")
	assert.Contains(t, stats.Users, "active_users")
	assert.Contains(t, stats.Users, "users_by_role")

	// Verify we have at least one user (the root user)
	totalUsers := stats.Users["total_users"].(int)
	assert.GreaterOrEqual(t, totalUsers, 1)
}

func TestAdminService_GetDashboardSummary(t *testing.T) {
	adminService, cleanup := setupAdminServiceTest(t)
	defer cleanup()

	// Create a root user first
	userService := NewUserService()
	_, err := userService.CreateRootUser()
	require.NoError(t, err)

	// Get dashboard summary
	summary, err := adminService.GetDashboardSummary()
	require.NoError(t, err)
	assert.NotNil(t, summary)

	// Check that all required sections are present
	assert.Contains(t, summary, "quick_stats")
	assert.Contains(t, summary, "recent_activity")
	assert.Contains(t, summary, "system_health")

	// Check quick stats
	quickStats := summary["quick_stats"].(map[string]interface{})
	assert.Contains(t, quickStats, "total_users")
	assert.Contains(t, quickStats, "active_users_7d")
	assert.Contains(t, quickStats, "total_organizations")
	assert.Contains(t, quickStats, "total_repositories")

	// Verify we have at least one user
	totalUsers := quickStats["total_users"].(int)
	assert.GreaterOrEqual(t, totalUsers, 1)
}

func TestAdminService_GetSystemHealthMetrics(t *testing.T) {
	adminService, cleanup := setupAdminServiceTest(t)
	defer cleanup()

	// Get system health metrics
	metrics, err := adminService.GetSystemHealthMetrics()
	require.NoError(t, err)
	assert.NotNil(t, metrics)

	// Check that all required sections are present
	assert.NotNil(t, metrics.Database)
	assert.NotNil(t, metrics.Memory)
	assert.NotNil(t, metrics.Storage)
	assert.NotNil(t, metrics.Performance)

	// Check database metrics
	assert.Contains(t, metrics.Database, "status")
	assert.Equal(t, "healthy", metrics.Database["status"])

	// Check memory metrics
	assert.Contains(t, metrics.Memory, "allocated_mb")
	assert.Contains(t, metrics.Memory, "goroutines")

	// Check performance metrics
	assert.Contains(t, metrics.Performance, "cpu_cores")
	assert.Contains(t, metrics.Performance, "go_version")
}

func TestAdminService_BulkUserActions(t *testing.T) {
	adminService, cleanup := setupAdminServiceTest(t)
	defer cleanup()

	// Create users for testing
	userService := NewUserService()
	_, err := userService.CreateRootUser()
	require.NoError(t, err)

	rootUser, err := userService.GetUserByUsername("root")
	require.NoError(t, err)

	// Create test users
	user1, err := userService.CreateUser(&models.User{
		Username: "testuser1",
		Email:    "test1@example.com",
		Role:     models.RoleUser,
	}, "password123", rootUser.ID)
	require.NoError(t, err)

	user2, err := userService.CreateUser(&models.User{
		Username: "testuser2",
		Email:    "test2@example.com",
		Role:     models.RoleUser,
	}, "password123", rootUser.ID)
	require.NoError(t, err)

	// Test bulk deactivation
	userIDs := []int{user1.ID, user2.ID}
	results, err := adminService.BulkUserActions(userIDs, "deactivate", rootUser.ID)
	require.NoError(t, err)
	assert.Len(t, results, 2)

	// Check that both operations succeeded
	for _, result := range results {
		assert.True(t, result.Success)
		assert.Empty(t, result.Error)
	}

	// Verify users are deactivated
	updatedUser1, err := userService.GetUser(user1.ID)
	require.NoError(t, err)
	assert.False(t, updatedUser1.IsActive)

	updatedUser2, err := userService.GetUser(user2.ID)
	require.NoError(t, err)
	assert.False(t, updatedUser2.IsActive)
}