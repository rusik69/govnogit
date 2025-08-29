package handlers

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strconv"
	"testing"
	"time"

	"github.com/rusik69/govnogit/backend/internal/database"
	"github.com/rusik69/govnogit/backend/internal/models"
	"github.com/rusik69/govnogit/backend/pkg/auth"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func setupUserTest(t *testing.T) (*gin.Engine, func()) {
	gin.SetMode(gin.TestMode)
	
	// Create temporary database
	tempDir := t.TempDir()
	dbPath := filepath.Join(tempDir, "test_user.db")

	err := database.InitDB(database.DatabaseConfig{Driver: "sqlite3", DBName: dbPath})
	require.NoError(t, err)

	err = database.RunMigrations()
	require.NoError(t, err)

	// Initialize services
	InitUserService()

	r := gin.New()
	
	// Add test routes
	api := r.Group("/api")
	{
		// User management routes
		users := api.Group("/users")
		{
			users.POST("", CreateUser)
			users.GET("", ListUsers)
			users.GET("/search", SearchUsers)
			users.GET("/statistics", GetUserStatistics)
			users.GET("/:id", GetUser)
			users.PUT("/:id", UpdateUser)
			users.DELETE("/:id", DeleteUser)
			users.PATCH("/:id/status", UpdateUserStatus)
			users.POST("/:id/password", AdminChangePassword)
			users.GET("/check/username", CheckUsernameAvailability)
			users.GET("/check/email", CheckEmailAvailability)
		}

		// Profile routes
		profile := api.Group("/profile")
		{
			profile.GET("", func(c *gin.Context) {
				userID, exists := c.Get("user_id")
				if !exists {
					c.JSON(http.StatusUnauthorized, gin.H{
						"error":   "unauthorized",
						"message": "User not authenticated",
					})
					return
				}
				c.Params = append(c.Params, gin.Param{Key: "id", Value: strconv.Itoa(userID.(int))})
				GetUser(c)
			})
			profile.PUT("", UpdateUserProfile)
			profile.POST("/password", ChangePassword)
		}
	}

	cleanup := func() {
		_ = database.CloseDB()
		_ = os.RemoveAll(tempDir)
	}

	return r, cleanup
}

func createUserTestUser(t *testing.T, role models.UserRole) (*models.User, string) {
	user := &models.User{
		Username: fmt.Sprintf("testuser_%s_%d", role, time.Now().UnixNano()),
		Email:    fmt.Sprintf("test_%s_%d@example.com", role, time.Now().UnixNano()),
		FullName: fmt.Sprintf("Test %s User", role),
		Role:     role,
	}

	password := "testpassword123"
	
	// Create root user first if needed
	db := database.GetDB()
	var rootUserID int
	err := db.QueryRow("SELECT id FROM users WHERE role = 'root' LIMIT 1").Scan(&rootUserID)
	if err != nil {
		// Create root user
		_, err = db.Exec(`
			INSERT INTO users (username, email, password_hash, full_name, role, is_active, created_at, updated_at)
			VALUES ('root', 'root@localhost', 'hashedpassword', 'Root User', 'root', true, ?, ?)
		`, time.Now(), time.Now())
		require.NoError(t, err)
		rootUserID = 1
	}

	createdUser, err := userService.CreateUser(user, password, rootUserID)
	require.NoError(t, err)

	return createdUser, password
}

func generateUserTestToken(t *testing.T, user *models.User) string {
	token, err := auth.GenerateJWTToken(*user)
	require.NoError(t, err)
	return token
}

func addUserAuthHeader(req *http.Request, token string) {
	req.Header.Set("Authorization", "Bearer "+token)
}

func setUserTestContext(c *gin.Context, userID int, username string) {
	c.Set("user_id", userID)
	c.Set("username", username)
}

func TestCreateUser(t *testing.T) {
	_, cleanup := setupUserTest(t)
	defer cleanup()

	// Create root user for authentication
	rootUser, _ := createUserTestUser(t, models.RoleRoot)
	token := generateUserTestToken(t, rootUser)

	tests := []struct {
		name           string
		payload        CreateUserRequest
		expectedStatus int
		expectedError  string
	}{
		{
			name: "Valid user creation",
			payload: CreateUserRequest{
				Username: "newuser",
				Email:    "newuser@example.com",
				Password: "password123",
				FullName: "New User",
				Role:     models.RoleUser,
			},
			expectedStatus: http.StatusCreated,
		},
		{
			name: "Invalid email format",
			payload: CreateUserRequest{
				Username: "invaliduser",
				Email:    "invalid-email",
				Password: "password123",
				Role:     models.RoleUser,
			},
			expectedStatus: http.StatusBadRequest,
			expectedError:  "invalid_request",
		},
		{
			name: "Short password",
			payload: CreateUserRequest{
				Username: "shortpass",
				Email:    "shortpass@example.com",
				Password: "123",
				Role:     models.RoleUser,
			},
			expectedStatus: http.StatusBadRequest,
			expectedError:  "invalid_request",
		},
		{
			name: "Duplicate username",
			payload: CreateUserRequest{
				Username: rootUser.Username,
				Email:    "duplicate@example.com",
				Password: "password123",
				Role:     models.RoleUser,
			},
			expectedStatus: http.StatusConflict,
			expectedError:  "username_taken",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			jsonPayload, _ := json.Marshal(tt.payload)
			req, _ := http.NewRequest("POST", "/api/users", bytes.NewBuffer(jsonPayload))
			req.Header.Set("Content-Type", "application/json")
			addUserAuthHeader(req, token)

			// Add user context to simulate middleware
			w := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(w)
			c.Request = req
			setUserTestContext(c, rootUser.ID, rootUser.Username)

			CreateUser(c)

			assert.Equal(t, tt.expectedStatus, w.Code)

			if tt.expectedError != "" {
				var response map[string]interface{}
				err := json.Unmarshal(w.Body.Bytes(), &response)
				require.NoError(t, err)
				assert.Equal(t, tt.expectedError, response["error"])
			}
		})
	}
}

func TestListUsers(t *testing.T) {
	_, cleanup := setupUserTest(t)
	defer cleanup()

	// Create test users
	rootUser, _ := createUserTestUser(t, models.RoleRoot)
	adminUser, _ := createUserTestUser(t, models.RoleAdmin)
	regularUser, _ := createUserTestUser(t, models.RoleUser)

	tests := []struct {
		name           string
		user           *models.User
		expectedStatus int
		expectedError  string
	}{
		{
			name:           "Root user can list users",
			user:           rootUser,
			expectedStatus: http.StatusOK,
		},
		{
			name:           "Admin user can list users",
			user:           adminUser,
			expectedStatus: http.StatusOK,
		},
		{
			name:           "Regular user cannot list users",
			user:           regularUser,
			expectedStatus: http.StatusForbidden,
			expectedError:  "forbidden",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			token := generateUserTestToken(t, tt.user)

			req, _ := http.NewRequest("GET", "/api/users", nil)
			addUserAuthHeader(req, token)

			w := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(w)
			c.Request = req
			setUserTestContext(c, tt.user.ID, tt.user.Username)

			ListUsers(c)

			assert.Equal(t, tt.expectedStatus, w.Code)

			if tt.expectedError != "" {
				var response map[string]interface{}
				err := json.Unmarshal(w.Body.Bytes(), &response)
				require.NoError(t, err)
				assert.Equal(t, tt.expectedError, response["error"])
			} else if tt.expectedStatus == http.StatusOK {
				var response map[string]interface{}
				err := json.Unmarshal(w.Body.Bytes(), &response)
				require.NoError(t, err)
				assert.Contains(t, response, "users")
				assert.Contains(t, response, "total")
			}
		})
	}
}

func TestSearchUsers(t *testing.T) {
	_, cleanup := setupUserTest(t)
	defer cleanup()

	// Create root user for authentication
	rootUser, _ := createUserTestUser(t, models.RoleRoot)
	token := generateUserTestToken(t, rootUser)

	tests := []struct {
		name           string
		query          string
		expectedStatus int
	}{
		{
			name:           "Search by username",
			query:          "?query=testuser",
			expectedStatus: http.StatusOK,
		},
		{
			name:           "Search by role",
			query:          "?role=root",
			expectedStatus: http.StatusOK,
		},
		{
			name:           "Search with pagination",
			query:          "?limit=10&offset=0",
			expectedStatus: http.StatusOK,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req, _ := http.NewRequest("GET", "/api/users/search"+tt.query, nil)
			addUserAuthHeader(req, token)

			w := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(w)
			c.Request = req
			setUserTestContext(c, rootUser.ID, rootUser.Username)

			SearchUsers(c)

			assert.Equal(t, tt.expectedStatus, w.Code)

			if tt.expectedStatus == http.StatusOK {
				var response map[string]interface{}
				err := json.Unmarshal(w.Body.Bytes(), &response)
				require.NoError(t, err)
				assert.Contains(t, response, "users")
				assert.Contains(t, response, "total")
			}
		})
	}
}

func TestGetUser(t *testing.T) {
	_, cleanup := setupUserTest(t)
	defer cleanup()

	// Create test users
	rootUser, _ := createUserTestUser(t, models.RoleRoot)
	regularUser, _ := createUserTestUser(t, models.RoleUser)

	tests := []struct {
		name           string
		requestUser    *models.User
		targetUserID   int
		expectedStatus int
		expectedError  string
	}{
		{
			name:           "Root user can view any user",
			requestUser:    rootUser,
			targetUserID:   regularUser.ID,
			expectedStatus: http.StatusOK,
		},
		{
			name:           "User can view own profile",
			requestUser:    regularUser,
			targetUserID:   regularUser.ID,
			expectedStatus: http.StatusOK,
		},
		{
			name:           "User cannot view other user's profile",
			requestUser:    regularUser,
			targetUserID:   rootUser.ID,
			expectedStatus: http.StatusForbidden,
			expectedError:  "forbidden",
		},
		{
			name:           "Invalid user ID",
			requestUser:    rootUser,
			targetUserID:   99999,
			expectedStatus: http.StatusNotFound,
			expectedError:  "user_not_found",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			token := generateUserTestToken(t, tt.requestUser)

			req, _ := http.NewRequest("GET", fmt.Sprintf("/api/users/%d", tt.targetUserID), nil)
			addUserAuthHeader(req, token)

			w := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(w)
			c.Request = req
			c.Params = []gin.Param{{Key: "id", Value: strconv.Itoa(tt.targetUserID)}}
			setUserTestContext(c, tt.requestUser.ID, tt.requestUser.Username)

			GetUser(c)

			assert.Equal(t, tt.expectedStatus, w.Code)

			if tt.expectedError != "" {
				var response map[string]interface{}
				err := json.Unmarshal(w.Body.Bytes(), &response)
				require.NoError(t, err)
				assert.Equal(t, tt.expectedError, response["error"])
			}
		})
	}
}

func TestUpdateUser(t *testing.T) {
	_, cleanup := setupUserTest(t)
	defer cleanup()

	// Create test users
	rootUser, _ := createUserTestUser(t, models.RoleRoot)
	regularUser, _ := createUserTestUser(t, models.RoleUser)

	tests := []struct {
		name           string
		requestUser    *models.User
		targetUserID   int
		payload        UpdateUserRequest
		expectedStatus int
		expectedError  string
	}{
		{
			name:         "Root user can update any user",
			requestUser:  rootUser,
			targetUserID: regularUser.ID,
			payload: UpdateUserRequest{
				Username: "updateduser",
				Email:    "updated@example.com",
				FullName: "Updated User",
				Role:     models.RoleUser,
				IsActive: true,
			},
			expectedStatus: http.StatusOK,
		},
		{
			name:         "User can update own profile",
			requestUser:  regularUser,
			targetUserID: regularUser.ID,
			payload: UpdateUserRequest{
				Username: regularUser.Username,
				Email:    regularUser.Email,
				FullName: "Self Updated",
				Role:     regularUser.Role,
				IsActive: true,
			},
			expectedStatus: http.StatusOK,
		},
		{
			name:         "Regular user cannot change role",
			requestUser:  regularUser,
			targetUserID: regularUser.ID,
			payload: UpdateUserRequest{
				Username: regularUser.Username,
				Email:    regularUser.Email,
				FullName: "Self Updated",
				Role:     models.RoleAdmin, // Trying to escalate
				IsActive: true,
			},
			expectedStatus: http.StatusForbidden,
			expectedError:  "insufficient_permissions",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			token := generateUserTestToken(t, tt.requestUser)

			jsonPayload, _ := json.Marshal(tt.payload)
			req, _ := http.NewRequest("PUT", fmt.Sprintf("/api/users/%d", tt.targetUserID), bytes.NewBuffer(jsonPayload))
			req.Header.Set("Content-Type", "application/json")
			addUserAuthHeader(req, token)

			w := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(w)
			c.Request = req
			c.Params = []gin.Param{{Key: "id", Value: strconv.Itoa(tt.targetUserID)}}
			setUserTestContext(c, tt.requestUser.ID, tt.requestUser.Username)

			UpdateUser(c)

			assert.Equal(t, tt.expectedStatus, w.Code)

			if tt.expectedError != "" {
				var response map[string]interface{}
				err := json.Unmarshal(w.Body.Bytes(), &response)
				require.NoError(t, err)
				assert.Equal(t, tt.expectedError, response["error"])
			}
		})
	}
}

func TestUpdateUserProfile(t *testing.T) {
	_, cleanup := setupUserTest(t)
	defer cleanup()

	// Create test user
	user, _ := createUserTestUser(t, models.RoleUser)
	token := generateUserTestToken(t, user)

	payload := UpdateUserProfileRequest{
		FullName:  "Updated Full Name",
		Bio:       "Updated bio",
		Location:  "Updated Location",
		Website:   "https://updated.example.com",
		AvatarURL: "https://example.com/avatar.jpg",
	}

	jsonPayload, _ := json.Marshal(payload)
	req, _ := http.NewRequest("PUT", "/api/profile", bytes.NewBuffer(jsonPayload))
	req.Header.Set("Content-Type", "application/json")
	addUserAuthHeader(req, token)

	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	c.Request = req
	setUserTestContext(c, user.ID, user.Username)

	UpdateUserProfile(c)

	assert.Equal(t, http.StatusOK, w.Code)

	var response map[string]interface{}
	err := json.Unmarshal(w.Body.Bytes(), &response)
	require.NoError(t, err)
	assert.Equal(t, "Profile updated successfully", response["message"])
}

func TestChangePassword(t *testing.T) {
	_, cleanup := setupUserTest(t)
	defer cleanup()

	// Create test user
	user, password := createUserTestUser(t, models.RoleUser)
	token := generateUserTestToken(t, user)

	tests := []struct {
		name           string
		payload        ChangePasswordRequest
		expectedStatus int
		expectedError  string
	}{
		{
			name: "Valid password change",
			payload: ChangePasswordRequest{
				CurrentPassword: password,
				NewPassword:     "newpassword123",
			},
			expectedStatus: http.StatusOK,
		},
		{
			name: "Invalid current password",
			payload: ChangePasswordRequest{
				CurrentPassword: "wrongpassword",
				NewPassword:     "newpassword123",
			},
			expectedStatus: http.StatusBadRequest,
			expectedError:  "invalid_password",
		},
		{
			name: "Short new password",
			payload: ChangePasswordRequest{
				CurrentPassword: password,
				NewPassword:     "123",
			},
			expectedStatus: http.StatusBadRequest,
			expectedError:  "invalid_request",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			jsonPayload, _ := json.Marshal(tt.payload)
			req, _ := http.NewRequest("POST", "/api/profile/password", bytes.NewBuffer(jsonPayload))
			req.Header.Set("Content-Type", "application/json")
			addUserAuthHeader(req, token)

			w := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(w)
			c.Request = req
			setUserTestContext(c, user.ID, user.Username)

			ChangePassword(c)

			assert.Equal(t, tt.expectedStatus, w.Code)

			if tt.expectedError != "" {
				var response map[string]interface{}
				err := json.Unmarshal(w.Body.Bytes(), &response)
				require.NoError(t, err)
				assert.Equal(t, tt.expectedError, response["error"])
			}
		})
	}
}

func TestDeleteUser(t *testing.T) {
	_, cleanup := setupUserTest(t)
	defer cleanup()

	// Create test users
	rootUser, _ := createUserTestUser(t, models.RoleRoot)
	regularUser, _ := createUserTestUser(t, models.RoleUser)

	tests := []struct {
		name           string
		requestUser    *models.User
		targetUserID   int
		expectedStatus int
		expectedError  string
	}{
		{
			name:           "Root user can delete regular user",
			requestUser:    rootUser,
			targetUserID:   regularUser.ID,
			expectedStatus: http.StatusOK,
		},
		{
			name:           "User cannot delete themselves",
			requestUser:    rootUser,
			targetUserID:   rootUser.ID,
			expectedStatus: http.StatusBadRequest,
			expectedError:  "self_deletion",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			token := generateUserTestToken(t, tt.requestUser)

			req, _ := http.NewRequest("DELETE", fmt.Sprintf("/api/users/%d", tt.targetUserID), nil)
			addUserAuthHeader(req, token)

			w := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(w)
			c.Request = req
			c.Params = []gin.Param{{Key: "id", Value: strconv.Itoa(tt.targetUserID)}}
			setUserTestContext(c, tt.requestUser.ID, tt.requestUser.Username)

			DeleteUser(c)

			assert.Equal(t, tt.expectedStatus, w.Code)

			if tt.expectedError != "" {
				var response map[string]interface{}
				err := json.Unmarshal(w.Body.Bytes(), &response)
				require.NoError(t, err)
				assert.Equal(t, tt.expectedError, response["error"])
			}
		})
	}
}

func TestCheckUsernameAvailability(t *testing.T) {
	_, cleanup := setupUserTest(t)
	defer cleanup()

	// Create test user
	user, _ := createUserTestUser(t, models.RoleUser)

	tests := []struct {
		name           string
		username       string
		expectedStatus int
		expectedAvailable bool
	}{
		{
			name:              "Available username",
			username:          "availableuser",
			expectedStatus:    http.StatusOK,
			expectedAvailable: true,
		},
		{
			name:              "Taken username",
			username:          user.Username,
			expectedStatus:    http.StatusOK,
			expectedAvailable: false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req, _ := http.NewRequest("GET", fmt.Sprintf("/api/users/check/username?username=%s", tt.username), nil)

			w := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(w)
			c.Request = req

			CheckUsernameAvailability(c)

			assert.Equal(t, tt.expectedStatus, w.Code)

			var response map[string]interface{}
			err := json.Unmarshal(w.Body.Bytes(), &response)
			require.NoError(t, err)
			assert.Equal(t, tt.expectedAvailable, response["available"])
		})
	}
}

func TestCheckEmailAvailability(t *testing.T) {
	_, cleanup := setupUserTest(t)
	defer cleanup()

	// Create test user
	user, _ := createUserTestUser(t, models.RoleUser)

	tests := []struct {
		name              string
		email             string
		expectedStatus    int
		expectedAvailable bool
	}{
		{
			name:              "Available email",
			email:             "available@example.com",
			expectedStatus:    http.StatusOK,
			expectedAvailable: true,
		},
		{
			name:              "Taken email",
			email:             user.Email,
			expectedStatus:    http.StatusOK,
			expectedAvailable: false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req, _ := http.NewRequest("GET", fmt.Sprintf("/api/users/check/email?email=%s", tt.email), nil)

			w := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(w)
			c.Request = req

			CheckEmailAvailability(c)

			assert.Equal(t, tt.expectedStatus, w.Code)

			var response map[string]interface{}
			err := json.Unmarshal(w.Body.Bytes(), &response)
			require.NoError(t, err)
			assert.Equal(t, tt.expectedAvailable, response["available"])
		})
	}
}

func TestGetUserStatistics(t *testing.T) {
	_, cleanup := setupUserTest(t)
	defer cleanup()

	// Create root user for authentication
	rootUser, _ := createUserTestUser(t, models.RoleRoot)
	token := generateUserTestToken(t, rootUser)

	req, _ := http.NewRequest("GET", "/api/users/statistics", nil)
	addUserAuthHeader(req, token)

	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	c.Request = req
	setUserTestContext(c, rootUser.ID, rootUser.Username)

	GetUserStatistics(c)

	assert.Equal(t, http.StatusOK, w.Code)

	var response map[string]interface{}
	err := json.Unmarshal(w.Body.Bytes(), &response)
	require.NoError(t, err)
	assert.Contains(t, response, "statistics")

	stats := response["statistics"].(map[string]interface{})
	assert.Contains(t, stats, "total_users")
	assert.Contains(t, stats, "active_users")
	assert.Contains(t, stats, "users_by_role")
}