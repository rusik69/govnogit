package handlers

import (
	"bytes"
	"compress/gzip"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"

	"github.com/rusik69/govnogit/backend/internal/middleware"

	"github.com/gin-gonic/gin"
)

// GitHTTPHandler handles Git HTTP protocol operations
type GitHTTPHandler struct {
	repositoryService *RepositoryService
}

// NewGitHTTPHandler creates a new Git HTTP handler
func NewGitHTTPHandler(repoService *RepositoryService) *GitHTTPHandler {
	return &GitHTTPHandler{
		repositoryService: repoService,
	}
}

// Global Git HTTP handler instance
var gitHTTPHandler *GitHTTPHandler

// InitGitHTTPHandler initializes the global Git HTTP handler
func InitGitHTTPHandler() {
	gitHTTPHandler = NewGitHTTPHandler(repoService)
}

// GitInfoRefs handles the info/refs endpoint for Git protocol negotiation
func GitInfoRefs(c *gin.Context) {
	// Extract repository information from URL path
	repoInfo, err := extractRepositoryInfo(c)
	if err != nil {
		gitHTTPHandler.sendGitErrorResponse(c, http.StatusBadRequest, "invalid_repository", err.Error())
		return
	}

	// Get service parameter (upload-pack or receive-pack)
	service := c.Query("service")
	if service == "" {
		// Dumb HTTP protocol (not supported)
		gitHTTPHandler.sendGitErrorResponse(c, http.StatusBadRequest, "unsupported_protocol", "Smart HTTP protocol required")
		return
	}

	// Validate service parameter
	if service != "git-upload-pack" && service != "git-receive-pack" {
		gitHTTPHandler.sendGitErrorResponse(c, http.StatusBadRequest, "invalid_service", "Invalid Git service: "+service)
		return
	}

	// Get user ID from context (may be 0 for anonymous users)
	userID, _ := middleware.GetUserID(c)

	// For receive-pack (push), require authentication and write access
	if service == "git-receive-pack" {
		if userID == 0 {
			gitHTTPHandler.sendAuthenticationRequired(c, "Authentication required for push operations")
			return
		}

		// Verify repository write access
		if !gitHTTPHandler.verifyRepositoryAccess(repoInfo, userID, "write") {
			gitHTTPHandler.sendAccessDenied(c, "Write access denied to repository")
			return
		}

		// Log push operation attempt
		gitHTTPHandler.logGitOperation(repoInfo, userID, "push-info-refs", true)
	} else {
		// For upload-pack (clone/fetch), check read access
		if !gitHTTPHandler.verifyRepositoryAccess(repoInfo, userID, "read") {
			// For private repositories, require authentication
			if userID == 0 {
				gitHTTPHandler.sendAuthenticationRequired(c, "Authentication required to access this repository")
			} else {
				gitHTTPHandler.sendAccessDenied(c, "Read access denied to repository")
			}
			return
		}

		// Log clone/fetch operation attempt
		gitHTTPHandler.logGitOperation(repoInfo, userID, "clone-info-refs", true)
	}

	// Execute git command to get refs
	repoPath := gitHTTPHandler.getRepositoryPath(repoInfo)
	if !gitHTTPHandler.isValidRepository(repoPath) {
		c.JSON(http.StatusNotFound, ErrorResponse{
			Error:   "repository_not_found",
			Message: "Repository not found or invalid",
			Code:    http.StatusNotFound,
		})
		return
	}

	// Execute git command
	cmd := exec.Command("git", service, "--stateless-rpc", "--advertise-refs", repoPath)
	cmd.Dir = repoPath

	output, err := cmd.Output()
	if err != nil {
		// For empty repositories, git commands might fail but we should still provide a valid response
		if service == "git-upload-pack" || service == "git-receive-pack" {
			// Create a minimal response for empty repositories
			response := gitHTTPHandler.formatSmartHTTPResponse(service, []byte{})
			c.Header("Content-Type", fmt.Sprintf("application/x-%s-advertisement", service))
			c.Header("Cache-Control", "no-cache")
			c.Data(http.StatusOK, fmt.Sprintf("application/x-%s-advertisement", service), response)
			return
		}

		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "git_command_failed",
			Message: "Failed to execute Git command: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	// Set appropriate headers for Git smart HTTP protocol
	c.Header("Content-Type", fmt.Sprintf("application/x-%s-advertisement", service))
	c.Header("Cache-Control", "no-cache")

	// Write packet-line formatted response
	response := gitHTTPHandler.formatSmartHTTPResponse(service, output)
	c.Data(http.StatusOK, fmt.Sprintf("application/x-%s-advertisement", service), response)
}

// GitUploadPack handles git-upload-pack requests (clone/fetch operations)
func GitUploadPack(c *gin.Context) {
	// Extract repository information from URL path
	repoInfo, err := extractRepositoryInfo(c)
	if err != nil {
		gitHTTPHandler.sendGitErrorResponse(c, http.StatusBadRequest, "invalid_repository", err.Error())
		return
	}

	// Get user ID from context (may be 0 for anonymous users)
	userID, _ := middleware.GetUserID(c)

	// Verify read access to repository
	if !gitHTTPHandler.verifyRepositoryAccess(repoInfo, userID, "read") {
		// For private repositories, require authentication
		if userID == 0 {
			gitHTTPHandler.sendAuthenticationRequired(c, "Authentication required to access this repository")
		} else {
			gitHTTPHandler.sendAccessDenied(c, "Read access denied to repository")
		}
		gitHTTPHandler.logGitOperation(repoInfo, userID, "clone", false)
		return
	}

	// Get repository path
	repoPath := gitHTTPHandler.getRepositoryPath(repoInfo)
	if !gitHTTPHandler.isValidRepository(repoPath) {
		c.JSON(http.StatusNotFound, ErrorResponse{
			Error:   "repository_not_found",
			Message: "Repository not found or invalid",
			Code:    http.StatusNotFound,
		})
		return
	}

	// Handle gzip compression if requested
	var requestBody io.Reader = c.Request.Body
	if c.GetHeader("Content-Encoding") == "gzip" {
		gzipReader, err := gzip.NewReader(c.Request.Body)
		if err != nil {
			c.JSON(http.StatusBadRequest, ErrorResponse{
				Error:   "invalid_compression",
				Message: "Failed to decompress request body",
				Code:    http.StatusBadRequest,
			})
			return
		}
		defer func() {
			if err := gzipReader.Close(); err != nil {
				fmt.Printf("Error closing gzip reader: %v\n", err)
			}
		}()
		requestBody = gzipReader
	}

	// Execute git-upload-pack command
	cmd := exec.Command("git", "upload-pack", "--stateless-rpc", repoPath)
	cmd.Dir = repoPath
	cmd.Stdin = requestBody

	// Set up output pipes
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "command_setup_failed",
			Message: "Failed to set up Git command",
			Code:    http.StatusInternalServerError,
		})
		return
	}

	stderr, err := cmd.StderrPipe()
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "command_setup_failed",
			Message: "Failed to set up Git command",
			Code:    http.StatusInternalServerError,
		})
		return
	}

	// Start the command
	if err := cmd.Start(); err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "command_start_failed",
			Message: "Failed to start Git command: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	// Set response headers
	c.Header("Content-Type", "application/x-git-upload-pack-result")
	c.Header("Cache-Control", "no-cache")

	// Read the output and send it as response
	output, err := io.ReadAll(stdout)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "read_output_failed",
			Message: "Failed to read Git command output",
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.Data(http.StatusOK, "application/x-git-upload-pack-result", output)

	// Wait for command to complete and check for errors
	if err := cmd.Wait(); err != nil {
		// Read stderr for error details
		stderrBytes, _ := io.ReadAll(stderr)
		fmt.Printf("Git upload-pack error: %v, stderr: %s\n", err, string(stderrBytes))
		gitHTTPHandler.logGitOperation(repoInfo, userID, "clone", false)
	} else {
		gitHTTPHandler.logGitOperation(repoInfo, userID, "clone", true)
	}
}

// GitReceivePack handles git-receive-pack requests (push operations)
func GitReceivePack(c *gin.Context) {
	// Extract repository information from URL path
	repoInfo, err := extractRepositoryInfo(c)
	if err != nil {
		gitHTTPHandler.sendGitErrorResponse(c, http.StatusBadRequest, "invalid_repository", err.Error())
		return
	}

	// Require authentication for push operations
	userID, exists := middleware.GetUserID(c)
	if !exists {
		gitHTTPHandler.sendAuthenticationRequired(c, "Authentication required for push operations")
		gitHTTPHandler.logGitOperation(repoInfo, 0, "push", false)
		return
	}

	// Verify write access to repository
	if !gitHTTPHandler.verifyRepositoryAccess(repoInfo, userID, "write") {
		gitHTTPHandler.sendAccessDenied(c, "Write access denied to repository")
		gitHTTPHandler.logGitOperation(repoInfo, userID, "push", false)
		return
	}

	// Get repository path
	repoPath := gitHTTPHandler.getRepositoryPath(repoInfo)
	if !gitHTTPHandler.isValidRepository(repoPath) {
		c.JSON(http.StatusNotFound, ErrorResponse{
			Error:   "repository_not_found",
			Message: "Repository not found or invalid",
			Code:    http.StatusNotFound,
		})
		return
	}

	// Handle gzip compression if requested
	var requestBody io.Reader = c.Request.Body
	if c.GetHeader("Content-Encoding") == "gzip" {
		gzipReader, err := gzip.NewReader(c.Request.Body)
		if err != nil {
			c.JSON(http.StatusBadRequest, ErrorResponse{
				Error:   "invalid_compression",
				Message: "Failed to decompress request body",
				Code:    http.StatusBadRequest,
			})
			return
		}
		defer func() {
			if err := gzipReader.Close(); err != nil {
				fmt.Printf("Error closing gzip reader: %v\n", err)
			}
		}()
		requestBody = gzipReader
	}

	// Execute git-receive-pack command
	cmd := exec.Command("git", "receive-pack", "--stateless-rpc", repoPath)
	cmd.Dir = repoPath
	cmd.Stdin = requestBody

	// Set up output pipes
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "command_setup_failed",
			Message: "Failed to set up Git command",
			Code:    http.StatusInternalServerError,
		})
		return
	}

	stderr, err := cmd.StderrPipe()
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "command_setup_failed",
			Message: "Failed to set up Git command",
			Code:    http.StatusInternalServerError,
		})
		return
	}

	// Start the command
	if err := cmd.Start(); err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "command_start_failed",
			Message: "Failed to start Git command: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	// Set response headers
	c.Header("Content-Type", "application/x-git-receive-pack-result")
	c.Header("Cache-Control", "no-cache")

	// Read the output and send it as response
	output, err := io.ReadAll(stdout)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "read_output_failed",
			Message: "Failed to read Git command output",
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.Data(http.StatusOK, "application/x-git-receive-pack-result", output)

	// Wait for command to complete and check for errors
	if err := cmd.Wait(); err != nil {
		// Read stderr for error details
		stderrBytes, _ := io.ReadAll(stderr)
		fmt.Printf("Git receive-pack error: %v, stderr: %s\n", err, string(stderrBytes))
		gitHTTPHandler.logGitOperation(repoInfo, userID, "push", false)
	} else {
		gitHTTPHandler.logGitOperation(repoInfo, userID, "push", true)
	}
}

// Helper functions

// RepositoryInfo contains parsed repository information from URL
type RepositoryInfo struct {
	Owner      string
	Repository string
}

// extractRepositoryInfo extracts repository information from the URL path
func extractRepositoryInfo(c *gin.Context) (*RepositoryInfo, error) {
	// Expected URL format: /git/{owner}/{repo}.git/...
	path := c.Request.URL.Path

	// Remove leading /git/ prefix
	path = strings.TrimPrefix(path, "/git/")

	// Split path components
	parts := strings.Split(path, "/")
	if len(parts) < 2 {
		return nil, fmt.Errorf("invalid repository path format")
	}

	owner := parts[0]
	repoWithExt := parts[1]

	// Remove .git extension if present
	repo := strings.TrimSuffix(repoWithExt, ".git")
	if repo == repoWithExt {
		return nil, fmt.Errorf("repository path must end with .git")
	}

	if owner == "" || repo == "" {
		return nil, fmt.Errorf("owner and repository name cannot be empty")
	}

	return &RepositoryInfo{
		Owner:      owner,
		Repository: repo,
	}, nil
}

// verifyRepositoryAccess verifies if a user has access to a repository
func (h *GitHTTPHandler) verifyRepositoryAccess(repoInfo *RepositoryInfo, userID int, accessType string) bool {
	// Get repository owner ID
	ownerID, err := h.getUserIDByUsername(repoInfo.Owner)
	if err != nil {
		return false
	}

	// Check if repository exists in database
	repository, err := h.repositoryService.getRepositoryByName(repoInfo.Repository, ownerID)
	if err != nil {
		return false
	}

	// Verify repository exists on filesystem
	if !h.isValidRepository(repository.Path) {
		return false
	}

	// Handle different access types
	switch accessType {
	case "read":
		// For read access:
		// 1. Repository owner always has read access
		// 2. For now, all authenticated users have read access (TODO: implement visibility settings)
		// 3. Anonymous users are denied access (private by default)
		if userID == 0 {
			// Anonymous access - deny for now (TODO: implement public repositories)
			return false
		}

		// Authenticated users have read access
		return true

	case "write":
		// For write access:
		// 1. Only repository owner has write access
		// 2. TODO: implement collaborators
		if userID == 0 {
			return false
		}

		// Check if user is the repository owner
		return userID == ownerID

	default:
		return false
	}
}

// getRepositoryPath constructs the full filesystem path for a repository
func (h *GitHTTPHandler) getRepositoryPath(repoInfo *RepositoryInfo) string {
	// Get user ID by username to match the repository service path structure
	userID, err := h.getUserIDByUsername(repoInfo.Owner)
	if err != nil {
		return ""
	}

	// Use the same path structure as the Git service
	return h.repositoryService.gitService.GetRepositoryPath(repoInfo.Repository, userID)
}

// isValidRepository checks if the path contains a valid Git repository
func (h *GitHTTPHandler) isValidRepository(repoPath string) bool {
	// Check if it's a bare repository
	if _, err := os.Stat(filepath.Join(repoPath, "HEAD")); err == nil {
		if _, err := os.Stat(filepath.Join(repoPath, "refs")); err == nil {
			return true
		}
	}
	return false
}

// getUsernameByID retrieves username by user ID
func (h *GitHTTPHandler) getUsernameByID(userID int) (string, error) {
	query := `SELECT username FROM users WHERE id = ?`

	var username string
	err := h.repositoryService.db.QueryRow(query, userID).Scan(&username)
	if err != nil {
		return "", err
	}

	return username, nil
}

// getUserIDByUsername retrieves user ID by username
func (h *GitHTTPHandler) getUserIDByUsername(username string) (int, error) {
	query := `SELECT id FROM users WHERE username = ?`

	var userID int
	err := h.repositoryService.db.QueryRow(query, username).Scan(&userID)
	if err != nil {
		return 0, err
	}

	return userID, nil
}

// formatSmartHTTPResponse formats the Git smart HTTP protocol response
func (h *GitHTTPHandler) formatSmartHTTPResponse(service string, gitOutput []byte) []byte {
	var response bytes.Buffer

	// Write service announcement packet
	serviceAnnouncement := fmt.Sprintf("# service=%s\n", service)
	h.writePacketLine(&response, serviceAnnouncement)

	// Write flush packet
	h.writeFlushPacket(&response)

	// Write git output
	response.Write(gitOutput)

	return response.Bytes()
}

// writePacketLine writes a Git packet-line formatted string
func (h *GitHTTPHandler) writePacketLine(w io.Writer, data string) {
	length := len(data) + 4
	if _, err := fmt.Fprintf(w, "%04x%s", length, data); err != nil {
		// Log error but continue - this is a utility function
		fmt.Printf("Error writing packet line: %v\n", err)
	}
}

// writeFlushPacket writes a Git flush packet (0000)
func (h *GitHTTPHandler) writeFlushPacket(w io.Writer) {
	if _, err := w.Write([]byte("0000")); err != nil {
		// Log error but continue - this is a utility function
		fmt.Printf("Error writing flush packet: %v\n", err)
	}
}

// logGitOperation logs Git operations for auditing
func (h *GitHTTPHandler) logGitOperation(repoInfo *RepositoryInfo, userID int, operation string, success bool) {
	username := "anonymous"
	if userID > 0 {
		if u, err := h.getUsernameByID(userID); err == nil {
			username = u
		}
	}

	status := "success"
	if !success {
		status = "failed"
	}

	fmt.Printf("Git operation: user=%s(%d), repo=%s/%s, operation=%s, status=%s\n",
		username, userID, repoInfo.Owner, repoInfo.Repository, operation, status)
}

// sendAuthenticationRequired sends a proper Git authentication required response
func (h *GitHTTPHandler) sendAuthenticationRequired(c *gin.Context, message string) {
	c.Header("WWW-Authenticate", "Basic realm=\"Git Repository\"")
	c.JSON(http.StatusUnauthorized, ErrorResponse{
		Error:   "authentication_required",
		Message: message,
		Code:    http.StatusUnauthorized,
	})
}

// sendAccessDenied sends a proper Git access denied response
func (h *GitHTTPHandler) sendAccessDenied(c *gin.Context, message string) {
	c.JSON(http.StatusForbidden, ErrorResponse{
		Error:   "access_denied",
		Message: message,
		Code:    http.StatusForbidden,
	})
}

// sendGitErrorResponse sends a standardized Git error response
func (h *GitHTTPHandler) sendGitErrorResponse(c *gin.Context, statusCode int, errorType, message string) {
	c.JSON(statusCode, ErrorResponse{
		Error:   errorType,
		Message: message,
		Code:    statusCode,
	})
}
