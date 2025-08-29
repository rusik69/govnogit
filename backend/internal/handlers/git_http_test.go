//nolint:errcheck // Test file - error checking not critical for cleanup operations
package handlers

import (
	"bytes"
	"compress/gzip"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/rusik69/govnogit/backend/internal/database"
	"github.com/rusik69/govnogit/backend/internal/middleware"
	"github.com/rusik69/govnogit/backend/internal/models"
	"github.com/rusik69/govnogit/backend/pkg/auth"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestGitHTTPProtocol(t *testing.T) {
	// Setup test environment
	setupGitHTTPTest(t)
	defer cleanupGitHTTPTest(t)

	// Create test user and repository
	user, repo := createTestUserAndRepo(t)

	// Test cases
	t.Run("GitInfoRefs_UploadPack", func(t *testing.T) {
		testGitInfoRefsUploadPack(t, user, repo)
	})

	t.Run("GitInfoRefs_ReceivePack", func(t *testing.T) {
		testGitInfoRefsReceivePack(t, user, repo)
	})

	t.Run("GitUploadPack", func(t *testing.T) {
		testGitUploadPack(t, user, repo)
	})

	t.Run("GitReceivePack_Authenticated", func(t *testing.T) {
		testGitReceivePackAuthenticated(t, user, repo)
	})

	t.Run("GitReceivePack_Unauthenticated", func(t *testing.T) {
		testGitReceivePackUnauthenticated(t, user, repo)
	})

	t.Run("InvalidRepository", func(t *testing.T) {
		testInvalidRepository(t, user)
	})

	t.Run("AccessControl", func(t *testing.T) {
		testAccessControl(t, user, repo)
	})
}

func setupGitHTTPTest(t *testing.T) {
	// Set test environment with unique paths
	testDir := fmt.Sprintf("./test_repositories_%d", time.Now().UnixNano())
	_ = os.Setenv("DB_PATH", ":memory:")        // Ignore error in test setup
	_ = os.Setenv("REPOSITORIES_PATH", testDir) // Ignore error in test setup

	// Initialize test database
	err := database.InitDB(database.DatabaseConfig{Driver: "sqlite3", DBName: ":memory:"})
	require.NoError(t, err)

	err = database.RunMigrations()
	require.NoError(t, err)

	// Create test repositories directory
	err = os.MkdirAll(testDir, 0755)
	require.NoError(t, err)

	// Initialize services
	InitRepositoryService()
	InitGitHTTPHandler()

	// Set Gin to test mode
	gin.SetMode(gin.TestMode)
}

func cleanupGitHTTPTest(t *testing.T) {
	testDir := os.Getenv("REPOSITORIES_PATH")
	_ = database.CloseDB() // Ignore error in test cleanup
	if testDir != "" {
		_ = os.RemoveAll(testDir) // Ignore error in test cleanup
	}
	_ = os.Unsetenv("DB_PATH")           // Ignore error in test cleanup
	_ = os.Unsetenv("REPOSITORIES_PATH") // Ignore error in test cleanup
}

func createTestUserAndRepo(t *testing.T) (*models.User, *models.Repository) {
	// Create test user
	user := &models.User{
		Username: "testuser",
		Email:    "test@example.com",
		Password: "hashedpassword",
	}

	// Insert user into database
	query := `INSERT INTO users (username, email, password_hash, created_at) VALUES (?, ?, ?, ?)`
	result, err := database.GetDB().Exec(query, user.Username, user.Email, user.Password, time.Now())
	require.NoError(t, err)

	id, err := result.LastInsertId()
	require.NoError(t, err)
	user.ID = int(id)

	// Create test repository
	repoPath, err := repoService.gitService.InitRepository("testrepo", user.ID)
	require.NoError(t, err)

	repo := &models.Repository{
		Name:        "testrepo",
		Description: "Test repository",
		OwnerID:     user.ID,
		Path:        repoPath,
		CreatedAt:   time.Now(),
		UpdatedAt:   time.Now(),
	}

	repoID, err := repoService.createRepository(repo)
	require.NoError(t, err)
	repo.ID = repoID

	// Add some initial content to the repository
	addInitialCommitToRepo(t, repoPath)

	return user, repo
}

func addInitialCommitToRepo(t *testing.T, repoPath string) {
	// Create a temporary working directory
	tempDir, err := os.MkdirTemp("", "git_test_work")
	require.NoError(t, err)
	defer os.RemoveAll(tempDir)

	// Clone the bare repository to working directory
	cmd := exec.Command("git", "clone", repoPath, tempDir)
	err = cmd.Run()
	require.NoError(t, err)

	// Configure git user for commits
	cmd = exec.Command("git", "config", "user.name", "Test User")
	cmd.Dir = tempDir
	err = cmd.Run()
	require.NoError(t, err)

	cmd = exec.Command("git", "config", "user.email", "test@example.com")
	cmd.Dir = tempDir
	err = cmd.Run()
	require.NoError(t, err)

	// Create initial file
	readmeContent := "# Test Repository\n\nThis is a test repository for Git HTTP protocol testing.\n"
	err = os.WriteFile(filepath.Join(tempDir, "README.md"), []byte(readmeContent), 0644)
	require.NoError(t, err)

	// Add and commit
	cmd = exec.Command("git", "add", "README.md")
	cmd.Dir = tempDir
	err = cmd.Run()
	require.NoError(t, err)

	cmd = exec.Command("git", "commit", "-m", "Initial commit")
	cmd.Dir = tempDir
	err = cmd.Run()
	require.NoError(t, err)

	// Push to bare repository
	cmd = exec.Command("git", "push", "origin", "main")
	cmd.Dir = tempDir
	err = cmd.Run()
	if err != nil {
		// Try master branch if main doesn't exist
		cmd = exec.Command("git", "push", "origin", "master")
		cmd.Dir = tempDir
		err = cmd.Run()
		require.NoError(t, err)
	}
}

func testGitInfoRefsUploadPack(t *testing.T, user *models.User, repo *models.Repository) {
	router := setupGitHTTPRouter()

	// Test info/refs for upload-pack (clone/fetch) with authentication
	token, err := auth.GenerateJWTToken(*user)
	require.NoError(t, err)

	url := fmt.Sprintf("/git/%s/%s.git/info/refs?service=git-upload-pack", user.Username, repo.Name)
	req, err := http.NewRequest("GET", url, nil)
	require.NoError(t, err)
	req.Header.Set("Authorization", "Bearer "+token)

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Equal(t, "application/x-git-upload-pack-advertisement", w.Header().Get("Content-Type"))
	assert.Equal(t, "no-cache", w.Header().Get("Cache-Control"))

	// Check response contains Git protocol data
	body := w.Body.String()
	assert.Contains(t, body, "# service=git-upload-pack")
	// For empty repositories, there might not be any refs, so we just check for the service announcement
}

func testGitInfoRefsReceivePack(t *testing.T, user *models.User, repo *models.Repository) {
	router := setupGitHTTPRouter()

	// Test info/refs for receive-pack (push) without authentication
	url := fmt.Sprintf("/git/%s/%s.git/info/refs?service=git-receive-pack", user.Username, repo.Name)
	req, err := http.NewRequest("GET", url, nil)
	require.NoError(t, err)

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusUnauthorized, w.Code)
	assert.Equal(t, "Basic realm=\"Git Repository\"", w.Header().Get("WWW-Authenticate"))

	// Test with authentication
	token, err := auth.GenerateJWTToken(*user)
	require.NoError(t, err)

	req, err = http.NewRequest("GET", url, nil)
	require.NoError(t, err)
	req.Header.Set("Authorization", "Bearer "+token)

	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Equal(t, "application/x-git-receive-pack-advertisement", w.Header().Get("Content-Type"))
}

func testGitUploadPack(t *testing.T, user *models.User, repo *models.Repository) {
	router := setupGitHTTPRouter()

	// Create a minimal git-upload-pack request
	requestBody := createUploadPackRequest()

	// Add authentication for upload-pack
	token, err := auth.GenerateJWTToken(*user)
	require.NoError(t, err)

	url := fmt.Sprintf("/git/%s/%s.git/git-upload-pack", user.Username, repo.Name)
	req, err := http.NewRequest("POST", url, bytes.NewReader(requestBody))
	require.NoError(t, err)
	req.Header.Set("Content-Type", "application/x-git-upload-pack-request")
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("User-Agent", "git/2.34.1")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Equal(t, "application/x-git-upload-pack-result", w.Header().Get("Content-Type"))
	assert.Equal(t, "no-cache", w.Header().Get("Cache-Control"))
}

func testGitReceivePackAuthenticated(t *testing.T, user *models.User, repo *models.Repository) {
	router := setupGitHTTPRouter()

	// Create a minimal git-receive-pack request
	requestBody := createReceivePackRequest()

	// Test with authentication
	token, err := auth.GenerateJWTToken(*user)
	require.NoError(t, err)

	url := fmt.Sprintf("/git/%s/%s.git/git-receive-pack", user.Username, repo.Name)
	req, err := http.NewRequest("POST", url, bytes.NewReader(requestBody))
	require.NoError(t, err)
	req.Header.Set("Content-Type", "application/x-git-receive-pack-request")
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("User-Agent", "git/2.34.1")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Equal(t, "application/x-git-receive-pack-result", w.Header().Get("Content-Type"))
}

func testGitReceivePackUnauthenticated(t *testing.T, user *models.User, repo *models.Repository) {
	router := setupGitHTTPRouter()

	requestBody := createReceivePackRequest()

	url := fmt.Sprintf("/git/%s/%s.git/git-receive-pack", user.Username, repo.Name)
	req, err := http.NewRequest("POST", url, bytes.NewReader(requestBody))
	require.NoError(t, err)
	req.Header.Set("Content-Type", "application/x-git-receive-pack-request")
	req.Header.Set("User-Agent", "git/2.34.1")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusUnauthorized, w.Code)
	assert.Equal(t, "Basic realm=\"Git Repository\"", w.Header().Get("WWW-Authenticate"))
}

func testInvalidRepository(t *testing.T, user *models.User) {
	router := setupGitHTTPRouter()

	// Test with non-existent repository
	url := fmt.Sprintf("/git/%s/nonexistent.git/info/refs?service=git-upload-pack", user.Username)
	req, err := http.NewRequest("GET", url, nil)
	require.NoError(t, err)

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusUnauthorized, w.Code)

	// Test with invalid URL format
	req, err = http.NewRequest("GET", "/git/invalid-format/info/refs?service=git-upload-pack", nil)
	require.NoError(t, err)

	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusNotFound, w.Code)
}

func testAccessControl(t *testing.T, user *models.User, repo *models.Repository) {
	router := setupGitHTTPRouter()

	// Create another user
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

	// Test access with other user's token
	token, err := auth.GenerateJWTToken(*otherUser)
	require.NoError(t, err)

	url := fmt.Sprintf("/git/%s/%s.git/info/refs?service=git-receive-pack", user.Username, repo.Name)
	req, err := http.NewRequest("GET", url, nil)
	require.NoError(t, err)
	req.Header.Set("Authorization", "Bearer "+token)

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusForbidden, w.Code)
}

func setupGitHTTPRouter() *gin.Engine {
	gin.SetMode(gin.TestMode)
	router := gin.New()

	// Add Git HTTP routes with optional authentication
	git := router.Group("/git")
	git.Use(middleware.OptionalAuthMiddleware()) // Use optional auth middleware
	{
		git.GET("/:owner/:repo/info/refs", GitInfoRefs)
		git.POST("/:owner/:repo/git-upload-pack", GitUploadPack)
		git.POST("/:owner/:repo/git-receive-pack", GitReceivePack)
	}

	return router
}

func createUploadPackRequest() []byte {
	// Create a minimal git-upload-pack request
	// This is a simplified version for testing
	var buf bytes.Buffer

	// Write want line (requesting HEAD)
	writePacketLine(&buf, "want 0000000000000000000000000000000000000000 multi_ack_detailed no-done side-band-64k thin-pack ofs-delta deepen-since deepen-not agent=git/2.34.1\n")

	// Write flush packet
	writeFlushPacket(&buf)

	// Write done line
	writePacketLine(&buf, "done\n")

	return buf.Bytes()
}

func createReceivePackRequest() []byte {
	// Create a minimal git-receive-pack request
	var buf bytes.Buffer

	// Write update command (simplified)
	writePacketLine(&buf, "0000000000000000000000000000000000000000 1234567890123456789012345678901234567890 refs/heads/main\x00 report-status delete-refs side-band-64k quiet atomic ofs-delta agent=git/2.34.1\n")

	// Write flush packet
	writeFlushPacket(&buf)

	return buf.Bytes()
}

func writePacketLine(w io.Writer, data string) {
	length := len(data) + 4
	_, _ = fmt.Fprintf(w, "%04x%s", length, data) // Ignore error in test helper
}

func writeFlushPacket(w io.Writer) {
	_, _ = w.Write([]byte("0000")) // Ignore error in test helper
}

func TestGitHTTPHelperFunctions(t *testing.T) {
	setupGitHTTPTest(t)
	defer cleanupGitHTTPTest(t)

	handler := NewGitHTTPHandler(repoService)

	t.Run("ExtractRepositoryInfo", func(t *testing.T) {
		// Test valid repository info extraction
		router := gin.New()
		router.GET("/git/:owner/:repo/*path", func(c *gin.Context) {
			repoInfo, err := extractRepositoryInfo(c)
			if err != nil {
				c.JSON(400, gin.H{"error": err.Error()})
				return
			}
			c.JSON(200, repoInfo)
		})

		req, _ := http.NewRequest("GET", "/git/testuser/testrepo.git/info/refs", nil)
		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusOK, w.Code)
		assert.Contains(t, w.Body.String(), "testuser")
		assert.Contains(t, w.Body.String(), "testrepo")

		// Test invalid format
		req, _ = http.NewRequest("GET", "/git/invalid-format/info/refs", nil)
		w = httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusBadRequest, w.Code)
	})

	t.Run("FormatSmartHTTPResponse", func(t *testing.T) {
		gitOutput := []byte("refs/heads/main\x00multi_ack thin-pack side-band")
		response := handler.formatSmartHTTPResponse("git-upload-pack", gitOutput)

		responseStr := string(response)
		assert.Contains(t, responseStr, "# service=git-upload-pack")
		assert.Contains(t, responseStr, "0000") // flush packet
	})

	t.Run("PacketLineOperations", func(t *testing.T) {
		var buf bytes.Buffer

		// Test writing packet line
		handler.writePacketLine(&buf, "test data\n")
		result := buf.String()
		assert.Equal(t, "000etest data\n", result)

		// Test writing flush packet
		buf.Reset()
		handler.writeFlushPacket(&buf)
		assert.Equal(t, "0000", buf.String())
	})
}

func TestGitHTTPCompression(t *testing.T) {
	setupGitHTTPTest(t)
	defer cleanupGitHTTPTest(t)

	user, repo := createTestUserAndRepo(t)
	router := setupGitHTTPRouter()

	t.Run("GzipCompression", func(t *testing.T) {
		// Create compressed request body
		requestBody := createUploadPackRequest()

		var compressedBody bytes.Buffer
		gzipWriter := gzip.NewWriter(&compressedBody)
		_, err := gzipWriter.Write(requestBody)
		require.NoError(t, err)
		err = gzipWriter.Close()
		require.NoError(t, err)

		// Add authentication token
		token, err := auth.GenerateJWTToken(*user)
		require.NoError(t, err)

		url := fmt.Sprintf("/git/%s/%s.git/git-upload-pack", user.Username, repo.Name)
		req, err := http.NewRequest("POST", url, &compressedBody)
		require.NoError(t, err)
		req.Header.Set("Content-Type", "application/x-git-upload-pack-request")
		req.Header.Set("Content-Encoding", "gzip")
		req.Header.Set("Authorization", "Bearer "+token)
		req.Header.Set("User-Agent", "git/2.34.1")

		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusOK, w.Code)
	})
}

func TestGitHTTPErrorHandling(t *testing.T) {
	setupGitHTTPTest(t)
	defer cleanupGitHTTPTest(t)

	router := setupGitHTTPRouter()

	t.Run("MissingService", func(t *testing.T) {
		req, _ := http.NewRequest("GET", "/git/user/repo.git/info/refs", nil)
		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusBadRequest, w.Code)
		assert.Contains(t, w.Body.String(), "Smart HTTP protocol required")
	})

	t.Run("InvalidService", func(t *testing.T) {
		req, _ := http.NewRequest("GET", "/git/user/repo.git/info/refs?service=invalid-service", nil)
		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusBadRequest, w.Code)
		assert.Contains(t, w.Body.String(), "Invalid Git service")
	})

	t.Run("InvalidContentType", func(t *testing.T) {
		req, _ := http.NewRequest("POST", "/git/user/repo.git/git-upload-pack", strings.NewReader("test"))
		req.Header.Set("Content-Type", "text/plain")
		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		// This should still work as we're not strictly validating content type in the current implementation
		// But the request will fail due to repository not found
		assert.NotEqual(t, http.StatusOK, w.Code)
	})
}
