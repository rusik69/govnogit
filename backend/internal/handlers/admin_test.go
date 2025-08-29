package handlers

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/rusik69/govnogit/backend/internal/database"
	"github.com/rusik69/govnogit/backend/internal/middleware"
	"github.com/rusik69/govnogit/backend/internal/models"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func setupAdminTestEnvironment(t *testing.T) (*gin.Engine, func()) {
	// Set Gin to test mode
	gin.SetMode(gin.TestMode)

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

	// Initialize services
	InitUserService()
	InitOrganizationService()
	InitAdminService()

	// Create router
	r := gin.New()
	r.Use(gin.Recovery())

	cleanup := func() {
		database.CloseDB()
	}

	return r, cleanup
}

func createTestRootUser(t *testing.T) *models.User {
	// Create root user using the service's CreateRootUser method
	_, err := userService.CreateRootUser()
	require.NoError(t, err)
	
	// Get the created root user
	user, err := userService.GetUserByUsername("root")
	require.NoError(t, err)
	
	// Update the user with test data
	user.Email = "root@test.com"
	user.FullName = "Root User"
	err = userService.UpdateUser(user, user.ID)
	require.NoError(t, err)
	
	return user
}

func createTestAdminUser(t *testing.T, createdBy int) *models.User {
	user := &models.User{
		Username: "admin",
		Email:    "admin@test.com",
		FullName: "Admin User",
		Role:     models.RoleAdmin,
		IsActive: true,
	}

	createdUser, err := userService.CreateUser(user, "password123", createdBy)
	require.NoError(t, err)
	return createdUser
}

func createTestRegularUser(t *testing.T, createdBy int) *models.User {
	user := &models.User{
		Username: "user",
		Email:    "user@test.com",
		FullName: "Regular User",
		Role:     models.RoleUser,
		IsActive: true,
	}

	createdUser, err := userService.CreateUser(user, "password123", createdBy)
	require.NoError(t, err)
	return createdUser
}

func TestGetSystemStatistics(t *testing.T) {
	_, cleanup := setupAdminTestEnvironment(t)
	defer cleanup()

	// Create test users
	rootUser := createTestRootUser(t)
	adminUser := createTestAdminUser(t, rootUser.ID)
	regularUser := createTestRegularUser(t, rootUser.ID)

	// Create test organization
	_, err := organizationService.CreateOrganization("testorg", "Test Organization", "Test description", rootUser.ID)
	require.NoError(t, err)

	tests := []struct {
		name           string
		userID         int
		expectedStatus int
		checkResponse  bool
	}{
		{
			name:           "Root user can access system statistics",
			userID:         rootUser.ID,
			expectedStatus: http.StatusOK,
			checkResponse:  true,
		},
		{
			name:           "Admin user cannot access system statistics (root only)",
			userID:         adminUser.ID,
			expectedStatus: http.StatusForbidden,
			checkResponse:  false,
		},
		{
			name:           "Regular user cannot access system statistics",
			userID:         regularUser.ID,
			expectedStatus: http.StatusForbidden,
			checkResponse:  false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			// Create a fresh router for each test
			testRouter := gin.New()
			testRouter.Use(gin.Recovery())
			
			// Setup route
			testRouter.GET("/admin/statistics", middleware.TestAuthMiddleware(tt.userID), GetSystemStatistics)

			// Make request
			req, _ := http.NewRequest("GET", "/admin/statistics", nil)
			w := httptest.NewRecorder()
			testRouter.ServeHTTP(w, req)

			// Check status
			assert.Equal(t, tt.expectedStatus, w.Code)

			if tt.checkResponse && w.Code == http.StatusOK {
				var response map[string]interface{}
				err := json.Unmarshal(w.Body.Bytes(), &response)
				require.NoError(t, err)

				// Check that statistics are returned
				assert.Contains(t, response, "statistics")
				stats := response["statistics"].(map[string]interface{})
				
				// Check that all required sections are present
				assert.Contains(t, stats, "users")
				assert.Contains(t, stats, "organizations")
				assert.Contains(t, stats, "repositories")
				assert.Contains(t, stats, "system")
				assert.Contains(t, stats, "activity")
			}
		})
	}
}

func TestGetUserActivityLogs(t *testing.T) {
	_, cleanup := setupAdminTestEnvironment(t)
	defer cleanup()

	// Create test users
	rootUser := createTestRootUser(t)
	adminUser := createTestAdminUser(t, rootUser.ID)
	regularUser := createTestRegularUser(t, rootUser.ID)

	// Insert test activity logs
	db := database.GetDB()
	_, err := db.Exec(`
		INSERT INTO user_activity_logs (user_id, action, resource, details, ip_address, created_at)
		VALUES (?, 'login', 'auth', 'User logged in', '127.0.0.1', ?)
	`, regularUser.ID, time.Now())
	require.NoError(t, err)

	tests := []struct {
		name           string
		userID         int
		expectedStatus int
		checkResponse  bool
	}{
		{
			name:           "Root user can access activity logs",
			userID:         rootUser.ID,
			expectedStatus: http.StatusOK,
			checkResponse:  true,
		},
		{
			name:           "Admin user can access activity logs",
			userID:         adminUser.ID,
			expectedStatus: http.StatusOK,
			checkResponse:  true,
		},
		{
			name:           "Regular user cannot access activity logs",
			userID:         regularUser.ID,
			expectedStatus: http.StatusForbidden,
			checkResponse:  false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			// Create a new router for each test to avoid route conflicts
			testRouter := gin.New()
			testRouter.GET("/admin/activity/users", middleware.TestAuthMiddleware(tt.userID), GetUserActivityLogs)

			// Make request
			req, _ := http.NewRequest("GET", "/admin/activity/users", nil)
			w := httptest.NewRecorder()
			testRouter.ServeHTTP(w, req)

			// Check status
			assert.Equal(t, tt.expectedStatus, w.Code)

			if tt.checkResponse && w.Code == http.StatusOK {
				var response map[string]interface{}
				err := json.Unmarshal(w.Body.Bytes(), &response)
				require.NoError(t, err)

				// Check that logs are returned
				assert.Contains(t, response, "logs")
				assert.Contains(t, response, "total")
				assert.Contains(t, response, "limit")
				assert.Contains(t, response, "offset")
			}
		})
	}
}

func TestGetAuditLogs(t *testing.T) {
	r, cleanup := setupAdminTestEnvironment(t)
	defer cleanup()

	// Create test users
	rootUser := createTestRootUser(t)
	adminUser := createTestAdminUser(t, rootUser.ID)
	regularUser := createTestRegularUser(t, rootUser.ID)

	// Insert test audit logs
	db := database.GetDB()
	_, err := db.Exec(`
		INSERT INTO audit_logs (user_id, action, resource, details, ip_address, success, created_at)
		VALUES (?, 'user_create', 'user', 'Created new user', '127.0.0.1', ?, ?)
	`, rootUser.ID, true, time.Now())
	require.NoError(t, err)

	tests := []struct {
		name           string
		userID         int
		expectedStatus int
		checkResponse  bool
	}{
		{
			name:           "Root user can access audit logs",
			userID:         rootUser.ID,
			expectedStatus: http.StatusOK,
			checkResponse:  true,
		},
		{
			name:           "Admin user cannot access audit logs (root only)",
			userID:         adminUser.ID,
			expectedStatus: http.StatusForbidden,
			checkResponse:  false,
		},
		{
			name:           "Regular user cannot access audit logs",
			userID:         regularUser.ID,
			expectedStatus: http.StatusForbidden,
			checkResponse:  false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			// Setup route
			r.GET("/admin/audit", middleware.TestAuthMiddleware(tt.userID), GetAuditLogs)

			// Make request
			req, _ := http.NewRequest("GET", "/admin/audit", nil)
			w := httptest.NewRecorder()
			r.ServeHTTP(w, req)

			// Check status
			assert.Equal(t, tt.expectedStatus, w.Code)

			if tt.checkResponse && w.Code == http.StatusOK {
				var response map[string]interface{}
				err := json.Unmarshal(w.Body.Bytes(), &response)
				require.NoError(t, err)

				// Check that logs are returned
				assert.Contains(t, response, "logs")
				assert.Contains(t, response, "total")
			}
		})
	}
}

func TestGetOrganizationOversight(t *testing.T) {
	r, cleanup := setupAdminTestEnvironment(t)
	defer cleanup()

	// Create test users
	rootUser := createTestRootUser(t)
	adminUser := createTestAdminUser(t, rootUser.ID)
	regularUser := createTestRegularUser(t, rootUser.ID)

	// Create test organization
	_, err := organizationService.CreateOrganization("testorg", "Test Organization", "Test description", rootUser.ID)
	require.NoError(t, err)

	tests := []struct {
		name           string
		userID         int
		expectedStatus int
		checkResponse  bool
	}{
		{
			name:           "Root user can access organization oversight",
			userID:         rootUser.ID,
			expectedStatus: http.StatusOK,
			checkResponse:  true,
		},
		{
			name:           "Admin user can access organization oversight",
			userID:         adminUser.ID,
			expectedStatus: http.StatusOK,
			checkResponse:  true,
		},
		{
			name:           "Regular user cannot access organization oversight",
			userID:         regularUser.ID,
			expectedStatus: http.StatusForbidden,
			checkResponse:  false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			// Setup route
			r.GET("/admin/organizations", middleware.TestAuthMiddleware(tt.userID), GetOrganizationOversight)

			// Make request
			req, _ := http.NewRequest("GET", "/admin/organizations", nil)
			w := httptest.NewRecorder()
			r.ServeHTTP(w, req)

			// Check status
			assert.Equal(t, tt.expectedStatus, w.Code)

			if tt.checkResponse && w.Code == http.StatusOK {
				var response map[string]interface{}
				err := json.Unmarshal(w.Body.Bytes(), &response)
				require.NoError(t, err)

				// Check that organizations are returned
				assert.Contains(t, response, "organizations")
				assert.Contains(t, response, "total")
				
				organizations := response["organizations"].([]interface{})
				assert.GreaterOrEqual(t, len(organizations), 1)
			}
		})
	}
}

func TestGetSystemHealthMetrics(t *testing.T) {
	r, cleanup := setupAdminTestEnvironment(t)
	defer cleanup()

	// Create test users
	rootUser := createTestRootUser(t)
	adminUser := createTestAdminUser(t, rootUser.ID)
	regularUser := createTestRegularUser(t, rootUser.ID)

	tests := []struct {
		name           string
		userID         int
		expectedStatus int
		checkResponse  bool
	}{
		{
			name:           "Root user can access health metrics",
			userID:         rootUser.ID,
			expectedStatus: http.StatusOK,
			checkResponse:  true,
		},
		{
			name:           "Admin user cannot access health metrics (root only)",
			userID:         adminUser.ID,
			expectedStatus: http.StatusForbidden,
			checkResponse:  false,
		},
		{
			name:           "Regular user cannot access health metrics",
			userID:         regularUser.ID,
			expectedStatus: http.StatusForbidden,
			checkResponse:  false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			// Setup route
			r.GET("/admin/health", middleware.TestAuthMiddleware(tt.userID), GetSystemHealthMetrics)

			// Make request
			req, _ := http.NewRequest("GET", "/admin/health", nil)
			w := httptest.NewRecorder()
			r.ServeHTTP(w, req)

			// Check status
			assert.Equal(t, tt.expectedStatus, w.Code)

			if tt.checkResponse && w.Code == http.StatusOK {
				var response map[string]interface{}
				err := json.Unmarshal(w.Body.Bytes(), &response)
				require.NoError(t, err)

				// Check that metrics are returned
				assert.Contains(t, response, "metrics")
				metrics := response["metrics"].(map[string]interface{})
				
				// Check that all required sections are present
				assert.Contains(t, metrics, "database")
				assert.Contains(t, metrics, "memory")
				assert.Contains(t, metrics, "storage")
				assert.Contains(t, metrics, "performance")
			}
		})
	}
}

func TestBulkUserActions(t *testing.T) {
	r, cleanup := setupAdminTestEnvironment(t)
	defer cleanup()

	// Create test users
	rootUser := createTestRootUser(t)
	adminUser := createTestAdminUser(t, rootUser.ID)
	regularUser := createTestRegularUser(t, rootUser.ID)
	
	// Create additional test users for bulk operations
	user1 := &models.User{
		Username: "user1",
		Email:    "user1@test.com",
		FullName: "User One",
		Role:     models.RoleUser,
	}
	createdUser1, err := userService.CreateUser(user1, "password123", rootUser.ID)
	require.NoError(t, err)

	user2 := &models.User{
		Username: "user2",
		Email:    "user2@test.com",
		FullName: "User Two",
		Role:     models.RoleUser,
	}
	createdUser2, err := userService.CreateUser(user2, "password123", rootUser.ID)
	require.NoError(t, err)

	tests := []struct {
		name           string
		userID         int
		requestBody    BulkUserActionRequest
		expectedStatus int
		checkResponse  bool
	}{
		{
			name:   "Root user can perform bulk user actions",
			userID: rootUser.ID,
			requestBody: BulkUserActionRequest{
				UserIDs: []int{createdUser1.ID, createdUser2.ID},
				Action:  "deactivate",
			},
			expectedStatus: http.StatusOK,
			checkResponse:  true,
		},
		{
			name:   "Admin user can perform bulk user actions",
			userID: adminUser.ID,
			requestBody: BulkUserActionRequest{
				UserIDs: []int{createdUser1.ID, createdUser2.ID},
				Action:  "activate",
			},
			expectedStatus: http.StatusOK,
			checkResponse:  true,
		},
		{
			name:   "Regular user cannot perform bulk user actions",
			userID: regularUser.ID,
			requestBody: BulkUserActionRequest{
				UserIDs: []int{createdUser1.ID},
				Action:  "deactivate",
			},
			expectedStatus: http.StatusForbidden,
			checkResponse:  false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			// Setup route
			r.POST("/admin/users/bulk", middleware.TestAuthMiddleware(tt.userID), BulkUserActions)

			// Prepare request body
			body, err := json.Marshal(tt.requestBody)
			require.NoError(t, err)

			// Make request
			req, _ := http.NewRequest("POST", "/admin/users/bulk", bytes.NewBuffer(body))
			req.Header.Set("Content-Type", "application/json")
			w := httptest.NewRecorder()
			r.ServeHTTP(w, req)

			// Check status
			assert.Equal(t, tt.expectedStatus, w.Code)

			if tt.checkResponse && w.Code == http.StatusOK {
				var response map[string]interface{}
				err := json.Unmarshal(w.Body.Bytes(), &response)
				require.NoError(t, err)

				// Check that results are returned
				assert.Contains(t, response, "results")
				assert.Contains(t, response, "message")
				
				results := response["results"].([]interface{})
				assert.Equal(t, len(tt.requestBody.UserIDs), len(results))
			}
		})
	}
}

func TestGetDashboardSummary(t *testing.T) {
	r, cleanup := setupAdminTestEnvironment(t)
	defer cleanup()

	// Create test users
	rootUser := createTestRootUser(t)
	adminUser := createTestAdminUser(t, rootUser.ID)
	regularUser := createTestRegularUser(t, rootUser.ID)

	// Create test organization
	_, err := organizationService.CreateOrganization("testorg", "Test Organization", "Test description", rootUser.ID)
	require.NoError(t, err)

	tests := []struct {
		name           string
		userID         int
		expectedStatus int
		checkResponse  bool
	}{
		{
			name:           "Root user can access dashboard summary",
			userID:         rootUser.ID,
			expectedStatus: http.StatusOK,
			checkResponse:  true,
		},
		{
			name:           "Admin user can access dashboard summary",
			userID:         adminUser.ID,
			expectedStatus: http.StatusOK,
			checkResponse:  true,
		},
		{
			name:           "Regular user cannot access dashboard summary",
			userID:         regularUser.ID,
			expectedStatus: http.StatusForbidden,
			checkResponse:  false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			// Setup route
			r.GET("/admin/dashboard", middleware.TestAuthMiddleware(tt.userID), GetDashboardSummary)

			// Make request
			req, _ := http.NewRequest("GET", "/admin/dashboard", nil)
			w := httptest.NewRecorder()
			r.ServeHTTP(w, req)

			// Check status
			assert.Equal(t, tt.expectedStatus, w.Code)

			if tt.checkResponse && w.Code == http.StatusOK {
				var response map[string]interface{}
				err := json.Unmarshal(w.Body.Bytes(), &response)
				require.NoError(t, err)

				// Check that summary is returned
				assert.Contains(t, response, "summary")
				summary := response["summary"].(map[string]interface{})
				
				// Check that all required sections are present
				assert.Contains(t, summary, "quick_stats")
				assert.Contains(t, summary, "recent_activity")
				assert.Contains(t, summary, "system_health")
			}
		})
	}
}

func TestAdminEndpointsPagination(t *testing.T) {
	r, cleanup := setupAdminTestEnvironment(t)
	defer cleanup()

	// Create test user
	rootUser := createTestRootUser(t)

	// Test pagination parameters
	tests := []struct {
		endpoint string
		params   string
	}{
		{"/admin/activity/users", "?limit=10&offset=0"},
		{"/admin/audit", "?limit=20&offset=10"},
		{"/admin/organizations", "?limit=5&offset=0"},
	}

	for _, tt := range tests {
		t.Run(fmt.Sprintf("Pagination for %s", tt.endpoint), func(t *testing.T) {
			// Setup route based on endpoint
			switch tt.endpoint {
			case "/admin/activity/users":
				r.GET(tt.endpoint, middleware.TestAuthMiddleware(rootUser.ID), GetUserActivityLogs)
			case "/admin/audit":
				r.GET(tt.endpoint, middleware.TestAuthMiddleware(rootUser.ID), GetAuditLogs)
			case "/admin/organizations":
				r.GET(tt.endpoint, middleware.TestAuthMiddleware(rootUser.ID), GetOrganizationOversight)
			}

			// Make request with pagination parameters
			req, _ := http.NewRequest("GET", tt.endpoint+tt.params, nil)
			w := httptest.NewRecorder()
			r.ServeHTTP(w, req)

			// Check status
			assert.Equal(t, http.StatusOK, w.Code)

			var response map[string]interface{}
			err := json.Unmarshal(w.Body.Bytes(), &response)
			require.NoError(t, err)

			// Check pagination fields are present
			assert.Contains(t, response, "limit")
			assert.Contains(t, response, "offset")
		})
	}
}