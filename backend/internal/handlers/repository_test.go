package handlers

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/rusik69/govnogit/backend/internal/database"
	"github.com/rusik69/govnogit/backend/internal/middleware"
	"github.com/rusik69/govnogit/backend/internal/models"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func setupRepositoryTest(t *testing.T) (*gin.Engine, func()) {
	// Set Gin to test mode
	gin.SetMode(gin.TestMode)

	// Create temporary database
	tempDir := t.TempDir()
	dbPath := filepath.Join(tempDir, "test.db")

	err := database.InitDB(database.DatabaseConfig{Driver: "sqlite3", DBName: dbPath})
	require.NoError(t, err)

	err = database.RunMigrations()
	require.NoError(t, err)

	// Create temporary repositories directory
	repoDir := filepath.Join(tempDir, "repositories")
	err = os.MkdirAll(repoDir, 0755)
	require.NoError(t, err)

	// Set environment variable for repositories path
	_ = os.Setenv("REPOSITORIES_PATH", repoDir) // Ignore error in test setup

	// Initialize repository service
	InitRepositoryService()

	// Create router
	r := gin.New()

	// Add auth middleware mock for testing
	r.Use(func(c *gin.Context) {
		// Mock authenticated user
		c.Set("user_id", 1)
		c.Set("username", "testuser")
		c.Next()
	})

	// Add repository routes
	api := r.Group("/api")
	repositories := api.Group("/repositories")
	{
		repositories.POST("", CreateRepository)
		repositories.GET("", ListRepositories)
		repositories.GET("/:id", GetRepository)
		repositories.DELETE("/:id", DeleteRepository)

		// Repository browsing routes
		repositories.GET("/:id/tree", GetRepositoryFileTree)
		repositories.GET("/:id/content", GetRepositoryFileContent)
		repositories.GET("/:id/commits", GetRepositoryCommitHistory)
		repositories.GET("/:id/commits/:commit", GetRepositoryCommit)

		// Commit and diff routes
		repositories.GET("/:id/commits/:commit/diff", GetRepositoryCommitDiff)
		repositories.GET("/:id/commits/:commit/files", GetRepositoryFileDiff)
		repositories.GET("/:id/compare", GetRepositoryDiffBetweenCommits)
	}

	// Create test user
	createTestUser(t)

	cleanup := func() {
		_ = database.CloseDB()               // Ignore error in test cleanup
		_ = os.RemoveAll(tempDir)            // Ignore error in test cleanup
		_ = os.Unsetenv("REPOSITORIES_PATH") // Ignore error in test cleanup
	}

	return r, cleanup
}

func createTestUser(t *testing.T) {
	db := database.GetDB()
	_, err := db.Exec(`
		INSERT INTO users (id, username, email, password_hash, created_at)
		VALUES (1, 'testuser', 'test@example.com', 'hashedpassword', ?)
	`, time.Now())
	require.NoError(t, err)
}

func TestCreateRepository(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	tests := []struct {
		name           string
		requestBody    CreateRepositoryRequest
		expectedStatus int
		expectedError  string
	}{
		{
			name: "valid repository creation",
			requestBody: CreateRepositoryRequest{
				Name:        "test-repo",
				Description: "A test repository",
			},
			expectedStatus: http.StatusCreated,
		},
		{
			name: "repository with minimal data",
			requestBody: CreateRepositoryRequest{
				Name: "minimal-repo",
			},
			expectedStatus: http.StatusCreated,
		},
		{
			name: "empty repository name",
			requestBody: CreateRepositoryRequest{
				Name:        "",
				Description: "Invalid repo",
			},
			expectedStatus: http.StatusBadRequest,
			expectedError:  "invalid_request",
		},
		{
			name: "invalid repository name with spaces",
			requestBody: CreateRepositoryRequest{
				Name:        "invalid repo name",
				Description: "Invalid repo",
			},
			expectedStatus: http.StatusBadRequest,
			expectedError:  "invalid_name",
		},
		{
			name: "invalid repository name with special characters",
			requestBody: CreateRepositoryRequest{
				Name:        "invalid@repo#name",
				Description: "Invalid repo",
			},
			expectedStatus: http.StatusBadRequest,
			expectedError:  "invalid_name",
		},
		{
			name: "reserved repository name",
			requestBody: CreateRepositoryRequest{
				Name:        "git",
				Description: "Reserved name",
			},
			expectedStatus: http.StatusBadRequest,
			expectedError:  "invalid_name",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			// Prepare request
			jsonBody, err := json.Marshal(tt.requestBody)
			require.NoError(t, err)

			req, err := http.NewRequest("POST", "/api/repositories", bytes.NewBuffer(jsonBody))
			require.NoError(t, err)
			req.Header.Set("Content-Type", "application/json")

			// Perform request
			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)

			// Check status code
			assert.Equal(t, tt.expectedStatus, w.Code)

			if tt.expectedStatus == http.StatusCreated {
				// Check successful response
				var response CreateRepositoryResponse
				err := json.Unmarshal(w.Body.Bytes(), &response)
				require.NoError(t, err)

				assert.Equal(t, tt.requestBody.Name, response.Repository.Name)
				assert.Equal(t, tt.requestBody.Description, response.Repository.Description)
				assert.Equal(t, 1, response.Repository.OwnerID)
				assert.NotEmpty(t, response.Repository.Path)
				assert.NotZero(t, response.Repository.ID)
				assert.Equal(t, "Repository created successfully", response.Message)

				// Verify Git repository was created
				assert.DirExists(t, response.Repository.Path)
				assert.FileExists(t, filepath.Join(response.Repository.Path, "HEAD"))
			} else {
				// Check error response
				var errorResponse ErrorResponse
				err := json.Unmarshal(w.Body.Bytes(), &errorResponse)
				require.NoError(t, err)

				if tt.expectedError != "" {
					assert.Equal(t, tt.expectedError, errorResponse.Error)
				}
			}
		})
	}
}

func TestCreateRepositoryDuplicate(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	// Create first repository
	requestBody := CreateRepositoryRequest{
		Name:        "duplicate-test",
		Description: "First repo",
	}

	jsonBody, err := json.Marshal(requestBody)
	require.NoError(t, err)

	req, err := http.NewRequest("POST", "/api/repositories", bytes.NewBuffer(jsonBody))
	require.NoError(t, err)
	req.Header.Set("Content-Type", "application/json")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	assert.Equal(t, http.StatusCreated, w.Code)

	// Try to create duplicate
	req, err = http.NewRequest("POST", "/api/repositories", bytes.NewBuffer(jsonBody))
	require.NoError(t, err)
	req.Header.Set("Content-Type", "application/json")

	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	assert.Equal(t, http.StatusConflict, w.Code)

	var errorResponse ErrorResponse
	err = json.Unmarshal(w.Body.Bytes(), &errorResponse)
	require.NoError(t, err)
	assert.Equal(t, "repository_exists", errorResponse.Error)
}

func TestListRepositories(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	// Create test repositories
	repositories := []CreateRepositoryRequest{
		{Name: "repo1", Description: "First repository"},
		{Name: "repo2", Description: "Second repository"},
		{Name: "repo3", Description: "Third repository"},
	}

	for _, repo := range repositories {
		jsonBody, err := json.Marshal(repo)
		require.NoError(t, err)

		req, err := http.NewRequest("POST", "/api/repositories", bytes.NewBuffer(jsonBody))
		require.NoError(t, err)
		req.Header.Set("Content-Type", "application/json")

		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)
		require.Equal(t, http.StatusCreated, w.Code)
	}

	// List repositories
	req, err := http.NewRequest("GET", "/api/repositories", nil)
	require.NoError(t, err)

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	assert.Equal(t, http.StatusOK, w.Code)

	var response ListRepositoriesResponse
	err = json.Unmarshal(w.Body.Bytes(), &response)
	require.NoError(t, err)

	assert.Equal(t, 3, response.Count)
	assert.Len(t, response.Repositories, 3)

	// Verify repositories are ordered by creation date (newest first)
	for i := 0; i < len(response.Repositories)-1; i++ {
		assert.True(t, response.Repositories[i].CreatedAt.After(response.Repositories[i+1].CreatedAt) ||
			response.Repositories[i].CreatedAt.Equal(response.Repositories[i+1].CreatedAt))
	}

	// Verify repository data
	repoNames := make(map[string]bool)
	for _, repo := range response.Repositories {
		repoNames[repo.Name] = true
		assert.Equal(t, 1, repo.OwnerID)
		assert.NotEmpty(t, repo.Path)
		assert.NotZero(t, repo.ID)
	}

	assert.True(t, repoNames["repo1"])
	assert.True(t, repoNames["repo2"])
	assert.True(t, repoNames["repo3"])
}

func TestListRepositoriesEmpty(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	req, err := http.NewRequest("GET", "/api/repositories", nil)
	require.NoError(t, err)

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	assert.Equal(t, http.StatusOK, w.Code)

	var response ListRepositoriesResponse
	err = json.Unmarshal(w.Body.Bytes(), &response)
	require.NoError(t, err)

	assert.Equal(t, 0, response.Count)
	assert.Len(t, response.Repositories, 0)
}

func TestGetRepository(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	// Create test repository
	requestBody := CreateRepositoryRequest{
		Name:        "get-test-repo",
		Description: "Repository for get test",
	}

	jsonBody, err := json.Marshal(requestBody)
	require.NoError(t, err)

	req, err := http.NewRequest("POST", "/api/repositories", bytes.NewBuffer(jsonBody))
	require.NoError(t, err)
	req.Header.Set("Content-Type", "application/json")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	require.Equal(t, http.StatusCreated, w.Code)

	var createResponse CreateRepositoryResponse
	err = json.Unmarshal(w.Body.Bytes(), &createResponse)
	require.NoError(t, err)

	// Get repository
	req, err = http.NewRequest("GET", fmt.Sprintf("/api/repositories/%d", createResponse.Repository.ID), nil)
	require.NoError(t, err)

	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	assert.Equal(t, http.StatusOK, w.Code)

	var repository models.Repository
	err = json.Unmarshal(w.Body.Bytes(), &repository)
	require.NoError(t, err)

	assert.Equal(t, createResponse.Repository.ID, repository.ID)
	assert.Equal(t, requestBody.Name, repository.Name)
	assert.Equal(t, requestBody.Description, repository.Description)
	assert.Equal(t, 1, repository.OwnerID)
}

func TestGetRepositoryNotFound(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	req, err := http.NewRequest("GET", "/api/repositories/999", nil)
	require.NoError(t, err)

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	assert.Equal(t, http.StatusNotFound, w.Code)

	var errorResponse ErrorResponse
	err = json.Unmarshal(w.Body.Bytes(), &errorResponse)
	require.NoError(t, err)
	assert.Equal(t, "not_found", errorResponse.Error)
}

func TestGetRepositoryInvalidID(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	req, err := http.NewRequest("GET", "/api/repositories/invalid", nil)
	require.NoError(t, err)

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	assert.Equal(t, http.StatusBadRequest, w.Code)

	var errorResponse ErrorResponse
	err = json.Unmarshal(w.Body.Bytes(), &errorResponse)
	require.NoError(t, err)
	assert.Equal(t, "invalid_id", errorResponse.Error)
}

func TestDeleteRepository(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	// Create test repository
	requestBody := CreateRepositoryRequest{
		Name:        "delete-test-repo",
		Description: "Repository for delete test",
	}

	jsonBody, err := json.Marshal(requestBody)
	require.NoError(t, err)

	req, err := http.NewRequest("POST", "/api/repositories", bytes.NewBuffer(jsonBody))
	require.NoError(t, err)
	req.Header.Set("Content-Type", "application/json")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	require.Equal(t, http.StatusCreated, w.Code)

	var createResponse CreateRepositoryResponse
	err = json.Unmarshal(w.Body.Bytes(), &createResponse)
	require.NoError(t, err)

	// Verify repository exists on filesystem
	assert.DirExists(t, createResponse.Repository.Path)

	// Delete repository
	req, err = http.NewRequest("DELETE", fmt.Sprintf("/api/repositories/%d", createResponse.Repository.ID), nil)
	require.NoError(t, err)

	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	assert.Equal(t, http.StatusOK, w.Code)

	var response map[string]string
	err = json.Unmarshal(w.Body.Bytes(), &response)
	require.NoError(t, err)
	assert.Equal(t, "Repository deleted successfully", response["message"])

	// Verify repository no longer exists on filesystem
	assert.NoDirExists(t, createResponse.Repository.Path)

	// Verify repository no longer exists in database
	req, err = http.NewRequest("GET", fmt.Sprintf("/api/repositories/%d", createResponse.Repository.ID), nil)
	require.NoError(t, err)

	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	assert.Equal(t, http.StatusNotFound, w.Code)
}

func TestDeleteRepositoryNotFound(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	req, err := http.NewRequest("DELETE", "/api/repositories/999", nil)
	require.NoError(t, err)

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	assert.Equal(t, http.StatusNotFound, w.Code)

	var errorResponse ErrorResponse
	err = json.Unmarshal(w.Body.Bytes(), &errorResponse)
	require.NoError(t, err)
	assert.Equal(t, "not_found", errorResponse.Error)
}

func TestDeleteRepositoryInvalidID(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	req, err := http.NewRequest("DELETE", "/api/repositories/invalid", nil)
	require.NoError(t, err)

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	assert.Equal(t, http.StatusBadRequest, w.Code)

	var errorResponse ErrorResponse
	err = json.Unmarshal(w.Body.Bytes(), &errorResponse)
	require.NoError(t, err)
	assert.Equal(t, "invalid_id", errorResponse.Error)
}

func TestRepositoryNameValidation(t *testing.T) {
	tests := []struct {
		name        string
		repoName    string
		expectError bool
		errorMsg    string
	}{
		{
			name:        "valid name with alphanumeric",
			repoName:    "myrepo123",
			expectError: false,
		},
		{
			name:        "valid name with hyphens",
			repoName:    "my-repo-name",
			expectError: false,
		},
		{
			name:        "valid name with underscores",
			repoName:    "my_repo_name",
			expectError: false,
		},
		{
			name:        "valid name with dots",
			repoName:    "my.repo.name",
			expectError: false,
		},
		{
			name:        "empty name",
			repoName:    "",
			expectError: true,
			errorMsg:    "repository name cannot be empty",
		},
		{
			name:        "name with spaces",
			repoName:    "my repo",
			expectError: true,
			errorMsg:    "repository name can only contain alphanumeric characters, dots, hyphens, and underscores",
		},
		{
			name:        "name with special characters",
			repoName:    "my@repo",
			expectError: true,
			errorMsg:    "repository name can only contain alphanumeric characters, dots, hyphens, and underscores",
		},
		{
			name:        "reserved name git",
			repoName:    "git",
			expectError: true,
			errorMsg:    "repository name 'git' is reserved",
		},
		{
			name:        "reserved name admin",
			repoName:    "admin",
			expectError: true,
			errorMsg:    "repository name 'admin' is reserved",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := validateRepositoryName(tt.repoName)
			if tt.expectError {
				assert.Error(t, err)
				if tt.errorMsg != "" {
					assert.Contains(t, err.Error(), tt.errorMsg)
				}
			} else {
				assert.NoError(t, err)
			}
		})
	}
}

// Test with unauthenticated user
func TestRepositoryHandlersUnauthenticated(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()

	// Add middleware that simulates unauthenticated user
	r.Use(middleware.AuthMiddleware())

	api := r.Group("/api")
	repositories := api.Group("/repositories")
	{
		repositories.POST("", CreateRepository)
		repositories.GET("", ListRepositories)
		repositories.GET("/:id", GetRepository)
		repositories.DELETE("/:id", DeleteRepository)
	}

	tests := []struct {
		method string
		path   string
	}{
		{"POST", "/api/repositories"},
		{"GET", "/api/repositories"},
		{"GET", "/api/repositories/1"},
		{"DELETE", "/api/repositories/1"},
	}

	for _, tt := range tests {
		t.Run(fmt.Sprintf("%s %s", tt.method, tt.path), func(t *testing.T) {
			var req *http.Request
			var err error

			if tt.method == "POST" {
				body := bytes.NewBufferString(`{"name":"test"}`)
				req, err = http.NewRequest(tt.method, tt.path, body)
			} else {
				req, err = http.NewRequest(tt.method, tt.path, nil)
			}
			require.NoError(t, err)

			w := httptest.NewRecorder()
			r.ServeHTTP(w, req)
			assert.Equal(t, http.StatusUnauthorized, w.Code)
		})
	}
}

// Repository browsing tests

func TestGetRepositoryFileTree(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	// Create test repository
	requestBody := CreateRepositoryRequest{
		Name:        "filetree-test-repo",
		Description: "Repository for file tree test",
	}

	jsonBody, err := json.Marshal(requestBody)
	require.NoError(t, err)

	req, err := http.NewRequest("POST", "/api/repositories", bytes.NewBuffer(jsonBody))
	require.NoError(t, err)
	req.Header.Set("Content-Type", "application/json")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	require.Equal(t, http.StatusCreated, w.Code)

	var createResponse CreateRepositoryResponse
	err = json.Unmarshal(w.Body.Bytes(), &createResponse)
	require.NoError(t, err)

	// Test getting file tree (will fail for empty repository with no HEAD)
	req, err = http.NewRequest("GET", fmt.Sprintf("/api/repositories/%d/tree", createResponse.Repository.ID), nil)
	require.NoError(t, err)

	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	assert.Equal(t, http.StatusInternalServerError, w.Code)

	var errorResponse ErrorResponse
	err = json.Unmarshal(w.Body.Bytes(), &errorResponse)
	require.NoError(t, err)
	assert.Equal(t, "git_error", errorResponse.Error)
	assert.Contains(t, errorResponse.Message, "Failed to retrieve file tree")
}

func TestGetRepositoryFileTreeWithParams(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	// Create test repository
	requestBody := CreateRepositoryRequest{
		Name:        "filetree-params-test",
		Description: "Repository for file tree params test",
	}

	jsonBody, err := json.Marshal(requestBody)
	require.NoError(t, err)

	req, err := http.NewRequest("POST", "/api/repositories", bytes.NewBuffer(jsonBody))
	require.NoError(t, err)
	req.Header.Set("Content-Type", "application/json")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	require.Equal(t, http.StatusCreated, w.Code)

	var createResponse CreateRepositoryResponse
	err = json.Unmarshal(w.Body.Bytes(), &createResponse)
	require.NoError(t, err)

	// Test with query parameters (will also fail for empty repository)
	req, err = http.NewRequest("GET", fmt.Sprintf("/api/repositories/%d/tree?ref=main&path=src", createResponse.Repository.ID), nil)
	require.NoError(t, err)

	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	assert.Equal(t, http.StatusInternalServerError, w.Code)

	var errorResponse ErrorResponse
	err = json.Unmarshal(w.Body.Bytes(), &errorResponse)
	require.NoError(t, err)
	assert.Equal(t, "git_error", errorResponse.Error)
}

func TestGetRepositoryFileTreeNotFound(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	req, err := http.NewRequest("GET", "/api/repositories/999/tree", nil)
	require.NoError(t, err)

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	assert.Equal(t, http.StatusNotFound, w.Code)

	var errorResponse ErrorResponse
	err = json.Unmarshal(w.Body.Bytes(), &errorResponse)
	require.NoError(t, err)
	assert.Equal(t, "not_found", errorResponse.Error)
}

func TestGetRepositoryFileContent(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	// Create test repository
	requestBody := CreateRepositoryRequest{
		Name:        "filecontent-test-repo",
		Description: "Repository for file content test",
	}

	jsonBody, err := json.Marshal(requestBody)
	require.NoError(t, err)

	req, err := http.NewRequest("POST", "/api/repositories", bytes.NewBuffer(jsonBody))
	require.NoError(t, err)
	req.Header.Set("Content-Type", "application/json")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	require.Equal(t, http.StatusCreated, w.Code)

	var createResponse CreateRepositoryResponse
	err = json.Unmarshal(w.Body.Bytes(), &createResponse)
	require.NoError(t, err)

	// Test getting file content (will fail for empty repository)
	req, err = http.NewRequest("GET", fmt.Sprintf("/api/repositories/%d/content?path=README.md", createResponse.Repository.ID), nil)
	require.NoError(t, err)

	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	// Expect error since repository is empty
	assert.Equal(t, http.StatusInternalServerError, w.Code)

	var errorResponse ErrorResponse
	err = json.Unmarshal(w.Body.Bytes(), &errorResponse)
	require.NoError(t, err)
	assert.Equal(t, "git_error", errorResponse.Error)
}

func TestGetRepositoryFileContentMissingPath(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	// Create test repository
	requestBody := CreateRepositoryRequest{
		Name:        "filecontent-missing-path",
		Description: "Repository for missing path test",
	}

	jsonBody, err := json.Marshal(requestBody)
	require.NoError(t, err)

	req, err := http.NewRequest("POST", "/api/repositories", bytes.NewBuffer(jsonBody))
	require.NoError(t, err)
	req.Header.Set("Content-Type", "application/json")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	require.Equal(t, http.StatusCreated, w.Code)

	var createResponse CreateRepositoryResponse
	err = json.Unmarshal(w.Body.Bytes(), &createResponse)
	require.NoError(t, err)

	// Test without path parameter
	req, err = http.NewRequest("GET", fmt.Sprintf("/api/repositories/%d/content", createResponse.Repository.ID), nil)
	require.NoError(t, err)

	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	assert.Equal(t, http.StatusBadRequest, w.Code)

	var errorResponse ErrorResponse
	err = json.Unmarshal(w.Body.Bytes(), &errorResponse)
	require.NoError(t, err)
	assert.Equal(t, "missing_path", errorResponse.Error)
}

func TestGetRepositoryCommitHistory(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	// Create test repository
	requestBody := CreateRepositoryRequest{
		Name:        "commit-history-test",
		Description: "Repository for commit history test",
	}

	jsonBody, err := json.Marshal(requestBody)
	require.NoError(t, err)

	req, err := http.NewRequest("POST", "/api/repositories", bytes.NewBuffer(jsonBody))
	require.NoError(t, err)
	req.Header.Set("Content-Type", "application/json")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	require.Equal(t, http.StatusCreated, w.Code)

	var createResponse CreateRepositoryResponse
	err = json.Unmarshal(w.Body.Bytes(), &createResponse)
	require.NoError(t, err)

	// Test getting commit history (will fail for empty repository)
	req, err = http.NewRequest("GET", fmt.Sprintf("/api/repositories/%d/commits", createResponse.Repository.ID), nil)
	require.NoError(t, err)

	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	assert.Equal(t, http.StatusInternalServerError, w.Code)

	var errorResponse ErrorResponse
	err = json.Unmarshal(w.Body.Bytes(), &errorResponse)
	require.NoError(t, err)
	assert.Equal(t, "git_error", errorResponse.Error)
	assert.Contains(t, errorResponse.Message, "Failed to retrieve commit history")
}

func TestGetRepositoryCommitHistoryWithPagination(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	// Create test repository
	requestBody := CreateRepositoryRequest{
		Name:        "commit-pagination-test",
		Description: "Repository for commit pagination test",
	}

	jsonBody, err := json.Marshal(requestBody)
	require.NoError(t, err)

	req, err := http.NewRequest("POST", "/api/repositories", bytes.NewBuffer(jsonBody))
	require.NoError(t, err)
	req.Header.Set("Content-Type", "application/json")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	require.Equal(t, http.StatusCreated, w.Code)

	var createResponse CreateRepositoryResponse
	err = json.Unmarshal(w.Body.Bytes(), &createResponse)
	require.NoError(t, err)

	// Test with pagination parameters (will also fail for empty repository)
	req, err = http.NewRequest("GET", fmt.Sprintf("/api/repositories/%d/commits?limit=10&offset=5", createResponse.Repository.ID), nil)
	require.NoError(t, err)

	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	assert.Equal(t, http.StatusInternalServerError, w.Code)

	var errorResponse ErrorResponse
	err = json.Unmarshal(w.Body.Bytes(), &errorResponse)
	require.NoError(t, err)
	assert.Equal(t, "git_error", errorResponse.Error)
}

func TestGetRepositoryCommitHistoryInvalidPagination(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	// Create test repository
	requestBody := CreateRepositoryRequest{
		Name:        "commit-invalid-pagination",
		Description: "Repository for invalid pagination test",
	}

	jsonBody, err := json.Marshal(requestBody)
	require.NoError(t, err)

	req, err := http.NewRequest("POST", "/api/repositories", bytes.NewBuffer(jsonBody))
	require.NoError(t, err)
	req.Header.Set("Content-Type", "application/json")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	require.Equal(t, http.StatusCreated, w.Code)

	var createResponse CreateRepositoryResponse
	err = json.Unmarshal(w.Body.Bytes(), &createResponse)
	require.NoError(t, err)

	// Test with invalid pagination parameters (will also fail for empty repository)
	req, err = http.NewRequest("GET", fmt.Sprintf("/api/repositories/%d/commits?limit=invalid&offset=-1", createResponse.Repository.ID), nil)
	require.NoError(t, err)

	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	assert.Equal(t, http.StatusInternalServerError, w.Code)

	var errorResponse ErrorResponse
	err = json.Unmarshal(w.Body.Bytes(), &errorResponse)
	require.NoError(t, err)
	assert.Equal(t, "git_error", errorResponse.Error)
}

func TestGetRepositoryCommit(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	// Create test repository
	requestBody := CreateRepositoryRequest{
		Name:        "commit-test-repo",
		Description: "Repository for commit test",
	}

	jsonBody, err := json.Marshal(requestBody)
	require.NoError(t, err)

	req, err := http.NewRequest("POST", "/api/repositories", bytes.NewBuffer(jsonBody))
	require.NoError(t, err)
	req.Header.Set("Content-Type", "application/json")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	require.Equal(t, http.StatusCreated, w.Code)

	var createResponse CreateRepositoryResponse
	err = json.Unmarshal(w.Body.Bytes(), &createResponse)
	require.NoError(t, err)

	// Test getting specific commit (will fail for empty repository)
	req, err = http.NewRequest("GET", fmt.Sprintf("/api/repositories/%d/commits/abc123", createResponse.Repository.ID), nil)
	require.NoError(t, err)

	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	assert.Equal(t, http.StatusNotFound, w.Code)

	var errorResponse ErrorResponse
	err = json.Unmarshal(w.Body.Bytes(), &errorResponse)
	require.NoError(t, err)
	assert.Equal(t, "commit_not_found", errorResponse.Error)
}

func TestGetRepositoryCommitMissingHash(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	// Create test repository
	requestBody := CreateRepositoryRequest{
		Name:        "commit-missing-hash",
		Description: "Repository for missing hash test",
	}

	jsonBody, err := json.Marshal(requestBody)
	require.NoError(t, err)

	req, err := http.NewRequest("POST", "/api/repositories", bytes.NewBuffer(jsonBody))
	require.NoError(t, err)
	req.Header.Set("Content-Type", "application/json")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	require.Equal(t, http.StatusCreated, w.Code)

	var createResponse CreateRepositoryResponse
	err = json.Unmarshal(w.Body.Bytes(), &createResponse)
	require.NoError(t, err)

	// Test without commit hash (this would be a routing issue, but let's test empty hash)
	req, err = http.NewRequest("GET", fmt.Sprintf("/api/repositories/%d/commits/", createResponse.Repository.ID), nil)
	require.NoError(t, err)

	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	// This should return 301 redirect due to trailing slash
	assert.Equal(t, http.StatusMovedPermanently, w.Code)
}

// Test repository browsing endpoints with unauthenticated user
func TestRepositoryBrowsingUnauthenticated(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()

	// Add middleware that simulates unauthenticated user
	r.Use(middleware.AuthMiddleware())

	api := r.Group("/api")
	repositories := api.Group("/repositories")
	{
		repositories.GET("/:id/tree", GetRepositoryFileTree)
		repositories.GET("/:id/content", GetRepositoryFileContent)
		repositories.GET("/:id/commits", GetRepositoryCommitHistory)
		repositories.GET("/:id/commits/:commit", GetRepositoryCommit)
	}

	tests := []struct {
		method string
		path   string
	}{
		{"GET", "/api/repositories/1/tree"},
		{"GET", "/api/repositories/1/content"},
		{"GET", "/api/repositories/1/commits"},
		{"GET", "/api/repositories/1/commits/abc123"},
	}

	for _, tt := range tests {
		t.Run(fmt.Sprintf("%s %s", tt.method, tt.path), func(t *testing.T) {
			req, err := http.NewRequest(tt.method, tt.path, nil)
			require.NoError(t, err)

			w := httptest.NewRecorder()
			r.ServeHTTP(w, req)
			assert.Equal(t, http.StatusUnauthorized, w.Code)
		})
	}
}

// Commit and diff tests

func TestGetRepositoryCommitDiff(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	// Create test repository
	requestBody := CreateRepositoryRequest{
		Name:        "commit-diff-test",
		Description: "Repository for commit diff test",
	}

	jsonBody, err := json.Marshal(requestBody)
	require.NoError(t, err)

	req, err := http.NewRequest("POST", "/api/repositories", bytes.NewBuffer(jsonBody))
	require.NoError(t, err)
	req.Header.Set("Content-Type", "application/json")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	require.Equal(t, http.StatusCreated, w.Code)

	var createResponse CreateRepositoryResponse
	err = json.Unmarshal(w.Body.Bytes(), &createResponse)
	require.NoError(t, err)

	// Test getting commit diff (will fail for empty repository)
	req, err = http.NewRequest("GET", fmt.Sprintf("/api/repositories/%d/commits/abc123/diff", createResponse.Repository.ID), nil)
	require.NoError(t, err)

	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	assert.Equal(t, http.StatusNotFound, w.Code)

	var errorResponse ErrorResponse
	err = json.Unmarshal(w.Body.Bytes(), &errorResponse)
	require.NoError(t, err)
	assert.Equal(t, "commit_not_found", errorResponse.Error)
}

func TestGetRepositoryCommitDiffMissingCommit(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	// Create test repository
	requestBody := CreateRepositoryRequest{
		Name:        "commit-diff-missing",
		Description: "Repository for missing commit test",
	}

	jsonBody, err := json.Marshal(requestBody)
	require.NoError(t, err)

	req, err := http.NewRequest("POST", "/api/repositories", bytes.NewBuffer(jsonBody))
	require.NoError(t, err)
	req.Header.Set("Content-Type", "application/json")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	require.Equal(t, http.StatusCreated, w.Code)

	var createResponse CreateRepositoryResponse
	err = json.Unmarshal(w.Body.Bytes(), &createResponse)
	require.NoError(t, err)

	// Test without commit hash (routing issue)
	req, err = http.NewRequest("GET", fmt.Sprintf("/api/repositories/%d/commits//diff", createResponse.Repository.ID), nil)
	require.NoError(t, err)

	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	// This should return 400 due to empty commit hash
	assert.Equal(t, http.StatusBadRequest, w.Code)
}

func TestGetRepositoryFileDiff(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	// Create test repository
	requestBody := CreateRepositoryRequest{
		Name:        "file-diff-test",
		Description: "Repository for file diff test",
	}

	jsonBody, err := json.Marshal(requestBody)
	require.NoError(t, err)

	req, err := http.NewRequest("POST", "/api/repositories", bytes.NewBuffer(jsonBody))
	require.NoError(t, err)
	req.Header.Set("Content-Type", "application/json")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	require.Equal(t, http.StatusCreated, w.Code)

	var createResponse CreateRepositoryResponse
	err = json.Unmarshal(w.Body.Bytes(), &createResponse)
	require.NoError(t, err)

	// Test getting file diff (will fail for empty repository)
	req, err = http.NewRequest("GET", fmt.Sprintf("/api/repositories/%d/commits/abc123/files?path=README.md", createResponse.Repository.ID), nil)
	require.NoError(t, err)

	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	assert.Equal(t, http.StatusNotFound, w.Code)

	var errorResponse ErrorResponse
	err = json.Unmarshal(w.Body.Bytes(), &errorResponse)
	require.NoError(t, err)
	assert.Equal(t, "file_not_found", errorResponse.Error)
}

func TestGetRepositoryFileDiffMissingPath(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	// Create test repository
	requestBody := CreateRepositoryRequest{
		Name:        "file-diff-missing-path",
		Description: "Repository for missing path test",
	}

	jsonBody, err := json.Marshal(requestBody)
	require.NoError(t, err)

	req, err := http.NewRequest("POST", "/api/repositories", bytes.NewBuffer(jsonBody))
	require.NoError(t, err)
	req.Header.Set("Content-Type", "application/json")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	require.Equal(t, http.StatusCreated, w.Code)

	var createResponse CreateRepositoryResponse
	err = json.Unmarshal(w.Body.Bytes(), &createResponse)
	require.NoError(t, err)

	// Test without path parameter
	req, err = http.NewRequest("GET", fmt.Sprintf("/api/repositories/%d/commits/abc123/files", createResponse.Repository.ID), nil)
	require.NoError(t, err)

	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	assert.Equal(t, http.StatusBadRequest, w.Code)

	var errorResponse ErrorResponse
	err = json.Unmarshal(w.Body.Bytes(), &errorResponse)
	require.NoError(t, err)
	assert.Equal(t, "missing_path", errorResponse.Error)
}

func TestGetRepositoryDiffBetweenCommits(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	// Create test repository
	requestBody := CreateRepositoryRequest{
		Name:        "diff-between-commits",
		Description: "Repository for diff between commits test",
	}

	jsonBody, err := json.Marshal(requestBody)
	require.NoError(t, err)

	req, err := http.NewRequest("POST", "/api/repositories", bytes.NewBuffer(jsonBody))
	require.NoError(t, err)
	req.Header.Set("Content-Type", "application/json")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	require.Equal(t, http.StatusCreated, w.Code)

	var createResponse CreateRepositoryResponse
	err = json.Unmarshal(w.Body.Bytes(), &createResponse)
	require.NoError(t, err)

	// Test getting diff between commits (will fail for empty repository)
	req, err = http.NewRequest("GET", fmt.Sprintf("/api/repositories/%d/compare?from=abc123&to=def456", createResponse.Repository.ID), nil)
	require.NoError(t, err)

	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	assert.Equal(t, http.StatusInternalServerError, w.Code)

	var errorResponse ErrorResponse
	err = json.Unmarshal(w.Body.Bytes(), &errorResponse)
	require.NoError(t, err)
	assert.Equal(t, "git_error", errorResponse.Error)
	assert.Contains(t, errorResponse.Message, "Failed to retrieve diff between commits")
}

func TestGetRepositoryDiffBetweenCommitsMissingParams(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	// Create test repository
	requestBody := CreateRepositoryRequest{
		Name:        "diff-missing-params",
		Description: "Repository for missing params test",
	}

	jsonBody, err := json.Marshal(requestBody)
	require.NoError(t, err)

	req, err := http.NewRequest("POST", "/api/repositories", bytes.NewBuffer(jsonBody))
	require.NoError(t, err)
	req.Header.Set("Content-Type", "application/json")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	require.Equal(t, http.StatusCreated, w.Code)

	var createResponse CreateRepositoryResponse
	err = json.Unmarshal(w.Body.Bytes(), &createResponse)
	require.NoError(t, err)

	tests := []struct {
		name        string
		queryParams string
		expectedMsg string
	}{
		{
			name:        "missing both params",
			queryParams: "",
			expectedMsg: "Both 'from' and 'to' commit hashes are required",
		},
		{
			name:        "missing to param",
			queryParams: "?from=abc123",
			expectedMsg: "Both 'from' and 'to' commit hashes are required",
		},
		{
			name:        "missing from param",
			queryParams: "?to=def456",
			expectedMsg: "Both 'from' and 'to' commit hashes are required",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req, err := http.NewRequest("GET", fmt.Sprintf("/api/repositories/%d/compare%s", createResponse.Repository.ID, tt.queryParams), nil)
			require.NoError(t, err)

			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)
			assert.Equal(t, http.StatusBadRequest, w.Code)

			var errorResponse ErrorResponse
			err = json.Unmarshal(w.Body.Bytes(), &errorResponse)
			require.NoError(t, err)
			assert.Equal(t, "missing_commits", errorResponse.Error)
			assert.Equal(t, tt.expectedMsg, errorResponse.Message)
		})
	}
}

func TestGetRepositoryCommitDiffNotFound(t *testing.T) {
	router, cleanup := setupRepositoryTest(t)
	defer cleanup()

	req, err := http.NewRequest("GET", "/api/repositories/999/commits/abc123/diff", nil)
	require.NoError(t, err)

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	assert.Equal(t, http.StatusNotFound, w.Code)

	var errorResponse ErrorResponse
	err = json.Unmarshal(w.Body.Bytes(), &errorResponse)
	require.NoError(t, err)
	assert.Equal(t, "not_found", errorResponse.Error)
}

// Test commit and diff endpoints with unauthenticated user
func TestCommitDiffUnauthenticated(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()

	// Add middleware that simulates unauthenticated user
	r.Use(middleware.AuthMiddleware())

	api := r.Group("/api")
	repositories := api.Group("/repositories")
	{
		repositories.GET("/:id/commits/:commit/diff", GetRepositoryCommitDiff)
		repositories.GET("/:id/commits/:commit/files", GetRepositoryFileDiff)
		repositories.GET("/:id/compare", GetRepositoryDiffBetweenCommits)
	}

	tests := []struct {
		method string
		path   string
	}{
		{"GET", "/api/repositories/1/commits/abc123/diff"},
		{"GET", "/api/repositories/1/commits/abc123/files"},
		{"GET", "/api/repositories/1/compare"},
	}

	for _, tt := range tests {
		t.Run(fmt.Sprintf("%s %s", tt.method, tt.path), func(t *testing.T) {
			req, err := http.NewRequest(tt.method, tt.path, nil)
			require.NoError(t, err)

			w := httptest.NewRecorder()
			r.ServeHTTP(w, req)
			assert.Equal(t, http.StatusUnauthorized, w.Code)
		})
	}
}
