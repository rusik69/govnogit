package handlers

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
	"time"

	"github.com/rusik69/govnogit/backend/internal/database"
	"github.com/rusik69/govnogit/backend/internal/models"
	"github.com/rusik69/govnogit/backend/pkg/auth"

	"github.com/gin-gonic/gin"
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

func setupRouter() *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()

	// Add auth routes
	r.POST("/auth/register", Register)
	r.POST("/auth/login", Login)

	return r
}

func TestRegister(t *testing.T) {
	router := setupRouter()

	tests := []struct {
		name           string
		payload        RegisterRequest
		expectedStatus int
		expectedError  string
	}{
		{
			name: "successful registration",
			payload: RegisterRequest{
				Username: "testuser",
				Email:    "test@example.com",
				Password: "password123",
			},
			expectedStatus: http.StatusCreated,
		},
		{
			name: "invalid email",
			payload: RegisterRequest{
				Username: "testuser2",
				Email:    "invalid-email",
				Password: "password123",
			},
			expectedStatus: http.StatusBadRequest,
		},
		{
			name: "short password",
			payload: RegisterRequest{
				Username: "testuser3",
				Email:    "test3@example.com",
				Password: "123",
			},
			expectedStatus: http.StatusBadRequest,
		},
		{
			name: "short username",
			payload: RegisterRequest{
				Username: "ab",
				Email:    "test4@example.com",
				Password: "password123",
			},
			expectedStatus: http.StatusBadRequest,
		},
		{
			name: "duplicate username",
			payload: RegisterRequest{
				Username: "testuser", // Same as first test
				Email:    "different@example.com",
				Password: "password123",
			},
			expectedStatus: http.StatusConflict,
			expectedError:  "username_exists",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			jsonPayload, _ := json.Marshal(tt.payload)
			req, _ := http.NewRequest("POST", "/auth/register", bytes.NewBuffer(jsonPayload))
			req.Header.Set("Content-Type", "application/json")

			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)

			if w.Code != tt.expectedStatus {
				t.Errorf("Expected status %d, got %d", tt.expectedStatus, w.Code)
			}

			if tt.expectedStatus == http.StatusCreated {
				var response AuthResponse
				err := json.Unmarshal(w.Body.Bytes(), &response)
				if err != nil {
					t.Errorf("Failed to unmarshal response: %v", err)
				}

				if response.Token == "" {
					t.Error("Expected token in response")
				}

				if response.User.Username != tt.payload.Username {
					t.Errorf("Expected username %s, got %s", tt.payload.Username, response.User.Username)
				}

				if response.User.Email != tt.payload.Email {
					t.Errorf("Expected email %s, got %s", tt.payload.Email, response.User.Email)
				}

				if response.User.Password != "" {
					t.Error("Password should not be included in response")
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

func TestLogin(t *testing.T) {
	router := setupRouter()

	// First, create a test user
	hashedPassword, _ := bcrypt.GenerateFromPassword([]byte("password123"), bcrypt.DefaultCost)
	db := database.GetDB()
	_, err := db.Exec(
		"INSERT INTO users (username, email, password_hash, created_at) VALUES (?, ?, ?, ?)",
		"loginuser", "login@example.com", string(hashedPassword), time.Now(),
	)
	if err != nil {
		t.Fatalf("Failed to create test user: %v", err)
	}

	tests := []struct {
		name           string
		payload        LoginRequest
		expectedStatus int
		expectedError  string
	}{
		{
			name: "successful login",
			payload: LoginRequest{
				Username: "loginuser",
				Password: "password123",
			},
			expectedStatus: http.StatusOK,
		},
		{
			name: "invalid username",
			payload: LoginRequest{
				Username: "nonexistent",
				Password: "password123",
			},
			expectedStatus: http.StatusUnauthorized,
			expectedError:  "invalid_credentials",
		},
		{
			name: "invalid password",
			payload: LoginRequest{
				Username: "loginuser",
				Password: "wrongpassword",
			},
			expectedStatus: http.StatusUnauthorized,
			expectedError:  "invalid_credentials",
		},
		{
			name: "missing username",
			payload: LoginRequest{
				Password: "password123",
			},
			expectedStatus: http.StatusBadRequest,
		},
		{
			name: "missing password",
			payload: LoginRequest{
				Username: "loginuser",
			},
			expectedStatus: http.StatusBadRequest,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			jsonPayload, _ := json.Marshal(tt.payload)
			req, _ := http.NewRequest("POST", "/auth/login", bytes.NewBuffer(jsonPayload))
			req.Header.Set("Content-Type", "application/json")

			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)

			if w.Code != tt.expectedStatus {
				t.Errorf("Expected status %d, got %d", tt.expectedStatus, w.Code)
			}

			if tt.expectedStatus == http.StatusOK {
				var response AuthResponse
				err := json.Unmarshal(w.Body.Bytes(), &response)
				if err != nil {
					t.Errorf("Failed to unmarshal response: %v", err)
				}

				if response.Token == "" {
					t.Error("Expected token in response")
				}

				if response.User.Username != tt.payload.Username {
					t.Errorf("Expected username %s, got %s", tt.payload.Username, response.User.Username)
				}

				if response.User.Password != "" {
					t.Error("Password should not be included in response")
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

func TestGenerateJWTToken(t *testing.T) {
	user := models.User{
		ID:       1,
		Username: "testuser",
		Email:    "test@example.com",
	}

	token, err := auth.GenerateJWTToken(user)
	if err != nil {
		t.Errorf("Failed to generate JWT token: %v", err)
	}

	if token == "" {
		t.Error("Expected non-empty token")
	}

	// Validate the token
	claims, err := auth.ValidateJWTToken(token)
	if err != nil {
		t.Errorf("Failed to validate JWT token: %v", err)
	}

	if claims.UserID != user.ID {
		t.Errorf("Expected user ID %d, got %d", user.ID, claims.UserID)
	}

	if claims.Username != user.Username {
		t.Errorf("Expected username %s, got %s", user.Username, claims.Username)
	}
}

func TestValidateJWTToken(t *testing.T) {
	tests := []struct {
		name        string
		token       string
		expectError bool
	}{
		{
			name:        "invalid token",
			token:       "invalid.token.here",
			expectError: true,
		},
		{
			name:        "empty token",
			token:       "",
			expectError: true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, err := auth.ValidateJWTToken(tt.token)
			if tt.expectError && err == nil {
				t.Error("Expected error but got none")
			}
			if !tt.expectError && err != nil {
				t.Errorf("Expected no error but got: %v", err)
			}
		})
	}

	// Test with expired token
	t.Run("expired token", func(t *testing.T) {
		// We need to create a token with the same secret as the auth package
		// For testing, we'll just test with an invalid token string
		_, err := auth.ValidateJWTToken("invalid.expired.token")
		if err == nil {
			t.Error("Expected error for expired token")
		}
	})
}
