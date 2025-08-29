package middleware

import (
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
	"time"

	"github.com/rusik69/govnogit/backend/internal/database"
	"github.com/rusik69/govnogit/backend/internal/models"
	"github.com/rusik69/govnogit/backend/pkg/auth"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
)

func TestMain(m *testing.M) {
	// Set up test database
	testDBPath := ":memory:"
	if err := database.InitDB(database.DatabaseConfig{Driver: "sqlite3", DBName: testDBPath}); err != nil {
		panic("Failed to initialize test database: " + err.Error())
	}
	defer func() { _ = database.CloseDB() }() // Ignore error in test cleanup

	// Run migrations
	if err := database.RunMigrations(); err != nil {
		panic("Failed to run migrations: " + err.Error())
	}

	// Set test JWT secret
	_ = os.Setenv("JWT_SECRET", "test-secret-key") // Ignore error in test setup

	// Run tests
	code := m.Run()
	os.Exit(code)
}

func setupTestRouter() *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	return r
}

func createTestToken(userID int, username string) (string, error) {
	user := models.User{
		ID:       userID,
		Username: username,
		Email:    "test@example.com",
		Role:     models.RoleUser,
	}
	return auth.GenerateJWTToken(user)
}

func createTestTokenWithRole(userID int, username string, role models.UserRole) (string, error) {
	user := models.User{
		ID:       userID,
		Username: username,
		Email:    "test@example.com",
		Role:     role,
	}
	return auth.GenerateJWTToken(user)
}

func createExpiredToken(userID int, username string) (string, error) {
	claims := auth.Claims{
		UserID:   userID,
		Username: username,
		Role:     models.RoleUser,
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(-1 * time.Hour)), // Expired
			IssuedAt:  jwt.NewNumericDate(time.Now().Add(-2 * time.Hour)),
			NotBefore: jwt.NewNumericDate(time.Now().Add(-2 * time.Hour)),
		},
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString([]byte("test-secret-key"))
}

func TestAuthMiddlewareFunction(t *testing.T) {
	router := setupTestRouter()

	// Protected route
	router.GET("/protected", AuthMiddleware(), func(c *gin.Context) {
		userID, _ := GetUserID(c)
		username, _ := GetUsername(c)
		c.JSON(http.StatusOK, gin.H{
			"user_id":  userID,
			"username": username,
			"message":  "Access granted",
		})
	})

	// Create a valid token
	validToken, err := createTestToken(1, "testuser")
	if err != nil {
		t.Fatalf("Failed to create test token: %v", err)
	}

	// Create an expired token
	expiredToken, err := createExpiredToken(1, "testuser")
	if err != nil {
		t.Fatalf("Failed to create expired token: %v", err)
	}

	tests := []struct {
		name           string
		authHeader     string
		expectedStatus int
		expectedError  string
	}{
		{
			name:           "valid token",
			authHeader:     "Bearer " + validToken,
			expectedStatus: http.StatusOK,
		},
		{
			name:           "missing authorization header",
			authHeader:     "",
			expectedStatus: http.StatusUnauthorized,
			expectedError:  "missing_authorization",
		},
		{
			name:           "invalid authorization format",
			authHeader:     "InvalidFormat " + validToken,
			expectedStatus: http.StatusUnauthorized,
			expectedError:  "invalid_authorization_format",
		},
		{
			name:           "missing bearer prefix",
			authHeader:     validToken,
			expectedStatus: http.StatusUnauthorized,
			expectedError:  "invalid_authorization_format",
		},
		{
			name:           "empty token",
			authHeader:     "Bearer ",
			expectedStatus: http.StatusUnauthorized,
			expectedError:  "missing_token",
		},
		{
			name:           "invalid token",
			authHeader:     "Bearer invalid.token.here",
			expectedStatus: http.StatusUnauthorized,
			expectedError:  "invalid_token",
		},
		{
			name:           "expired token",
			authHeader:     "Bearer " + expiredToken,
			expectedStatus: http.StatusUnauthorized,
			expectedError:  "invalid_token",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req, _ := http.NewRequest("GET", "/protected", nil)
			if tt.authHeader != "" {
				req.Header.Set("Authorization", tt.authHeader)
			}

			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)

			if w.Code != tt.expectedStatus {
				t.Errorf("Expected status %d, got %d", tt.expectedStatus, w.Code)
			}

			if tt.expectedStatus == http.StatusOK {
				var response map[string]interface{}
				err := json.Unmarshal(w.Body.Bytes(), &response)
				if err != nil {
					t.Errorf("Failed to unmarshal response: %v", err)
				}

				if response["user_id"] != float64(1) { // JSON unmarshals numbers as float64
					t.Errorf("Expected user_id 1, got %v", response["user_id"])
				}

				if response["username"] != "testuser" {
					t.Errorf("Expected username 'testuser', got %v", response["username"])
				}
			}

			if tt.expectedError != "" {
				var errorResponse map[string]interface{}
				err := json.Unmarshal(w.Body.Bytes(), &errorResponse)
				if err != nil {
					t.Errorf("Failed to unmarshal error response: %v", err)
				}

				if errorResponse["error"] != tt.expectedError {
					t.Errorf("Expected error %s, got %s", tt.expectedError, errorResponse["error"])
				}
			}
		})
	}
}

func TestOptionalAuthMiddleware(t *testing.T) {
	router := setupTestRouter()

	// Route with optional auth
	router.GET("/optional", OptionalAuthMiddleware(), func(c *gin.Context) {
		userID, exists := GetUserID(c)
		if exists {
			username, _ := GetUsername(c)
			c.JSON(http.StatusOK, gin.H{
				"authenticated": true,
				"user_id":       userID,
				"username":      username,
			})
		} else {
			c.JSON(http.StatusOK, gin.H{
				"authenticated": false,
				"message":       "Anonymous access",
			})
		}
	})

	// Create a valid token
	validToken, err := createTestToken(1, "testuser")
	if err != nil {
		t.Fatalf("Failed to create test token: %v", err)
	}

	tests := []struct {
		name           string
		authHeader     string
		expectedStatus int
		expectedAuth   bool
	}{
		{
			name:           "valid token",
			authHeader:     "Bearer " + validToken,
			expectedStatus: http.StatusOK,
			expectedAuth:   true,
		},
		{
			name:           "no authorization header",
			authHeader:     "",
			expectedStatus: http.StatusOK,
			expectedAuth:   false,
		},
		{
			name:           "invalid token format",
			authHeader:     "InvalidFormat token",
			expectedStatus: http.StatusOK,
			expectedAuth:   false,
		},
		{
			name:           "invalid token",
			authHeader:     "Bearer invalid.token",
			expectedStatus: http.StatusOK,
			expectedAuth:   false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req, _ := http.NewRequest("GET", "/optional", nil)
			if tt.authHeader != "" {
				req.Header.Set("Authorization", tt.authHeader)
			}

			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)

			if w.Code != tt.expectedStatus {
				t.Errorf("Expected status %d, got %d", tt.expectedStatus, w.Code)
			}

			var response map[string]interface{}
			err := json.Unmarshal(w.Body.Bytes(), &response)
			if err != nil {
				t.Errorf("Failed to unmarshal response: %v", err)
			}

			if response["authenticated"] != tt.expectedAuth {
				t.Errorf("Expected authenticated %v, got %v", tt.expectedAuth, response["authenticated"])
			}

			if tt.expectedAuth {
				if response["user_id"] != float64(1) {
					t.Errorf("Expected user_id 1, got %v", response["user_id"])
				}
				if response["username"] != "testuser" {
					t.Errorf("Expected username 'testuser', got %v", response["username"])
				}
			}
		})
	}
}

func TestGetUserID(t *testing.T) {
	gin.SetMode(gin.TestMode)
	c, _ := gin.CreateTestContext(httptest.NewRecorder())

	// Test when user_id is not set
	userID, exists := GetUserID(c)
	if exists {
		t.Error("Expected user_id to not exist")
	}
	if userID != 0 {
		t.Errorf("Expected user_id 0, got %d", userID)
	}

	// Test when user_id is set
	c.Set("user_id", 123)
	userID, exists = GetUserID(c)
	if !exists {
		t.Error("Expected user_id to exist")
	}
	if userID != 123 {
		t.Errorf("Expected user_id 123, got %d", userID)
	}

	// Test when user_id is wrong type
	c.Set("user_id", "not_an_int")
	_, exists = GetUserID(c)
	if exists {
		t.Error("Expected user_id to not exist when wrong type")
	}
}

func TestGetUsername(t *testing.T) {
	gin.SetMode(gin.TestMode)
	c, _ := gin.CreateTestContext(httptest.NewRecorder())

	// Test when username is not set
	username, exists := GetUsername(c)
	if exists {
		t.Error("Expected username to not exist")
	}
	if username != "" {
		t.Errorf("Expected empty username, got %s", username)
	}

	// Test when username is set
	c.Set("username", "testuser")
	username, exists = GetUsername(c)
	if !exists {
		t.Error("Expected username to exist")
	}
	if username != "testuser" {
		t.Errorf("Expected username 'testuser', got %s", username)
	}

	// Test when username is wrong type
	c.Set("username", 123)
	_, exists = GetUsername(c)
	if exists {
		t.Error("Expected username to not exist when wrong type")
	}
}

func TestRequireAuth(t *testing.T) {
	gin.SetMode(gin.TestMode)
	c, _ := gin.CreateTestContext(httptest.NewRecorder())

	// Test when user is not authenticated
	userID, err := RequireAuth(c)
	if err == nil {
		t.Error("Expected error when user is not authenticated")
	}
	if userID != 0 {
		t.Errorf("Expected user_id 0, got %d", userID)
	}

	// Test when user is authenticated
	c.Set("user_id", 123)
	userID, err = RequireAuth(c)
	if err != nil {
		t.Errorf("Expected no error when user is authenticated, got %v", err)
	}
	if userID != 123 {
		t.Errorf("Expected user_id 123, got %d", userID)
	}
}

func TestGitAuthMiddleware(t *testing.T) {
	router := setupTestRouter()

	// Route with Git auth middleware
	router.GET("/git", GitAuthMiddleware(), func(c *gin.Context) {
		userID, exists := GetUserID(c)
		if exists {
			username, _ := GetUsername(c)
			c.JSON(http.StatusOK, gin.H{
				"authenticated": true,
				"user_id":       userID,
				"username":      username,
			})
		} else {
			c.JSON(http.StatusOK, gin.H{
				"authenticated": false,
				"message":       "Anonymous access",
			})
		}
	})

	// Create test user for Basic Auth
	testUser := createTestUserForAuth(t)

	// Create a valid JWT token
	validToken, err := createTestToken(testUser.ID, testUser.Username)
	if err != nil {
		t.Fatalf("Failed to create test token: %v", err)
	}

	tests := []struct {
		name             string
		authHeader       string
		expectedStatus   int
		expectedAuth     bool
		expectedUserID   int
		expectedUsername string
	}{
		{
			name:             "valid JWT token",
			authHeader:       "Bearer " + validToken,
			expectedStatus:   http.StatusOK,
			expectedAuth:     true,
			expectedUserID:   testUser.ID,
			expectedUsername: testUser.Username,
		},
		{
			name:             "valid Basic Auth",
			authHeader:       "Basic " + encodeBasicAuth(testUser.Username, "testpassword"),
			expectedStatus:   http.StatusOK,
			expectedAuth:     true,
			expectedUserID:   testUser.ID,
			expectedUsername: testUser.Username,
		},
		{
			name:           "invalid Basic Auth credentials",
			authHeader:     "Basic " + encodeBasicAuth(testUser.Username, "wrongpassword"),
			expectedStatus: http.StatusOK,
			expectedAuth:   false,
		},
		{
			name:           "malformed Basic Auth",
			authHeader:     "Basic invalid-base64!",
			expectedStatus: http.StatusOK,
			expectedAuth:   false,
		},
		{
			name:           "Basic Auth without colon",
			authHeader:     "Basic " + encodeBasicAuth("usernameonly", ""),
			expectedStatus: http.StatusOK,
			expectedAuth:   false,
		},
		{
			name:           "no authorization header",
			authHeader:     "",
			expectedStatus: http.StatusOK,
			expectedAuth:   false,
		},
		{
			name:           "invalid JWT token",
			authHeader:     "Bearer invalid.token",
			expectedStatus: http.StatusOK,
			expectedAuth:   false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req, _ := http.NewRequest("GET", "/git", nil)
			if tt.authHeader != "" {
				req.Header.Set("Authorization", tt.authHeader)
			}

			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)

			if w.Code != tt.expectedStatus {
				t.Errorf("Expected status %d, got %d", tt.expectedStatus, w.Code)
			}

			var response map[string]interface{}
			err := json.Unmarshal(w.Body.Bytes(), &response)
			if err != nil {
				t.Errorf("Failed to unmarshal response: %v", err)
			}

			if response["authenticated"] != tt.expectedAuth {
				t.Errorf("Expected authenticated %v, got %v", tt.expectedAuth, response["authenticated"])
			}

			if tt.expectedAuth {
				if response["user_id"] != float64(tt.expectedUserID) {
					t.Errorf("Expected user_id %d, got %v", tt.expectedUserID, response["user_id"])
				}
				if response["username"] != tt.expectedUsername {
					t.Errorf("Expected username '%s', got %v", tt.expectedUsername, response["username"])
				}
			}
		})
	}
}

// Helper functions for tests

// createTestUserForAuth creates a test user with proper password hash for authentication testing
func createTestUserForAuth(t *testing.T) *models.User {
	// Create password hash
	password := "testpassword"
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		t.Fatalf("Failed to hash password: %v", err)
	}

	// Create unique username and email for this test
	timestamp := time.Now().UnixNano()
	username := fmt.Sprintf("testuser%d", timestamp)
	email := fmt.Sprintf("test%d@example.com", timestamp)

	user := &models.User{
		Username: username,
		Email:    email,
		Password: string(hashedPassword),
	}

	// Insert user into database
	query := `INSERT INTO users (username, email, password_hash, created_at) VALUES (?, ?, ?, ?)`
	result, err := database.GetDB().Exec(query, user.Username, user.Email, user.Password, time.Now())
	if err != nil {
		t.Fatalf("Failed to create test user: %v", err)
	}

	id, err := result.LastInsertId()
	if err != nil {
		t.Fatalf("Failed to get user ID: %v", err)
	}
	user.ID = int(id)

	return user
}

// encodeBasicAuth creates a Basic Auth header value
func encodeBasicAuth(username, password string) string {
	credentials := username + ":" + password
	return base64.StdEncoding.EncodeToString([]byte(credentials))
}

// Test for authenticateUser function
func TestAuthenticateUser(t *testing.T) {
	// Create test user
	testUser := createTestUserForAuth(t)

	tests := []struct {
		name         string
		username     string
		password     string
		expectUserID int
		expectError  bool
	}{
		{
			name:         "valid credentials",
			username:     testUser.Username,
			password:     "testpassword",
			expectUserID: testUser.ID,
			expectError:  false,
		},
		{
			name:         "invalid password",
			username:     testUser.Username,
			password:     "wrongpassword",
			expectUserID: 0,
			expectError:  true,
		},
		{
			name:         "invalid username",
			username:     "nonexistentuser",
			password:     "testpassword",
			expectUserID: 0,
			expectError:  true,
		},
		{
			name:         "empty username",
			username:     "",
			password:     "testpassword",
			expectUserID: 0,
			expectError:  true,
		},
		{
			name:         "empty password",
			username:     testUser.Username,
			password:     "",
			expectUserID: 0,
			expectError:  true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			userID, err := authenticateUser(tt.username, tt.password)

			if tt.expectError {
				if err == nil {
					t.Errorf("Expected error for %s, but got none", tt.name)
				}
				if userID != 0 {
					t.Errorf("Expected userID 0 for %s, got %d", tt.name, userID)
				}
			} else {
				if err != nil {
					t.Errorf("Unexpected error for %s: %v", tt.name, err)
				}
				if userID != tt.expectUserID {
					t.Errorf("Expected userID %d for %s, got %d", tt.expectUserID, tt.name, userID)
				}
			}
		})
	}
}

// Test for constantTimeStringCompare function
func TestConstantTimeStringCompare(t *testing.T) {
	tests := []struct {
		name     string
		a        string
		b        string
		expected bool
	}{
		{
			name:     "identical strings",
			a:        "hello",
			b:        "hello",
			expected: true,
		},
		{
			name:     "different strings same length",
			a:        "hello",
			b:        "world",
			expected: false,
		},
		{
			name:     "different strings different length",
			a:        "hello",
			b:        "hi",
			expected: false,
		},
		{
			name:     "empty strings",
			a:        "",
			b:        "",
			expected: true,
		},
		{
			name:     "one empty string",
			a:        "hello",
			b:        "",
			expected: false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result := constantTimeStringCompare(tt.a, tt.b)
			if result != tt.expected {
				t.Errorf("Expected %v for comparing '%s' and '%s', got %v", tt.expected, tt.a, tt.b, result)
			}
		})
	}
}

// Test enhanced authentication middleware with roles
func TestEnhancedAuthMiddleware(t *testing.T) {
	router := setupTestRouter()

	// Create test users with different roles
	userUser := createTestUserWithRole(t, models.RoleUser)
	adminUser := createTestUserWithRole(t, models.RoleAdmin)
	rootUser := createTestUserWithRole(t, models.RoleRoot)

	// Protected route that uses enhanced auth
	router.GET("/enhanced", AuthMiddleware(), func(c *gin.Context) {
		user, exists := GetUser(c)
		if !exists {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "user not found in context"})
			return
		}

		role, roleExists := GetUserRole(c)
		if !roleExists {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "role not found in context"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"user_id":  user.ID,
			"username": user.Username,
			"role":     role,
			"is_admin": user.IsAdmin(),
			"is_root":  user.IsRoot(),
		})
	})

	// Create tokens with matching roles
	userToken, err := createTestTokenWithRole(userUser.ID, userUser.Username, models.RoleUser)
	if err != nil {
		t.Fatalf("Failed to create user token: %v", err)
	}

	adminToken, err := createTestTokenWithRole(adminUser.ID, adminUser.Username, models.RoleAdmin)
	if err != nil {
		t.Fatalf("Failed to create admin token: %v", err)
	}

	rootToken, err := createTestTokenWithRole(rootUser.ID, rootUser.Username, models.RoleRoot)
	if err != nil {
		t.Fatalf("Failed to create root token: %v", err)
	}

	tests := []struct {
		name           string
		token          string
		expectedStatus int
		expectedRole   models.UserRole
		expectedAdmin  bool
		expectedRoot   bool
		expectedUserID int
	}{
		{
			name:           "user role token",
			token:          userToken,
			expectedStatus: http.StatusOK,
			expectedRole:   models.RoleUser,
			expectedAdmin:  false,
			expectedRoot:   false,
			expectedUserID: userUser.ID,
		},
		{
			name:           "admin role token",
			token:          adminToken,
			expectedStatus: http.StatusOK,
			expectedRole:   models.RoleAdmin,
			expectedAdmin:  true,
			expectedRoot:   false,
			expectedUserID: adminUser.ID,
		},
		{
			name:           "root role token",
			token:          rootToken,
			expectedStatus: http.StatusOK,
			expectedRole:   models.RoleRoot,
			expectedAdmin:  true,
			expectedRoot:   true,
			expectedUserID: rootUser.ID,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req, _ := http.NewRequest("GET", "/enhanced", nil)
			req.Header.Set("Authorization", "Bearer "+tt.token)

			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)

			if w.Code != tt.expectedStatus {
				t.Errorf("Expected status %d, got %d", tt.expectedStatus, w.Code)
			}

			if tt.expectedStatus == http.StatusOK {
				var response map[string]interface{}
				err := json.Unmarshal(w.Body.Bytes(), &response)
				if err != nil {
					t.Errorf("Failed to unmarshal response: %v", err)
				}

				if response["user_id"] != float64(tt.expectedUserID) {
					t.Errorf("Expected user_id %d, got %v", tt.expectedUserID, response["user_id"])
				}

				if response["role"] != string(tt.expectedRole) {
					t.Errorf("Expected role %s, got %v", tt.expectedRole, response["role"])
				}

				if response["is_admin"] != tt.expectedAdmin {
					t.Errorf("Expected is_admin %v, got %v", tt.expectedAdmin, response["is_admin"])
				}

				if response["is_root"] != tt.expectedRoot {
					t.Errorf("Expected is_root %v, got %v", tt.expectedRoot, response["is_root"])
				}
			}
		})
	}
}

// Test role-based middleware
func TestRequireRoleMiddleware(t *testing.T) {
	router := setupTestRouter()

	// Create test users with different roles
	userUser := createTestUserWithRole(t, models.RoleUser)
	adminUser := createTestUserWithRole(t, models.RoleAdmin)
	rootUser := createTestUserWithRole(t, models.RoleRoot)

	// Admin-only route
	router.GET("/admin-only", AuthMiddleware(), RequireRoleMiddleware(models.RoleAdmin, models.RoleRoot), func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"message": "admin access granted"})
	})

	// Root-only route
	router.GET("/root-only", AuthMiddleware(), RequireRoleMiddleware(models.RoleRoot), func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"message": "root access granted"})
	})

	// Create tokens with matching roles
	userToken, _ := createTestTokenWithRole(userUser.ID, userUser.Username, models.RoleUser)
	adminToken, _ := createTestTokenWithRole(adminUser.ID, adminUser.Username, models.RoleAdmin)
	rootToken, _ := createTestTokenWithRole(rootUser.ID, rootUser.Username, models.RoleRoot)

	tests := []struct {
		name           string
		path           string
		token          string
		expectedStatus int
	}{
		// Admin-only route tests
		{
			name:           "user accessing admin route",
			path:           "/admin-only",
			token:          userToken,
			expectedStatus: http.StatusForbidden,
		},
		{
			name:           "admin accessing admin route",
			path:           "/admin-only",
			token:          adminToken,
			expectedStatus: http.StatusOK,
		},
		{
			name:           "root accessing admin route",
			path:           "/admin-only",
			token:          rootToken,
			expectedStatus: http.StatusOK,
		},
		// Root-only route tests
		{
			name:           "user accessing root route",
			path:           "/root-only",
			token:          userToken,
			expectedStatus: http.StatusForbidden,
		},
		{
			name:           "admin accessing root route",
			path:           "/root-only",
			token:          adminToken,
			expectedStatus: http.StatusForbidden,
		},
		{
			name:           "root accessing root route",
			path:           "/root-only",
			token:          rootToken,
			expectedStatus: http.StatusOK,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req, _ := http.NewRequest("GET", tt.path, nil)
			req.Header.Set("Authorization", "Bearer "+tt.token)

			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)

			if w.Code != tt.expectedStatus {
				t.Errorf("Expected status %d, got %d", tt.expectedStatus, w.Code)
			}

			if tt.expectedStatus == http.StatusOK {
				var response map[string]interface{}
				err := json.Unmarshal(w.Body.Bytes(), &response)
				if err != nil {
					t.Errorf("Failed to unmarshal response: %v", err)
				}

				if response["message"] == nil {
					t.Error("Expected success message in response")
				}
			}
		})
	}
}

// Test convenience middleware functions
func TestRequireAdminMiddleware(t *testing.T) {
	router := setupTestRouter()
	userUser := createTestUserWithRole(t, models.RoleUser)
	adminUser := createTestUserWithRole(t, models.RoleAdmin)

	router.GET("/admin", AuthMiddleware(), RequireAdminMiddleware(), func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"message": "admin access"})
	})

	userToken, _ := createTestTokenWithRole(userUser.ID, userUser.Username, models.RoleUser)
	adminToken, _ := createTestTokenWithRole(adminUser.ID, adminUser.Username, models.RoleAdmin)

	// Test user access (should be denied)
	req, _ := http.NewRequest("GET", "/admin", nil)
	req.Header.Set("Authorization", "Bearer "+userToken)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	if w.Code != http.StatusForbidden {
		t.Errorf("Expected status %d for user, got %d", http.StatusForbidden, w.Code)
	}

	// Test admin access (should be allowed)
	req, _ = http.NewRequest("GET", "/admin", nil)
	req.Header.Set("Authorization", "Bearer "+adminToken)
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Errorf("Expected status %d for admin, got %d", http.StatusOK, w.Code)
	}
}

func TestRequireRootMiddleware(t *testing.T) {
	router := setupTestRouter()
	adminUser := createTestUserWithRole(t, models.RoleAdmin)
	rootUser := createTestUserWithRole(t, models.RoleRoot)

	router.GET("/root", AuthMiddleware(), RequireRootMiddleware(), func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"message": "root access"})
	})

	adminToken, _ := createTestTokenWithRole(adminUser.ID, adminUser.Username, models.RoleAdmin)
	rootToken, _ := createTestTokenWithRole(rootUser.ID, rootUser.Username, models.RoleRoot)

	// Test admin access (should be denied)
	req, _ := http.NewRequest("GET", "/root", nil)
	req.Header.Set("Authorization", "Bearer "+adminToken)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	if w.Code != http.StatusForbidden {
		t.Errorf("Expected status %d for admin, got %d", http.StatusForbidden, w.Code)
	}

	// Test root access (should be allowed)
	req, _ = http.NewRequest("GET", "/root", nil)
	req.Header.Set("Authorization", "Bearer "+rootToken)
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Errorf("Expected status %d for root, got %d", http.StatusOK, w.Code)
	}
}

// Test helper functions
func TestGetUser(t *testing.T) {
	gin.SetMode(gin.TestMode)
	c, _ := gin.CreateTestContext(httptest.NewRecorder())

	// Test when user is not set
	user, exists := GetUser(c)
	if exists {
		t.Error("Expected user to not exist")
	}
	if user != nil {
		t.Error("Expected user to be nil")
	}

	// Test when user is set
	testUser := &models.User{
		ID:       123,
		Username: "testuser",
		Role:     models.RoleUser,
	}
	c.Set("user", testUser)
	user, exists = GetUser(c)
	if !exists {
		t.Error("Expected user to exist")
	}
	if user.ID != 123 {
		t.Errorf("Expected user ID 123, got %d", user.ID)
	}
	if user.Username != "testuser" {
		t.Errorf("Expected username 'testuser', got %s", user.Username)
	}
}

func TestGetUserRole(t *testing.T) {
	gin.SetMode(gin.TestMode)
	c, _ := gin.CreateTestContext(httptest.NewRecorder())

	// Test when role is not set
	role, exists := GetUserRole(c)
	if exists {
		t.Error("Expected role to not exist")
	}
	if role != "" {
		t.Errorf("Expected empty role, got %s", role)
	}

	// Test when role is set
	c.Set("user_role", models.RoleAdmin)
	role, exists = GetUserRole(c)
	if !exists {
		t.Error("Expected role to exist")
	}
	if role != models.RoleAdmin {
		t.Errorf("Expected role 'admin', got %s", role)
	}
}

func TestHasRole(t *testing.T) {
	gin.SetMode(gin.TestMode)
	c, _ := gin.CreateTestContext(httptest.NewRecorder())

	// Test when user is not set
	if HasRole(c, models.RoleAdmin) {
		t.Error("Expected HasRole to return false when user is not set")
	}

	// Test when user is set with different role
	testUser := &models.User{
		ID:   123,
		Role: models.RoleUser,
	}
	c.Set("user", testUser)

	if HasRole(c, models.RoleAdmin) {
		t.Error("Expected HasRole to return false for different role")
	}

	if !HasRole(c, models.RoleUser) {
		t.Error("Expected HasRole to return true for matching role")
	}
}

func TestHasAnyRole(t *testing.T) {
	gin.SetMode(gin.TestMode)
	c, _ := gin.CreateTestContext(httptest.NewRecorder())

	testUser := &models.User{
		ID:   123,
		Role: models.RoleAdmin,
	}
	c.Set("user", testUser)

	// Test with matching role in list
	if !HasAnyRole(c, models.RoleUser, models.RoleAdmin, models.RoleRoot) {
		t.Error("Expected HasAnyRole to return true when role is in list")
	}

	// Test with no matching role in list
	if HasAnyRole(c, models.RoleUser, models.RoleRoot) {
		t.Error("Expected HasAnyRole to return false when role is not in list")
	}
}

func TestIsAdmin(t *testing.T) {
	gin.SetMode(gin.TestMode)
	c, _ := gin.CreateTestContext(httptest.NewRecorder())

	// Test with admin user
	adminUser := &models.User{
		ID:   123,
		Role: models.RoleAdmin,
	}
	c.Set("user", adminUser)

	if !IsAdmin(c) {
		t.Error("Expected IsAdmin to return true for admin user")
	}

	// Test with root user
	rootUser := &models.User{
		ID:   124,
		Role: models.RoleRoot,
	}
	c.Set("user", rootUser)

	if !IsAdmin(c) {
		t.Error("Expected IsAdmin to return true for root user")
	}

	// Test with regular user
	regularUser := &models.User{
		ID:   125,
		Role: models.RoleUser,
	}
	c.Set("user", regularUser)

	if IsAdmin(c) {
		t.Error("Expected IsAdmin to return false for regular user")
	}
}

func TestIsRoot(t *testing.T) {
	gin.SetMode(gin.TestMode)
	c, _ := gin.CreateTestContext(httptest.NewRecorder())

	// Test with root user
	rootUser := &models.User{
		ID:   123,
		Role: models.RoleRoot,
	}
	c.Set("user", rootUser)

	if !IsRoot(c) {
		t.Error("Expected IsRoot to return true for root user")
	}

	// Test with admin user
	adminUser := &models.User{
		ID:   124,
		Role: models.RoleAdmin,
	}
	c.Set("user", adminUser)

	if IsRoot(c) {
		t.Error("Expected IsRoot to return false for admin user")
	}
}

// Helper function to create test user with specific role
func createTestUserWithRole(t *testing.T, role models.UserRole) *models.User {
	// Create password hash
	password := "testpassword"
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		t.Fatalf("Failed to hash password: %v", err)
	}

	// Create unique username and email for this test
	timestamp := time.Now().UnixNano()
	username := fmt.Sprintf("testuser%d", timestamp)
	email := fmt.Sprintf("test%d@example.com", timestamp)

	user := &models.User{
		Username: username,
		Email:    email,
		Password: string(hashedPassword),
		Role:     role,
		IsActive: true,
	}

	// Insert user into database
	query := `INSERT INTO users (username, email, password_hash, role, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?)`
	result, err := database.GetDB().Exec(query, user.Username, user.Email, user.Password, user.Role, user.IsActive, time.Now())
	if err != nil {
		t.Fatalf("Failed to create test user: %v", err)
	}

	id, err := result.LastInsertId()
	if err != nil {
		t.Fatalf("Failed to get user ID: %v", err)
	}
	user.ID = int(id)

	return user
}