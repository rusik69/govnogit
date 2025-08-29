package handlers

import (
	"bytes"
	"encoding/base64"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
	"time"

	"github.com/rusik69/govnogit/backend/internal/database"
	"github.com/rusik69/govnogit/backend/internal/middleware"
	"github.com/rusik69/govnogit/backend/internal/models"
	"github.com/rusik69/govnogit/backend/pkg/auth"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"golang.org/x/crypto/bcrypt"
)

func TestGitAuthenticationAndAuthorization(t *testing.T) {
	// Setup test environment
	setupGitHTTPTest(t)
	defer cleanupGitHTTPTest(t)

	// Create test users and repositories
	owner, ownerRepo := createTestUserAndRepo(t)

	// Create another user (non-owner)
	otherUser := &models.User{
		Username: "otheruser",
		Email:    "other@example.com",
		Password: "hashedpassword",
	}

	query := `INSERT INTO users (username, email, password_hash, created_at) VALUES (?, ?, ?, ?)`
	result, err := database.GetDB().Exec(query, otherUser.Username, otherUser.Email, otherUser.Password, time.Now())
	require.NoError(t, err)

	id, err := result.LastInsertId()
	require.NoError(t, err)
	otherUser.ID = int(id)

	router := setupGitHTTPRouter()

	t.Run("ReadAccess_Owner", func(t *testing.T) {
		testReadAccessOwner(t, router, owner, ownerRepo)
	})

	t.Run("ReadAccess_AuthenticatedNonOwner", func(t *testing.T) {
		testReadAccessAuthenticatedNonOwner(t, router, otherUser, owner, ownerRepo)
	})

	t.Run("ReadAccess_Anonymous", func(t *testing.T) {
		testReadAccessAnonymous(t, router, owner, ownerRepo)
	})

	t.Run("WriteAccess_Owner", func(t *testing.T) {
		testWriteAccessOwner(t, router, owner, ownerRepo)
	})

	t.Run("WriteAccess_NonOwner", func(t *testing.T) {
		testWriteAccessNonOwner(t, router, otherUser, owner, ownerRepo)
	})

	t.Run("WriteAccess_Anonymous", func(t *testing.T) {
		testWriteAccessAnonymous(t, router, owner, ownerRepo)
	})

	t.Run("AuthenticationHeaders", func(t *testing.T) {
		testAuthenticationHeaders(t, router, owner, ownerRepo)
	})

	t.Run("InvalidCredentials", func(t *testing.T) {
		testInvalidCredentials(t, router, owner, ownerRepo)
	})
}

func testReadAccessOwner(t *testing.T, router *gin.Engine, owner *models.User, repo *models.Repository) {
	// Repository owner should have read access
	token, err := auth.GenerateJWTToken(*owner)
	require.NoError(t, err)

	url := fmt.Sprintf("/git/%s/%s.git/info/refs?service=git-upload-pack", owner.Username, repo.Name)
	req, err := http.NewRequest("GET", url, nil)
	require.NoError(t, err)
	req.Header.Set("Authorization", "Bearer "+token)

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Equal(t, "application/x-git-upload-pack-advertisement", w.Header().Get("Content-Type"))
}

func testReadAccessAuthenticatedNonOwner(t *testing.T, router *gin.Engine, otherUser *models.User, owner *models.User, repo *models.Repository) {
	// Authenticated non-owner should have read access (for now)
	token, err := auth.GenerateJWTToken(*otherUser)
	require.NoError(t, err)

	url := fmt.Sprintf("/git/%s/%s.git/info/refs?service=git-upload-pack", owner.Username, repo.Name)
	req, err := http.NewRequest("GET", url, nil)
	require.NoError(t, err)
	req.Header.Set("Authorization", "Bearer "+token)

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Equal(t, "application/x-git-upload-pack-advertisement", w.Header().Get("Content-Type"))
}

func testReadAccessAnonymous(t *testing.T, router *gin.Engine, owner *models.User, repo *models.Repository) {
	// Anonymous users should be denied read access (private by default)
	url := fmt.Sprintf("/git/%s/%s.git/info/refs?service=git-upload-pack", owner.Username, repo.Name)
	req, err := http.NewRequest("GET", url, nil)
	require.NoError(t, err)

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusUnauthorized, w.Code)
	assert.Equal(t, "Basic realm=\"Git Repository\"", w.Header().Get("WWW-Authenticate"))
	assert.Contains(t, w.Body.String(), "authentication_required")
}

func testWriteAccessOwner(t *testing.T, router *gin.Engine, owner *models.User, repo *models.Repository) {
	// Repository owner should have write access
	token, err := auth.GenerateJWTToken(*owner)
	require.NoError(t, err)

	url := fmt.Sprintf("/git/%s/%s.git/info/refs?service=git-receive-pack", owner.Username, repo.Name)
	req, err := http.NewRequest("GET", url, nil)
	require.NoError(t, err)
	req.Header.Set("Authorization", "Bearer "+token)

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Equal(t, "application/x-git-receive-pack-advertisement", w.Header().Get("Content-Type"))
}

func testWriteAccessNonOwner(t *testing.T, router *gin.Engine, otherUser *models.User, owner *models.User, repo *models.Repository) {
	// Non-owner should be denied write access
	token, err := auth.GenerateJWTToken(*otherUser)
	require.NoError(t, err)

	url := fmt.Sprintf("/git/%s/%s.git/info/refs?service=git-receive-pack", owner.Username, repo.Name)
	req, err := http.NewRequest("GET", url, nil)
	require.NoError(t, err)
	req.Header.Set("Authorization", "Bearer "+token)

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusForbidden, w.Code)
	assert.Contains(t, w.Body.String(), "access_denied")
}

func testWriteAccessAnonymous(t *testing.T, router *gin.Engine, owner *models.User, repo *models.Repository) {
	// Anonymous users should be denied write access
	url := fmt.Sprintf("/git/%s/%s.git/info/refs?service=git-receive-pack", owner.Username, repo.Name)
	req, err := http.NewRequest("GET", url, nil)
	require.NoError(t, err)

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusUnauthorized, w.Code)
	assert.Equal(t, "Basic realm=\"Git Repository\"", w.Header().Get("WWW-Authenticate"))
	assert.Contains(t, w.Body.String(), "authentication_required")
}

func testAuthenticationHeaders(t *testing.T, router *gin.Engine, owner *models.User, repo *models.Repository) {
	// Test that proper WWW-Authenticate headers are sent
	url := fmt.Sprintf("/git/%s/%s.git/info/refs?service=git-receive-pack", owner.Username, repo.Name)
	req, err := http.NewRequest("GET", url, nil)
	require.NoError(t, err)

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusUnauthorized, w.Code)
	assert.Equal(t, "Basic realm=\"Git Repository\"", w.Header().Get("WWW-Authenticate"))
}

func testInvalidCredentials(t *testing.T, router *gin.Engine, owner *models.User, repo *models.Repository) {
	// Test with invalid JWT token
	url := fmt.Sprintf("/git/%s/%s.git/info/refs?service=git-upload-pack", owner.Username, repo.Name)
	req, err := http.NewRequest("GET", url, nil)
	require.NoError(t, err)
	req.Header.Set("Authorization", "Bearer invalid-token")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	// Invalid token should be treated as anonymous access
	assert.Equal(t, http.StatusUnauthorized, w.Code)
}

func TestGitOperationLogging(t *testing.T) {
	// Setup test environment
	setupGitHTTPTest(t)
	defer cleanupGitHTTPTest(t)

	owner, repo := createTestUserAndRepo(t)
	router := setupGitHTTPRouter()

	t.Run("LogSuccessfulOperation", func(t *testing.T) {
		token, err := auth.GenerateJWTToken(*owner)
		require.NoError(t, err)

		url := fmt.Sprintf("/git/%s/%s.git/info/refs?service=git-upload-pack", owner.Username, repo.Name)
		req, err := http.NewRequest("GET", url, nil)
		require.NoError(t, err)
		req.Header.Set("Authorization", "Bearer "+token)

		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusOK, w.Code)
		// Note: In a real implementation, you would capture and verify log output
	})

	t.Run("LogFailedOperation", func(t *testing.T) {
		url := fmt.Sprintf("/git/%s/%s.git/info/refs?service=git-upload-pack", owner.Username, repo.Name)
		req, err := http.NewRequest("GET", url, nil)
		require.NoError(t, err)

		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusUnauthorized, w.Code)
		// Note: In a real implementation, you would capture and verify log output
	})
}

func TestGitHTTPActualOperations(t *testing.T) {
	// Setup test environment
	setupGitHTTPTest(t)
	defer cleanupGitHTTPTest(t)

	owner, repo := createTestUserAndRepo(t)
	router := setupGitHTTPRouter()

	t.Run("UploadPackWithAuth", func(t *testing.T) {
		token, err := auth.GenerateJWTToken(*owner)
		require.NoError(t, err)

		requestBody := createUploadPackRequest()
		url := fmt.Sprintf("/git/%s/%s.git/git-upload-pack", owner.Username, repo.Name)
		req, err := http.NewRequest("POST", url, bytes.NewReader(requestBody))
		require.NoError(t, err)
		req.Header.Set("Content-Type", "application/x-git-upload-pack-request")
		req.Header.Set("Authorization", "Bearer "+token)
		req.Header.Set("User-Agent", "git/2.34.1")

		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusOK, w.Code)
		assert.Equal(t, "application/x-git-upload-pack-result", w.Header().Get("Content-Type"))
	})

	t.Run("ReceivePackWithAuth", func(t *testing.T) {
		token, err := auth.GenerateJWTToken(*owner)
		require.NoError(t, err)

		requestBody := createReceivePackRequest()
		url := fmt.Sprintf("/git/%s/%s.git/git-receive-pack", owner.Username, repo.Name)
		req, err := http.NewRequest("POST", url, bytes.NewReader(requestBody))
		require.NoError(t, err)
		req.Header.Set("Content-Type", "application/x-git-receive-pack-request")
		req.Header.Set("Authorization", "Bearer "+token)
		req.Header.Set("User-Agent", "git/2.34.1")

		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusOK, w.Code)
		assert.Equal(t, "application/x-git-receive-pack-result", w.Header().Get("Content-Type"))
	})

	t.Run("UploadPackWithoutAuth", func(t *testing.T) {
		requestBody := createUploadPackRequest()
		url := fmt.Sprintf("/git/%s/%s.git/git-upload-pack", owner.Username, repo.Name)
		req, err := http.NewRequest("POST", url, bytes.NewReader(requestBody))
		require.NoError(t, err)
		req.Header.Set("Content-Type", "application/x-git-upload-pack-request")
		req.Header.Set("User-Agent", "git/2.34.1")

		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusUnauthorized, w.Code)
		assert.Equal(t, "Basic realm=\"Git Repository\"", w.Header().Get("WWW-Authenticate"))
	})

	t.Run("ReceivePackWithoutAuth", func(t *testing.T) {
		requestBody := createReceivePackRequest()
		url := fmt.Sprintf("/git/%s/%s.git/git-receive-pack", owner.Username, repo.Name)
		req, err := http.NewRequest("POST", url, bytes.NewReader(requestBody))
		require.NoError(t, err)
		req.Header.Set("Content-Type", "application/x-git-receive-pack-request")
		req.Header.Set("User-Agent", "git/2.34.1")

		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusUnauthorized, w.Code)
		assert.Equal(t, "Basic realm=\"Git Repository\"", w.Header().Get("WWW-Authenticate"))
	})
}

func TestGitHTTPBasicAuth(t *testing.T) {
	// Setup test environment
	setupGitHTTPTest(t)
	defer cleanupGitHTTPTest(t)

	// Create test user with proper password hash
	testPassword := "testpassword123"
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(testPassword), bcrypt.DefaultCost)
	require.NoError(t, err)

	owner := &models.User{
		Username: "testowner",
		Email:    "test@example.com",
		Password: string(hashedPassword),
	}

	// Insert user into database
	query := `INSERT INTO users (username, email, password_hash, created_at) VALUES (?, ?, ?, ?)`
	result, err := database.GetDB().Exec(query, owner.Username, owner.Email, owner.Password, time.Now())
	require.NoError(t, err)

	id, err := result.LastInsertId()
	require.NoError(t, err)
	owner.ID = int(id)

	// Create test repository
	repo := createTestRepository(t, owner.ID)
	router := setupGitHTTPRouterWithBasicAuth()

	t.Run("ReadAccess_BasicAuth_ValidCredentials", func(t *testing.T) {
		// Create Basic Auth header
		credentials := base64.StdEncoding.EncodeToString([]byte(owner.Username + ":" + testPassword))
		authHeader := "Basic " + credentials

		url := fmt.Sprintf("/git/%s/%s.git/info/refs?service=git-upload-pack", owner.Username, repo.Name)
		req, err := http.NewRequest("GET", url, nil)
		require.NoError(t, err)
		req.Header.Set("Authorization", authHeader)

		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusOK, w.Code)
		assert.Equal(t, "application/x-git-upload-pack-advertisement", w.Header().Get("Content-Type"))
	})

	t.Run("ReadAccess_BasicAuth_InvalidCredentials", func(t *testing.T) {
		// Create Basic Auth header with wrong password
		credentials := base64.StdEncoding.EncodeToString([]byte(owner.Username + ":wrongpassword"))
		authHeader := "Basic " + credentials

		url := fmt.Sprintf("/git/%s/%s.git/info/refs?service=git-upload-pack", owner.Username, repo.Name)
		req, err := http.NewRequest("GET", url, nil)
		require.NoError(t, err)
		req.Header.Set("Authorization", authHeader)

		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusUnauthorized, w.Code)
		assert.Equal(t, "Basic realm=\"Git Repository\"", w.Header().Get("WWW-Authenticate"))
	})

	t.Run("WriteAccess_BasicAuth_ValidCredentials", func(t *testing.T) {
		// Create Basic Auth header
		credentials := base64.StdEncoding.EncodeToString([]byte(owner.Username + ":" + testPassword))
		authHeader := "Basic " + credentials

		url := fmt.Sprintf("/git/%s/%s.git/info/refs?service=git-receive-pack", owner.Username, repo.Name)
		req, err := http.NewRequest("GET", url, nil)
		require.NoError(t, err)
		req.Header.Set("Authorization", authHeader)

		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusOK, w.Code)
		assert.Equal(t, "application/x-git-receive-pack-advertisement", w.Header().Get("Content-Type"))
	})

	t.Run("WriteAccess_BasicAuth_InvalidCredentials", func(t *testing.T) {
		// Create Basic Auth header with wrong password
		credentials := base64.StdEncoding.EncodeToString([]byte(owner.Username + ":wrongpassword"))
		authHeader := "Basic " + credentials

		url := fmt.Sprintf("/git/%s/%s.git/info/refs?service=git-receive-pack", owner.Username, repo.Name)
		req, err := http.NewRequest("GET", url, nil)
		require.NoError(t, err)
		req.Header.Set("Authorization", authHeader)

		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusUnauthorized, w.Code)
		assert.Equal(t, "Basic realm=\"Git Repository\"", w.Header().Get("WWW-Authenticate"))
	})

	t.Run("UploadPack_BasicAuth", func(t *testing.T) {
		// Create Basic Auth header
		credentials := base64.StdEncoding.EncodeToString([]byte(owner.Username + ":" + testPassword))
		authHeader := "Basic " + credentials

		requestBody := createUploadPackRequest()
		url := fmt.Sprintf("/git/%s/%s.git/git-upload-pack", owner.Username, repo.Name)
		req, err := http.NewRequest("POST", url, bytes.NewReader(requestBody))
		require.NoError(t, err)
		req.Header.Set("Content-Type", "application/x-git-upload-pack-request")
		req.Header.Set("Authorization", authHeader)
		req.Header.Set("User-Agent", "git/2.34.1")

		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusOK, w.Code)
		assert.Equal(t, "application/x-git-upload-pack-result", w.Header().Get("Content-Type"))
	})

	t.Run("ReceivePack_BasicAuth", func(t *testing.T) {
		// Create Basic Auth header
		credentials := base64.StdEncoding.EncodeToString([]byte(owner.Username + ":" + testPassword))
		authHeader := "Basic " + credentials

		requestBody := createReceivePackRequest()
		url := fmt.Sprintf("/git/%s/%s.git/git-receive-pack", owner.Username, repo.Name)
		req, err := http.NewRequest("POST", url, bytes.NewReader(requestBody))
		require.NoError(t, err)
		req.Header.Set("Content-Type", "application/x-git-receive-pack-request")
		req.Header.Set("Authorization", authHeader)
		req.Header.Set("User-Agent", "git/2.34.1")

		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusOK, w.Code)
		assert.Equal(t, "application/x-git-receive-pack-result", w.Header().Get("Content-Type"))
	})

	t.Run("MalformedBasicAuth", func(t *testing.T) {
		url := fmt.Sprintf("/git/%s/%s.git/info/refs?service=git-upload-pack", owner.Username, repo.Name)
		req, err := http.NewRequest("GET", url, nil)
		require.NoError(t, err)
		req.Header.Set("Authorization", "Basic invalid-base64!")

		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusUnauthorized, w.Code)
		assert.Equal(t, "Basic realm=\"Git Repository\"", w.Header().Get("WWW-Authenticate"))
	})

	t.Run("BasicAuthWithoutColon", func(t *testing.T) {
		// Create malformed credentials without colon
		credentials := base64.StdEncoding.EncodeToString([]byte("usernameonly"))
		authHeader := "Basic " + credentials

		url := fmt.Sprintf("/git/%s/%s.git/info/refs?service=git-upload-pack", owner.Username, repo.Name)
		req, err := http.NewRequest("GET", url, nil)
		require.NoError(t, err)
		req.Header.Set("Authorization", authHeader)

		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusUnauthorized, w.Code)
		assert.Equal(t, "Basic realm=\"Git Repository\"", w.Header().Get("WWW-Authenticate"))
	})
}

// setupGitHTTPRouterWithBasicAuth creates a router with GitAuthMiddleware for testing Basic Auth
func setupGitHTTPRouterWithBasicAuth() *gin.Engine {
	gin.SetMode(gin.TestMode)
	router := gin.New()

	// Add Git HTTP routes with Git-specific authentication middleware
	git := router.Group("/git")
	git.Use(middleware.GitAuthMiddleware())
	{
		git.GET("/:owner/:repo/info/refs", GitInfoRefs)
		git.POST("/:owner/:repo/git-upload-pack", GitUploadPack)
		git.POST("/:owner/:repo/git-receive-pack", GitReceivePack)
	}

	return router
}

// createTestRepository creates a test repository for a given user ID
func createTestRepository(t *testing.T, userID int) *models.Repository {
	repositoriesPath := os.Getenv("REPOSITORIES_PATH")
	require.NotEmpty(t, repositoriesPath, "REPOSITORIES_PATH should be set")

	repo := &models.Repository{
		Name:        "testrepo",
		Description: "Test repository for authentication",
		OwnerID:     userID,
		Path:        filepath.Join(repositoriesPath, fmt.Sprintf("%d", userID), "testrepo.git"),
	}

	// Create repository directory
	err := os.MkdirAll(repo.Path, 0755)
	require.NoError(t, err)

	// Initialize bare Git repository
	cmd := exec.Command("git", "init", "--bare", repo.Path)
	err = cmd.Run()
	require.NoError(t, err)

	// Insert repository into database
	query := `INSERT INTO repositories (name, description, owner_id, path, created_at) VALUES (?, ?, ?, ?, ?)`
	result, err := database.GetDB().Exec(query, repo.Name, repo.Description, repo.OwnerID, repo.Path, time.Now())
	require.NoError(t, err)

	id, err := result.LastInsertId()
	require.NoError(t, err)
	repo.ID = int(id)

	return repo
}
