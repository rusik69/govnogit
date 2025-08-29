package handlers

import (
	"database/sql"
	"fmt"
	"log"
	"net/http"
	"os"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/rusik69/govnogit/backend/internal/database"
	"github.com/rusik69/govnogit/backend/internal/middleware"
	"github.com/rusik69/govnogit/backend/internal/models"
	"github.com/rusik69/govnogit/backend/internal/services"

	"github.com/gin-gonic/gin"
)

// RepositoryService handles repository operations
type RepositoryService struct {
	db         *sql.DB
	gitService *services.GitService
}

// NewRepositoryService creates a new repository service
func NewRepositoryService(db *sql.DB, gitService *services.GitService) *RepositoryService {
	return &RepositoryService{
		db:         db,
		gitService: gitService,
	}
}

// CreateRepositoryRequest represents the request body for creating a repository
type CreateRepositoryRequest struct {
	Name         string                  `json:"name" binding:"required"`
	Description  string                  `json:"description"`
	OwnerType    models.OwnerType        `json:"owner_type"`
	OwnerID      *int                    `json:"owner_id"`
	Visibility   string                  `json:"visibility"`
	IsPrivate    bool                    `json:"is_private"`
}

// CreateRepositoryResponse represents the response for creating a repository
type CreateRepositoryResponse struct {
	Repository models.Repository `json:"repository"`
	Message    string            `json:"message"`
}

// ListRepositoriesResponse represents the response for listing repositories
type ListRepositoriesResponse struct {
	Repositories []models.Repository `json:"repositories"`
	Count        int                 `json:"count"`
}

// TransferRepositoryRequest represents the request body for transferring repository ownership
type TransferRepositoryRequest struct {
	OwnerType models.OwnerType `json:"owner_type" binding:"required"`
	OwnerID   int              `json:"owner_id" binding:"required"`
}

// RepositoryStatsResponse represents repository statistics
type RepositoryStatsResponse struct {
	TotalRepositories      int `json:"total_repositories"`
	UserRepositories       int `json:"user_repositories"`
	OrganizationRepositories int `json:"organization_repositories"`
	PublicRepositories     int `json:"public_repositories"`
	PrivateRepositories    int `json:"private_repositories"`
}

// ErrorResponse represents an error response
type ErrorResponse struct {
	Error   string `json:"error"`
	Message string `json:"message"`
	Code    int    `json:"code"`
}

// SearchRepositoriesRequest represents the request to search repositories
type SearchRepositoriesRequest struct {
	Query         string               `form:"query"`
	OwnerType     models.OwnerType     `form:"owner_type"`
	OwnerID       *int                 `form:"owner_id"`
	Visibility    string               `form:"visibility"`
	IsPrivate     *bool                `form:"is_private"`
	IsArchived    *bool                `form:"is_archived"`
	Language      string               `form:"language"`
	CreatedAfter  string               `form:"created_after"`
	CreatedBefore string               `form:"created_before"`
	UpdatedAfter  string               `form:"updated_after"`
	UpdatedBefore string               `form:"updated_before"`
	MinSize       *int64               `form:"min_size"`
	MaxSize       *int64               `form:"max_size"`
	SortBy        string               `form:"sort_by"`
	SortOrder     string               `form:"sort_order"`
	Limit         int                  `form:"limit"`
	Offset        int                  `form:"offset"`
}

// Global repository service instance
var repoService *RepositoryService

// InitRepositoryService initializes the global repository service
func InitRepositoryService() {
	// Get repositories path from environment or use default
	repositoriesPath := os.Getenv("REPOSITORIES_PATH")
	if repositoriesPath == "" {
		repositoriesPath = "./repositories"
	}

	// Create repositories directory if it doesn't exist
	if err := os.MkdirAll(repositoriesPath, 0755); err != nil {
		panic(fmt.Sprintf("Failed to create repositories directory: %v", err))
	}

	gitService := services.NewGitService(repositoriesPath)
	repoService = NewRepositoryService(database.GetDB(), gitService)
}

// CreateRepository handles repository creation
func CreateRepository(c *gin.Context) {
	var req CreateRepositoryRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_request",
			Message: "Invalid request body: " + err.Error(),
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get user ID from middleware
	userID, exists := middleware.GetUserID(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, ErrorResponse{
			Error:   "unauthorized",
			Message: "User not authenticated",
			Code:    http.StatusUnauthorized,
		})
		return
	}

	// Validate repository name
	if err := validateRepositoryName(req.Name); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_name",
			Message: err.Error(),
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Set default values if not provided
	ownerType := req.OwnerType
	ownerID := userID
	visibility := req.Visibility

	if ownerType == "" {
		ownerType = models.OwnerTypeUser
	}

	if req.OwnerID != nil && ownerType == models.OwnerTypeOrganization {
		ownerID = *req.OwnerID
		
		// Check if user can create repositories in this organization
		permService := services.NewPermissionService()
		canCreate, err := permService.CanCreateRepositoryInOrganization(userID, ownerID)
		if err != nil || !canCreate {
			c.JSON(http.StatusForbidden, ErrorResponse{
				Error:   "insufficient_permissions",
				Message: "You don't have permission to create repositories in this organization",
				Code:    http.StatusForbidden,
			})
			return
		}
	}

	if visibility == "" {
		if req.IsPrivate {
			visibility = "private"
		} else {
			visibility = "public"
		}
	}

	// Check if repository already exists for this owner
	exists, err := repoService.repositoryExistsForOwner(req.Name, ownerID, ownerType)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "database_error",
			Message: "Failed to check repository existence",
			Code:    http.StatusInternalServerError,
		})
		return
	}

	if exists {
		c.JSON(http.StatusConflict, ErrorResponse{
			Error:   "repository_exists",
			Message: "Repository with this name already exists for this owner",
			Code:    http.StatusConflict,
		})
		return
	}

	// Initialize Git repository with owner context
	var repoPath string
	if ownerType == models.OwnerTypeOrganization {
		repoPath, err = repoService.gitService.InitRepositoryForOrganization(req.Name, ownerID)
	} else {
		repoPath, err = repoService.gitService.InitRepository(req.Name, ownerID)
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "git_error",
			Message: "Failed to initialize Git repository: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	// Create repository record in database
	repository := models.Repository{
		Name:          req.Name,
		Description:   req.Description,
		OwnerID:       ownerID,
		OwnerType:     ownerType,
		Path:          repoPath,
		Visibility:    visibility,
		IsPrivate:     visibility == "private",
		DefaultBranch: "main",
		CreatedAt:     time.Now(),
		UpdatedAt:     time.Now(),
	}

	id, err := repoService.createRepository(&repository)
	if err != nil {
		// Clean up Git repository if database insert fails
		var cleanupErr error
		if ownerType == models.OwnerTypeOrganization {
			cleanupErr = repoService.gitService.DeleteRepositoryForOrganization(req.Name, ownerID)
		} else {
			cleanupErr = repoService.gitService.DeleteRepository(req.Name, ownerID)
		}
		if cleanupErr != nil {
			fmt.Printf("Failed to cleanup repository after database error: %v\n", cleanupErr)
		}

		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "database_error",
			Message: "Failed to create repository record: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	repository.ID = id

	c.JSON(http.StatusCreated, CreateRepositoryResponse{
		Repository: repository,
		Message:    "Repository created successfully",
	})
}

// ListRepositories handles listing repositories for the authenticated user
func ListRepositories(c *gin.Context) {
	// Get user ID from middleware
	userID, exists := middleware.GetUserID(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, ErrorResponse{
			Error:   "unauthorized",
			Message: "User not authenticated",
			Code:    http.StatusUnauthorized,
		})
		return
	}

	// Get query parameters for filtering
	ownerType := c.Query("owner_type")
	ownerIDStr := c.Query("owner_id")
	visibility := c.Query("visibility")

	var repositories []models.Repository
	var err error

	if ownerType == string(models.OwnerTypeOrganization) && ownerIDStr != "" {
		// List repositories for a specific organization
		ownerID, parseErr := strconv.Atoi(ownerIDStr)
		if parseErr != nil {
			c.JSON(http.StatusBadRequest, ErrorResponse{
				Error:   "invalid_owner_id",
				Message: "Invalid owner ID",
				Code:    http.StatusBadRequest,
			})
			return
		}

		// Check if user has access to this organization (will be checked in listOrganizationRepositories)

		// Get organization repositories
		repositories, err = repoService.listOrganizationRepositories(ownerID, userID, visibility)
	} else {
		// List all accessible repositories for the user
		repositories, err = repoService.listAccessibleRepositories(userID, ownerType, visibility)
	}

	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "database_error",
			Message: "Failed to retrieve repositories",
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusOK, ListRepositoriesResponse{
		Repositories: repositories,
		Count:        len(repositories),
	})
}

// GetRepository handles retrieving a specific repository
func GetRepository(c *gin.Context) {
	// Get repository ID from URL parameter
	repoIDStr := c.Param("id")
	repoID, err := strconv.Atoi(repoIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_id",
			Message: "Invalid repository ID",
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get user ID from middleware
	userID, exists := middleware.GetUserID(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, ErrorResponse{
			Error:   "unauthorized",
			Message: "User not authenticated",
			Code:    http.StatusUnauthorized,
		})
		return
	}

	repository, err := repoService.getRepository(repoID, userID)
	if err != nil {
		if err == sql.ErrNoRows {
			c.JSON(http.StatusNotFound, ErrorResponse{
				Error:   "not_found",
				Message: "Repository not found",
				Code:    http.StatusNotFound,
			})
		} else {
			c.JSON(http.StatusInternalServerError, ErrorResponse{
				Error:   "database_error",
				Message: "Failed to retrieve repository",
				Code:    http.StatusInternalServerError,
			})
		}
		return
	}

	c.JSON(http.StatusOK, repository)
}

// UpdateRepository handles repository updates
func UpdateRepository(c *gin.Context) {
	// Get repository ID from URL parameter
	repoIDStr := c.Param("id")
	repoID, err := strconv.Atoi(repoIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_id",
			Message: "Invalid repository ID",
			Code:    http.StatusBadRequest,
		})
		return
	}

	var req struct {
		Description   *string `json:"description"`
		Visibility    *string `json:"visibility"`
		DefaultBranch *string `json:"default_branch"`
		IsArchived    *bool   `json:"is_archived"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_request",
			Message: "Invalid request body: " + err.Error(),
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get user ID from middleware
	userID, exists := middleware.GetUserID(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, ErrorResponse{
			Error:   "unauthorized",
			Message: "User not authenticated",
			Code:    http.StatusUnauthorized,
		})
		return
	}

	// Check if user can admin this repository
	permService := services.NewPermissionService()
	canAdmin, err := permService.CanAdminRepository(userID, repoID)
	if err != nil || !canAdmin {
		c.JSON(http.StatusForbidden, ErrorResponse{
			Error:   "insufficient_permissions",
			Message: "You don't have permission to update this repository",
			Code:    http.StatusForbidden,
		})
		return
	}

	// Update repository
	repository, err := repoService.updateRepository(repoID, req.Description, req.Visibility, req.DefaultBranch, req.IsArchived)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "database_error",
			Message: "Failed to update repository: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	// Log the update
	permService.LogAuditEvent(&userID, services.AuditActionRepositoryUpdate, &repoID, "repository", 
		fmt.Sprintf("Updated repository %s", repository.Name), 
		c.ClientIP(), c.GetHeader("User-Agent"))

	c.JSON(http.StatusOK, repository)
}

// DeleteRepository handles repository deletion
func DeleteRepository(c *gin.Context) {
	// Get repository ID from URL parameter
	repoIDStr := c.Param("id")
	repoID, err := strconv.Atoi(repoIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_id",
			Message: "Invalid repository ID",
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get user ID from middleware
	userID, exists := middleware.GetUserID(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, ErrorResponse{
			Error:   "unauthorized",
			Message: "User not authenticated",
			Code:    http.StatusUnauthorized,
		})
		return
	}

	// Check if user can admin this repository
	permService := services.NewPermissionService()
	canAdmin, err := permService.CanAdminRepository(userID, repoID)
	if err != nil || !canAdmin {
		c.JSON(http.StatusForbidden, ErrorResponse{
			Error:   "insufficient_permissions",
			Message: "You don't have permission to delete this repository",
			Code:    http.StatusForbidden,
		})
		return
	}

	// Get repository details
	repository, err := repoService.getRepositoryByID(repoID)
	if err != nil {
		if err == sql.ErrNoRows {
			c.JSON(http.StatusNotFound, ErrorResponse{
				Error:   "not_found",
				Message: "Repository not found",
				Code:    http.StatusNotFound,
			})
		} else {
			c.JSON(http.StatusInternalServerError, ErrorResponse{
				Error:   "database_error",
				Message: "Failed to retrieve repository",
				Code:    http.StatusInternalServerError,
			})
		}
		return
	}

	// Delete from filesystem first
	var deleteErr error
	if repository.OwnerType == models.OwnerTypeOrganization {
		deleteErr = repoService.gitService.DeleteRepositoryForOrganization(repository.Name, repository.OwnerID)
	} else {
		deleteErr = repoService.gitService.DeleteRepository(repository.Name, repository.OwnerID)
	}
	
	if deleteErr != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "filesystem_error",
			Message: "Failed to delete repository files: " + deleteErr.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	// Delete from database
	if err := repoService.deleteRepositoryByID(repoID); err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "database_error",
			Message: "Failed to delete repository record: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	// Log the deletion
	permService.LogAuditEvent(&userID, services.AuditActionRepositoryDelete, &repoID, "repository", 
		fmt.Sprintf("Deleted repository %s", repository.Name), 
		c.ClientIP(), c.GetHeader("User-Agent"))

	c.JSON(http.StatusOK, gin.H{
		"message": "Repository deleted successfully",
	})
}

// TransferRepository handles repository ownership transfer
func TransferRepository(c *gin.Context) {
	// Get repository ID from URL parameter
	repoIDStr := c.Param("id")
	repoID, err := strconv.Atoi(repoIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_id",
			Message: "Invalid repository ID",
			Code:    http.StatusBadRequest,
		})
		return
	}

	var req TransferRepositoryRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_request",
			Message: "Invalid request body: " + err.Error(),
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get user ID from middleware
	userID, exists := middleware.GetUserID(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, ErrorResponse{
			Error:   "unauthorized",
			Message: "User not authenticated",
			Code:    http.StatusUnauthorized,
		})
		return
	}

	// Check if user can transfer this repository
	permService := services.NewPermissionService()
	canTransfer, err := permService.CanTransferRepository(userID, repoID)
	if err != nil || !canTransfer {
		c.JSON(http.StatusForbidden, ErrorResponse{
			Error:   "insufficient_permissions",
			Message: "You don't have permission to transfer this repository",
			Code:    http.StatusForbidden,
		})
		return
	}

	// Validate the new owner
	if req.OwnerType == models.OwnerTypeOrganization {
		// Check if user can create repositories in the target organization
		canCreate, err := permService.CanCreateRepositoryInOrganization(userID, req.OwnerID)
		if err != nil || !canCreate {
			c.JSON(http.StatusForbidden, ErrorResponse{
				Error:   "insufficient_permissions",
				Message: "You don't have permission to transfer repositories to this organization",
				Code:    http.StatusForbidden,
			})
			return
		}
	} else if req.OwnerType == models.OwnerTypeUser {
		// For user transfers, ensure the target user exists and is active
		userService := services.NewUserService()
		targetUser, err := userService.GetUser(req.OwnerID)
		if err != nil || !targetUser.IsActive {
			c.JSON(http.StatusBadRequest, ErrorResponse{
				Error:   "invalid_target_user",
				Message: "Target user not found or inactive",
				Code:    http.StatusBadRequest,
			})
			return
		}
	}

	// Get current repository details
	repository, err := repoService.getRepositoryByID(repoID)
	if err != nil {
		c.JSON(http.StatusNotFound, ErrorResponse{
			Error:   "not_found",
			Message: "Repository not found",
			Code:    http.StatusNotFound,
		})
		return
	}

	// Check if repository name conflicts with new owner's repositories
	exists, err = repoService.repositoryExistsForOwner(repository.Name, req.OwnerID, req.OwnerType)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "database_error",
			Message: "Failed to check repository name conflicts",
			Code:    http.StatusInternalServerError,
		})
		return
	}

	if exists {
		c.JSON(http.StatusConflict, ErrorResponse{
			Error:   "name_conflict",
			Message: "A repository with this name already exists for the target owner",
			Code:    http.StatusConflict,
		})
		return
	}

	// Transfer the repository
	err = repoService.transferRepository(repoID, req.OwnerType, req.OwnerID, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "transfer_failed",
			Message: "Failed to transfer repository: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	// Log the transfer
	permService.LogAuditEvent(&userID, services.AuditActionRepositoryTransfer, &repoID, "repository", 
		fmt.Sprintf("Transferred repository %s to %s:%d", repository.Name, req.OwnerType, req.OwnerID), 
		c.ClientIP(), c.GetHeader("User-Agent"))

	c.JSON(http.StatusOK, gin.H{
		"message": "Repository transferred successfully",
	})
}

// GetRepositoryStats handles retrieving repository statistics
func GetRepositoryStats(c *gin.Context) {
	// Get user ID from middleware
	userID, exists := middleware.GetUserID(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, ErrorResponse{
			Error:   "unauthorized",
			Message: "User not authenticated",
			Code:    http.StatusUnauthorized,
		})
		return
	}

	// Get query parameters
	ownerType := c.Query("owner_type")
	ownerIDStr := c.Query("owner_id")

	var stats RepositoryStatsResponse
	var err error

	if ownerType == string(models.OwnerTypeOrganization) && ownerIDStr != "" {
		// Get organization repository stats
		ownerID, parseErr := strconv.Atoi(ownerIDStr)
		if parseErr != nil {
			c.JSON(http.StatusBadRequest, ErrorResponse{
				Error:   "invalid_owner_id",
				Message: "Invalid owner ID",
				Code:    http.StatusBadRequest,
			})
			return
		}

		stats, err = repoService.getOrganizationRepositoryStats(ownerID, userID)
	} else {
		// Get user repository stats
		stats, err = repoService.getUserRepositoryStats(userID)
	}

	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "database_error",
			Message: "Failed to retrieve repository statistics",
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusOK, stats)
}

// SearchRepositories handles searching repositories with advanced filtering
func SearchRepositories(c *gin.Context) {
	// Get user ID from middleware
	userID, exists := middleware.GetUserID(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, ErrorResponse{
			Error:   "unauthorized",
			Message: "User not authenticated",
			Code:    http.StatusUnauthorized,
		})
		return
	}

	// Parse search parameters
	var req SearchRepositoriesRequest
	if err := c.ShouldBindQuery(&req); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_request",
			Message: "Invalid search parameters: " + err.Error(),
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Set default pagination
	if req.Limit <= 0 || req.Limit > 100 {
		req.Limit = 20
	}
	if req.Offset < 0 {
		req.Offset = 0
	}

	// Parse date filters
	filters := RepositorySearchFilters{
		Query:      req.Query,
		OwnerType:  req.OwnerType,
		OwnerID:    req.OwnerID,
		Visibility: req.Visibility,
		IsPrivate:  req.IsPrivate,
		IsArchived: req.IsArchived,
		Language:   req.Language,
		MinSize:    req.MinSize,
		MaxSize:    req.MaxSize,
		SortBy:     req.SortBy,
		SortOrder:  req.SortOrder,
	}

	// Parse date strings to time.Time
	if req.CreatedAfter != "" {
		if t, err := time.Parse("2006-01-02", req.CreatedAfter); err == nil {
			filters.CreatedAfter = &t
		}
	}
	if req.CreatedBefore != "" {
		if t, err := time.Parse("2006-01-02", req.CreatedBefore); err == nil {
			filters.CreatedBefore = &t
		}
	}
	if req.UpdatedAfter != "" {
		if t, err := time.Parse("2006-01-02", req.UpdatedAfter); err == nil {
			filters.UpdatedAfter = &t
		}
	}
	if req.UpdatedBefore != "" {
		if t, err := time.Parse("2006-01-02", req.UpdatedBefore); err == nil {
			filters.UpdatedBefore = &t
		}
	}

	// Search repositories with advanced filters
	result, err := repoService.searchRepositories(userID, filters, req.Limit, req.Offset)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "search_failed",
			Message: "Failed to search repositories: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusOK, result)
}

// validateRepositoryName validates repository name according to requirements
func validateRepositoryName(name string) error {
	if name == "" {
		return fmt.Errorf("repository name cannot be empty")
	}

	// Check length (reasonable limits)
	if len(name) > 100 {
		return fmt.Errorf("repository name too long (max 100 characters)")
	}

	// Allow alphanumeric characters, hyphens, underscores, and dots
	validName := regexp.MustCompile(`^[a-zA-Z0-9._-]+$`)
	if !validName.MatchString(name) {
		return fmt.Errorf("repository name can only contain alphanumeric characters, dots, hyphens, and underscores")
	}

	// Prevent names that could cause issues
	reservedNames := []string{".", "..", ".git", "git", "www", "ftp", "mail", "admin", "root"}
	lowerName := strings.ToLower(name)
	for _, reserved := range reservedNames {
		if lowerName == reserved {
			return fmt.Errorf("repository name '%s' is reserved", name)
		}
	}

	return nil
}

// Database operations

// createRepository creates a new repository record in the database
func (rs *RepositoryService) createRepository(repo *models.Repository) (int, error) {
	query := `
		INSERT INTO repositories (name, description, owner_id, owner_type, path, visibility, is_private, default_branch, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`

	result, err := rs.db.Exec(query, repo.Name, repo.Description, repo.OwnerID, repo.OwnerType, repo.Path, 
		repo.Visibility, repo.IsPrivate, repo.DefaultBranch, repo.CreatedAt, repo.UpdatedAt)
	if err != nil {
		return 0, err
	}

	id, err := result.LastInsertId()
	if err != nil {
		return 0, err
	}

	return int(id), nil
}

// RepositorySearchFilters represents advanced search filters for repositories
type RepositorySearchFilters struct {
	Query       string               `json:"query"`
	OwnerType   models.OwnerType     `json:"owner_type"`
	OwnerID     *int                 `json:"owner_id"`
	Visibility  string               `json:"visibility"`
	IsPrivate   *bool                `json:"is_private"`
	IsArchived  *bool                `json:"is_archived"`
	Language    string               `json:"language"`
	CreatedAfter *time.Time          `json:"created_after"`
	CreatedBefore *time.Time         `json:"created_before"`
	UpdatedAfter *time.Time          `json:"updated_after"`
	UpdatedBefore *time.Time         `json:"updated_before"`
	MinSize     *int64               `json:"min_size"`
	MaxSize     *int64               `json:"max_size"`
	SortBy      string               `json:"sort_by"`
	SortOrder   string               `json:"sort_order"`
}

// RepositorySearchResult represents search results with pagination
type RepositorySearchResult struct {
	Repositories []models.Repository `json:"repositories"`
	Total        int                 `json:"total"`
	Page         int                 `json:"page"`
	PageSize     int                 `json:"page_size"`
	TotalPages   int                 `json:"total_pages"`
}

// searchRepositories searches for repositories with advanced filtering
func (rs *RepositoryService) searchRepositories(userID int, filters RepositorySearchFilters, limit, offset int) (*RepositorySearchResult, error) {
	// Build WHERE clause based on filters and user permissions
	whereConditions := []string{}
	args := []interface{}{}
	argIndex := 1

	// Add user access conditions
	accessConditions := []string{}
	
	// User can see their own repositories
	accessConditions = append(accessConditions, fmt.Sprintf("(r.owner_type = 'user' AND r.owner_id = $%d)", argIndex))
	args = append(args, userID)
	argIndex++

	// User can see organization repositories they're a member of
	accessConditions = append(accessConditions, fmt.Sprintf("(r.owner_type = 'organization' AND EXISTS (SELECT 1 FROM organization_members WHERE organization_id = r.owner_id AND user_id = $%d))", argIndex))
	args = append(args, userID)
	argIndex++

	// User can see public repositories
	accessConditions = append(accessConditions, "r.visibility = 'public'")

	// Check if user is admin/root for full access
	var userRole string
	err := rs.db.QueryRow("SELECT role FROM users WHERE id = $1", userID).Scan(&userRole)
	if err == nil && (userRole == "root" || userRole == "admin") {
		accessConditions = append(accessConditions, "1=1") // Admin can see all
	}

	whereConditions = append(whereConditions, "("+strings.Join(accessConditions, " OR ")+")")

	// Apply search filters
	if filters.Query != "" {
		likeOperator := "LIKE"
		if database.GetDriverName() == "postgres" {
			likeOperator = "ILIKE"
		}
		whereConditions = append(whereConditions, fmt.Sprintf("(r.name %s $%d OR r.description %s $%d)", likeOperator, argIndex, likeOperator, argIndex))
		args = append(args, "%"+filters.Query+"%")
		argIndex++
	}

	if filters.OwnerType != "" {
		whereConditions = append(whereConditions, fmt.Sprintf("r.owner_type = $%d", argIndex))
		args = append(args, filters.OwnerType)
		argIndex++
	}

	if filters.OwnerID != nil {
		whereConditions = append(whereConditions, fmt.Sprintf("r.owner_id = $%d", argIndex))
		args = append(args, *filters.OwnerID)
		argIndex++
	}

	if filters.Visibility != "" {
		whereConditions = append(whereConditions, fmt.Sprintf("r.visibility = $%d", argIndex))
		args = append(args, filters.Visibility)
		argIndex++
	}

	if filters.IsPrivate != nil {
		whereConditions = append(whereConditions, fmt.Sprintf("r.is_private = $%d", argIndex))
		args = append(args, *filters.IsPrivate)
		argIndex++
	}

	if filters.IsArchived != nil {
		whereConditions = append(whereConditions, fmt.Sprintf("r.is_archived = $%d", argIndex))
		args = append(args, *filters.IsArchived)
		argIndex++
	}

	if filters.CreatedAfter != nil {
		whereConditions = append(whereConditions, fmt.Sprintf("r.created_at >= $%d", argIndex))
		args = append(args, *filters.CreatedAfter)
		argIndex++
	}

	if filters.CreatedBefore != nil {
		whereConditions = append(whereConditions, fmt.Sprintf("r.created_at <= $%d", argIndex))
		args = append(args, *filters.CreatedBefore)
		argIndex++
	}

	if filters.UpdatedAfter != nil {
		whereConditions = append(whereConditions, fmt.Sprintf("r.updated_at >= $%d", argIndex))
		args = append(args, *filters.UpdatedAfter)
		argIndex++
	}

	if filters.UpdatedBefore != nil {
		whereConditions = append(whereConditions, fmt.Sprintf("r.updated_at <= $%d", argIndex))
		args = append(args, *filters.UpdatedBefore)
		argIndex++
	}

	if filters.MinSize != nil {
		whereConditions = append(whereConditions, fmt.Sprintf("r.size >= $%d", argIndex))
		args = append(args, *filters.MinSize)
		argIndex++
	}

	if filters.MaxSize != nil {
		whereConditions = append(whereConditions, fmt.Sprintf("r.size <= $%d", argIndex))
		args = append(args, *filters.MaxSize)
		argIndex++
	}

	whereClause := "WHERE " + strings.Join(whereConditions, " AND ")

	// Build ORDER BY clause
	orderBy := "ORDER BY r.updated_at DESC"
	if filters.SortBy != "" {
		validSortFields := map[string]string{
			"name":       "r.name",
			"created_at": "r.created_at",
			"updated_at": "r.updated_at",
			"size":       "r.size",
		}
		
		if sortField, valid := validSortFields[filters.SortBy]; valid {
			sortOrder := "ASC"
			if filters.SortOrder == "DESC" || filters.SortOrder == "desc" {
				sortOrder = "DESC"
			}
			orderBy = fmt.Sprintf("ORDER BY %s %s", sortField, sortOrder)
		}
	}

	// Count total results
	countQuery := fmt.Sprintf(`
		SELECT COUNT(*) 
		FROM repositories r
		%s
	`, whereClause)

	var total int
	err = rs.db.QueryRow(countQuery, args...).Scan(&total)
	if err != nil {
		return nil, fmt.Errorf("failed to count repositories: %w", err)
	}

	// Get paginated results
	searchQuery := fmt.Sprintf(`
		SELECT r.id, r.name, r.description, r.owner_id, r.owner_type, r.path, r.visibility, 
		       r.is_private, r.is_archived, r.default_branch, r.size, r.stars_count, r.forks_count,
		       r.created_at, r.updated_at
		FROM repositories r
		%s
		%s
		LIMIT $%d OFFSET $%d
	`, whereClause, orderBy, argIndex, argIndex+1)

	args = append(args, limit, offset)
	rows, err := rs.db.Query(searchQuery, args...)
	if err != nil {
		return nil, fmt.Errorf("failed to search repositories: %w", err)
	}
	defer func() {
		if err := rows.Close(); err != nil {
			log.Printf("Error closing rows: %v", err)
		}
	}()

	var repositories []models.Repository
	for rows.Next() {
		var repo models.Repository
		err := rows.Scan(
			&repo.ID, &repo.Name, &repo.Description, &repo.OwnerID, &repo.OwnerType,
			&repo.Path, &repo.Visibility, &repo.IsPrivate, &repo.IsArchived,
			&repo.DefaultBranch, &repo.Size, &repo.StarsCount, &repo.ForksCount,
			&repo.CreatedAt, &repo.UpdatedAt,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to scan repository: %w", err)
		}
		repositories = append(repositories, repo)
	}

	pageSize := limit
	if pageSize <= 0 {
		pageSize = 20 // Default page size
	}
	page := (offset / pageSize) + 1
	totalPages := (total + pageSize - 1) / pageSize

	return &RepositorySearchResult{
		Repositories: repositories,
		Total:        total,
		Page:         page,
		PageSize:     pageSize,
		TotalPages:   totalPages,
	}, nil
}

// listAccessibleRepositories retrieves all repositories accessible to a user
func (rs *RepositoryService) listAccessibleRepositories(userID int, ownerType, visibility string) ([]models.Repository, error) {
	var query string
	var args []interface{}

	baseQuery := `
		SELECT DISTINCT r.id, r.name, r.description, r.owner_id, r.owner_type, r.path, 
		       r.visibility, r.is_private, r.default_branch, r.is_archived, r.size, 
		       r.stars_count, r.forks_count, r.created_at, r.updated_at
		FROM repositories r
		LEFT JOIN organization_members om ON r.owner_type = 'organization' AND r.owner_id = om.organization_id AND om.user_id = $1
		WHERE (
			-- User's own repositories
			(r.owner_type = 'user' AND r.owner_id = $2) OR
			-- Organization repositories where user is a member
			(r.owner_type = 'organization' AND om.user_id IS NOT NULL) OR
			-- Public repositories
			r.visibility = 'public'
		)
	`
	args = append(args, userID, userID)

	// Add filters
	argIndex := 3
	if ownerType != "" {
		baseQuery += fmt.Sprintf(" AND r.owner_type = $%d", argIndex)
		args = append(args, ownerType)
		argIndex++
	}

	if visibility != "" {
		baseQuery += fmt.Sprintf(" AND r.visibility = $%d", argIndex)
		args = append(args, visibility)
		argIndex++
	}

	query = baseQuery + " ORDER BY r.created_at DESC"

	rows, err := rs.db.Query(query, args...)
	if err != nil {
		return nil, err
	}
	defer func() {
		if err := rows.Close(); err != nil {
			fmt.Printf("Error closing database rows: %v\n", err)
		}
	}()

	var repositories []models.Repository
	for rows.Next() {
		var repo models.Repository
		err := rows.Scan(&repo.ID, &repo.Name, &repo.Description, &repo.OwnerID, &repo.OwnerType, 
			&repo.Path, &repo.Visibility, &repo.IsPrivate, &repo.DefaultBranch, &repo.IsArchived, 
			&repo.Size, &repo.StarsCount, &repo.ForksCount, &repo.CreatedAt, &repo.UpdatedAt)
		if err != nil {
			return nil, err
		}
		repositories = append(repositories, repo)
	}

	if err = rows.Err(); err != nil {
		return nil, err
	}

	return repositories, nil
}

// listOrganizationRepositories retrieves repositories for a specific organization
func (rs *RepositoryService) listOrganizationRepositories(orgID, userID int, visibility string) ([]models.Repository, error) {
	// First check if user has access to the organization
	var isMember bool
	err := rs.db.QueryRow(
		"SELECT EXISTS(SELECT 1 FROM organization_members WHERE organization_id = $1 AND user_id = $2)",
		orgID, userID,
	).Scan(&isMember)
	if err != nil {
		return nil, err
	}

	var query string
	var args []interface{}

	if isMember {
		// User is a member, can see all repositories
		query = `
			SELECT id, name, description, owner_id, owner_type, path, visibility, is_private, 
			       default_branch, is_archived, size, stars_count, forks_count, created_at, updated_at
			FROM repositories
			WHERE owner_type = 'organization' AND owner_id = $1
		`
		args = append(args, orgID)
	} else {
		// User is not a member, can only see public repositories
		query = `
			SELECT id, name, description, owner_id, owner_type, path, visibility, is_private, 
			       default_branch, is_archived, size, stars_count, forks_count, created_at, updated_at
			FROM repositories
			WHERE owner_type = 'organization' AND owner_id = $1 AND visibility = 'public'
		`
		args = append(args, orgID)
	}

	if visibility != "" {
		query += " AND visibility = $2"
		args = append(args, visibility)
	}

	query += " ORDER BY created_at DESC"

	rows, err := rs.db.Query(query, args...)
	if err != nil {
		return nil, err
	}
	defer func() {
		if err := rows.Close(); err != nil {
			fmt.Printf("Error closing database rows: %v\n", err)
		}
	}()

	var repositories []models.Repository
	for rows.Next() {
		var repo models.Repository
		err := rows.Scan(&repo.ID, &repo.Name, &repo.Description, &repo.OwnerID, &repo.OwnerType, 
			&repo.Path, &repo.Visibility, &repo.IsPrivate, &repo.DefaultBranch, &repo.IsArchived, 
			&repo.Size, &repo.StarsCount, &repo.ForksCount, &repo.CreatedAt, &repo.UpdatedAt)
		if err != nil {
			return nil, err
		}
		repositories = append(repositories, repo)
	}

	if err = rows.Err(); err != nil {
		return nil, err
	}

	return repositories, nil
}

// getRepository retrieves a specific repository by ID with permission check
func (rs *RepositoryService) getRepository(repoID, userID int) (*models.Repository, error) {
	// First get the repository
	repo, err := rs.getRepositoryByID(repoID)
	if err != nil {
		return nil, err
	}

	// Check if user has access to this repository
	permService := services.NewPermissionService()
	canAccess, err := permService.CanAccessRepository(userID, repoID)
	if err != nil {
		return nil, err
	}

	if !canAccess {
		return nil, sql.ErrNoRows // Return not found for unauthorized access
	}

	return repo, nil
}

// getRepositoryByID retrieves a repository by ID without permission check
func (rs *RepositoryService) getRepositoryByID(repoID int) (*models.Repository, error) {
	query := `
		SELECT id, name, description, owner_id, owner_type, path, visibility, is_private, 
		       default_branch, is_archived, size, stars_count, forks_count, created_at, updated_at
		FROM repositories
		WHERE id = ?
	`

	var repo models.Repository
	err := rs.db.QueryRow(query, repoID).Scan(
		&repo.ID, &repo.Name, &repo.Description, &repo.OwnerID, &repo.OwnerType, &repo.Path, 
		&repo.Visibility, &repo.IsPrivate, &repo.DefaultBranch, &repo.IsArchived, &repo.Size, 
		&repo.StarsCount, &repo.ForksCount, &repo.CreatedAt, &repo.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}

	return &repo, nil
}

// deleteRepository deletes a repository record from the database (legacy method)
func (rs *RepositoryService) deleteRepository(repoID, userID int) error {
	query := `DELETE FROM repositories WHERE id = ? AND owner_id = ? AND owner_type = 'user'`

	result, err := rs.db.Exec(query, repoID, userID)
	if err != nil {
		return err
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}

	if rowsAffected == 0 {
		return sql.ErrNoRows
	}

	return nil
}

// deleteRepositoryByID deletes a repository record from the database by ID only
func (rs *RepositoryService) deleteRepositoryByID(repoID int) error {
	query := `DELETE FROM repositories WHERE id = ?`

	result, err := rs.db.Exec(query, repoID)
	if err != nil {
		return err
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}

	if rowsAffected == 0 {
		return sql.ErrNoRows
	}

	return nil
}

// repositoryExistsForOwner checks if a repository with the given name exists for the owner
func (rs *RepositoryService) repositoryExistsForOwner(name string, ownerID int, ownerType models.OwnerType) (bool, error) {
	query := `SELECT COUNT(*) FROM repositories WHERE name = ? AND owner_id = ? AND owner_type = ?`

	var count int
	err := rs.db.QueryRow(query, name, ownerID, ownerType).Scan(&count)
	if err != nil {
		return false, err
	}

	return count > 0, nil
}

// getRepositoryByName retrieves a repository by name and owner
func (rs *RepositoryService) getRepositoryByName(name string, userID int) (*models.Repository, error) {
	query := `
		SELECT id, name, description, owner_id, owner_type, path, visibility, is_private, 
		       default_branch, is_archived, size, stars_count, forks_count, created_at, updated_at
		FROM repositories
		WHERE name = ? AND owner_id = ? AND owner_type = 'user'
	`

	var repo models.Repository
	err := rs.db.QueryRow(query, name, userID).Scan(
		&repo.ID, &repo.Name, &repo.Description, &repo.OwnerID, &repo.OwnerType, &repo.Path, 
		&repo.Visibility, &repo.IsPrivate, &repo.DefaultBranch, &repo.IsArchived, &repo.Size, 
		&repo.StarsCount, &repo.ForksCount, &repo.CreatedAt, &repo.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}

	return &repo, nil
}

// transferRepository transfers repository ownership
func (rs *RepositoryService) transferRepository(repoID int, newOwnerType models.OwnerType, newOwnerID, transferredBy int) error {
	query := `
		UPDATE repositories 
		SET owner_type = ?, owner_id = ?, updated_at = ?
		WHERE id = ?
	`
	_, err := rs.db.Exec(query, newOwnerType, newOwnerID, time.Now(), repoID)
	if err != nil {
		return fmt.Errorf("failed to transfer repository: %w", err)
	}

	return nil
}

// getUserRepositoryStats gets repository statistics for a user
func (rs *RepositoryService) getUserRepositoryStats(userID int) (RepositoryStatsResponse, error) {
	var stats RepositoryStatsResponse

	// Total repositories owned by user
	err := rs.db.QueryRow(
		"SELECT COUNT(*) FROM repositories WHERE owner_type = 'user' AND owner_id = ?",
		userID,
	).Scan(&stats.UserRepositories)
	if err != nil {
		return stats, err
	}

	// Organization repositories accessible to user
	err = rs.db.QueryRow(`
		SELECT COUNT(DISTINCT r.id) 
		FROM repositories r
		INNER JOIN organization_members om ON r.owner_id = om.organization_id
		WHERE r.owner_type = 'organization' AND om.user_id = ?
	`, userID).Scan(&stats.OrganizationRepositories)
	if err != nil {
		return stats, err
	}

	stats.TotalRepositories = stats.UserRepositories + stats.OrganizationRepositories

	// Public repositories accessible to user
	err = rs.db.QueryRow(`
		SELECT COUNT(DISTINCT r.id) 
		FROM repositories r
		LEFT JOIN organization_members om ON r.owner_type = 'organization' AND r.owner_id = om.organization_id AND om.user_id = ?
		WHERE r.visibility = 'public' AND (
			(r.owner_type = 'user' AND r.owner_id = ?) OR
			(r.owner_type = 'organization' AND om.user_id IS NOT NULL) OR
			r.visibility = 'public'
		)
	`, userID, userID).Scan(&stats.PublicRepositories)
	if err != nil {
		return stats, err
	}

	// Private repositories accessible to user
	err = rs.db.QueryRow(`
		SELECT COUNT(DISTINCT r.id) 
		FROM repositories r
		LEFT JOIN organization_members om ON r.owner_type = 'organization' AND r.owner_id = om.organization_id AND om.user_id = ?
		WHERE r.visibility = 'private' AND (
			(r.owner_type = 'user' AND r.owner_id = ?) OR
			(r.owner_type = 'organization' AND om.user_id IS NOT NULL)
		)
	`, userID, userID).Scan(&stats.PrivateRepositories)
	if err != nil {
		return stats, err
	}

	return stats, nil
}

// getOrganizationRepositoryStats gets repository statistics for an organization
func (rs *RepositoryService) getOrganizationRepositoryStats(orgID, userID int) (RepositoryStatsResponse, error) {
	var stats RepositoryStatsResponse

	// Check if user has access to the organization
	var isMember bool
	err := rs.db.QueryRow(
		"SELECT EXISTS(SELECT 1 FROM organization_members WHERE organization_id = ? AND user_id = ?)",
		orgID, userID,
	).Scan(&isMember)
	if err != nil {
		return stats, err
	}

	if !isMember {
		// User is not a member, only show public repository count
		err = rs.db.QueryRow(
			"SELECT COUNT(*) FROM repositories WHERE owner_type = 'organization' AND owner_id = ? AND visibility = 'public'",
			orgID,
		).Scan(&stats.PublicRepositories)
		if err != nil {
			return stats, err
		}
		stats.TotalRepositories = stats.PublicRepositories
		return stats, nil
	}

	// User is a member, show all statistics
	err = rs.db.QueryRow(
		"SELECT COUNT(*) FROM repositories WHERE owner_type = 'organization' AND owner_id = ?",
		orgID,
	).Scan(&stats.TotalRepositories)
	if err != nil {
		return stats, err
	}

	stats.OrganizationRepositories = stats.TotalRepositories

	err = rs.db.QueryRow(
		"SELECT COUNT(*) FROM repositories WHERE owner_type = 'organization' AND owner_id = ? AND visibility = 'public'",
		orgID,
	).Scan(&stats.PublicRepositories)
	if err != nil {
		return stats, err
	}

	err = rs.db.QueryRow(
		"SELECT COUNT(*) FROM repositories WHERE owner_type = 'organization' AND owner_id = ? AND visibility = 'private'",
		orgID,
	).Scan(&stats.PrivateRepositories)
	if err != nil {
		return stats, err
	}

	return stats, nil
}

// updateRepository updates repository details
func (rs *RepositoryService) updateRepository(repoID int, description, visibility, defaultBranch *string, isArchived *bool) (*models.Repository, error) {
	// Build dynamic update query
	setParts := []string{}
	args := []interface{}{}
	argIndex := 1

	if description != nil {
		setParts = append(setParts, fmt.Sprintf("description = $%d", argIndex))
		args = append(args, *description)
		argIndex++
	}

	if visibility != nil {
		setParts = append(setParts, fmt.Sprintf("visibility = $%d", argIndex))
		args = append(args, *visibility)
		argIndex++
		
		setParts = append(setParts, fmt.Sprintf("is_private = $%d", argIndex))
		args = append(args, *visibility == "private")
		argIndex++
	}

	if defaultBranch != nil {
		setParts = append(setParts, fmt.Sprintf("default_branch = $%d", argIndex))
		args = append(args, *defaultBranch)
		argIndex++
	}

	if isArchived != nil {
		setParts = append(setParts, fmt.Sprintf("is_archived = $%d", argIndex))
		args = append(args, *isArchived)
		argIndex++
	}

	if len(setParts) == 0 {
		// No updates requested, just return current repository
		return rs.getRepositoryByID(repoID)
	}

	// Add updated_at
	setParts = append(setParts, fmt.Sprintf("updated_at = $%d", argIndex))
	args = append(args, time.Now())
	argIndex++

	// Add WHERE clause
	args = append(args, repoID)

	query := fmt.Sprintf(`
		UPDATE repositories 
		SET %s
		WHERE id = ?
		RETURNING id, name, description, owner_id, owner_type, path, visibility, is_private, 
		          default_branch, is_archived, size, stars_count, forks_count, created_at, updated_at
	`, strings.Join(setParts, ", "))

	var repo models.Repository
	err := rs.db.QueryRow(query, args...).Scan(
		&repo.ID, &repo.Name, &repo.Description, &repo.OwnerID, &repo.OwnerType, &repo.Path, 
		&repo.Visibility, &repo.IsPrivate, &repo.DefaultBranch, &repo.IsArchived, &repo.Size, 
		&repo.StarsCount, &repo.ForksCount, &repo.CreatedAt, &repo.UpdatedAt,
	)
	if err != nil {
		return nil, fmt.Errorf("failed to update repository: %w", err)
	}

	return &repo, nil
}

// Repository browsing handlers

// GetRepositoryFileTree handles retrieving the file tree for a repository
func GetRepositoryFileTree(c *gin.Context) {
	// Get repository ID from URL parameter
	repoIDStr := c.Param("id")
	repoID, err := strconv.Atoi(repoIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_id",
			Message: "Invalid repository ID",
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get user ID from middleware
	userID, exists := middleware.GetUserID(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, ErrorResponse{
			Error:   "unauthorized",
			Message: "User not authenticated",
			Code:    http.StatusUnauthorized,
		})
		return
	}

	// Get repository to verify ownership
	repository, err := repoService.getRepository(repoID, userID)
	if err != nil {
		if err == sql.ErrNoRows {
			c.JSON(http.StatusNotFound, ErrorResponse{
				Error:   "not_found",
				Message: "Repository not found",
				Code:    http.StatusNotFound,
			})
		} else {
			c.JSON(http.StatusInternalServerError, ErrorResponse{
				Error:   "database_error",
				Message: "Failed to retrieve repository",
				Code:    http.StatusInternalServerError,
			})
		}
		return
	}

	// Get optional query parameters
	ref := c.DefaultQuery("ref", "HEAD")
	path := c.DefaultQuery("path", "")

	// Get file tree from Git service
	fileTree, err := repoService.gitService.GetFileTree(repository.Path, ref, path)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "git_error",
			Message: "Failed to retrieve file tree: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"files": fileTree,
		"ref":   ref,
		"path":  path,
	})
}

// GetRepositoryFileContent handles retrieving file content from a repository
func GetRepositoryFileContent(c *gin.Context) {
	// Get repository ID from URL parameter
	repoIDStr := c.Param("id")
	repoID, err := strconv.Atoi(repoIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_id",
			Message: "Invalid repository ID",
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get user ID from middleware
	userID, exists := middleware.GetUserID(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, ErrorResponse{
			Error:   "unauthorized",
			Message: "User not authenticated",
			Code:    http.StatusUnauthorized,
		})
		return
	}

	// Get repository to verify ownership
	repository, err := repoService.getRepository(repoID, userID)
	if err != nil {
		if err == sql.ErrNoRows {
			c.JSON(http.StatusNotFound, ErrorResponse{
				Error:   "not_found",
				Message: "Repository not found",
				Code:    http.StatusNotFound,
			})
		} else {
			c.JSON(http.StatusInternalServerError, ErrorResponse{
				Error:   "database_error",
				Message: "Failed to retrieve repository",
				Code:    http.StatusInternalServerError,
			})
		}
		return
	}

	// Get required query parameters
	filePath := c.Query("path")
	if filePath == "" {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "missing_path",
			Message: "File path is required",
			Code:    http.StatusBadRequest,
		})
		return
	}

	ref := c.DefaultQuery("ref", "HEAD")

	// Get file content with metadata from Git service
	fileContentInfo, err := repoService.gitService.GetFileContentWithInfo(repository.Path, filePath, ref)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "git_error",
			Message: "Failed to retrieve file content: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	// Set appropriate content type
	if fileContentInfo.MimeType != "" {
		c.Header("Content-Type", fileContentInfo.MimeType)
	}

	// Return file content with metadata
	response := gin.H{
		"path":      filePath,
		"ref":       ref,
		"size":      fileContentInfo.Size,
		"is_binary": fileContentInfo.IsBinary,
		"extension": fileContentInfo.Extension,
		"mime_type": fileContentInfo.MimeType,
	}

	// Only include content if it's not binary
	if !fileContentInfo.IsBinary && fileContentInfo.Content != nil {
		response["content"] = string(fileContentInfo.Content)
	}

	c.JSON(http.StatusOK, response)
}

// GetRepositoryCommitHistory handles retrieving commit history for a repository
func GetRepositoryCommitHistory(c *gin.Context) {
	// Get repository ID from URL parameter
	repoIDStr := c.Param("id")
	repoID, err := strconv.Atoi(repoIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_id",
			Message: "Invalid repository ID",
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get user ID from middleware
	userID, exists := middleware.GetUserID(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, ErrorResponse{
			Error:   "unauthorized",
			Message: "User not authenticated",
			Code:    http.StatusUnauthorized,
		})
		return
	}

	// Get repository to verify ownership
	repository, err := repoService.getRepository(repoID, userID)
	if err != nil {
		if err == sql.ErrNoRows {
			c.JSON(http.StatusNotFound, ErrorResponse{
				Error:   "not_found",
				Message: "Repository not found",
				Code:    http.StatusNotFound,
			})
		} else {
			c.JSON(http.StatusInternalServerError, ErrorResponse{
				Error:   "database_error",
				Message: "Failed to retrieve repository",
				Code:    http.StatusInternalServerError,
			})
		}
		return
	}

	// Parse pagination parameters
	limitStr := c.DefaultQuery("limit", "20")
	offsetStr := c.DefaultQuery("offset", "0")

	limit, err := strconv.Atoi(limitStr)
	if err != nil || limit < 1 || limit > 100 {
		limit = 20 // Default limit
	}

	offset, err := strconv.Atoi(offsetStr)
	if err != nil || offset < 0 {
		offset = 0 // Default offset
	}

	// Get optional file path for file-specific history
	filePath := c.Query("path")

	var commits []services.Commit
	if filePath != "" {
		// Get commit history for specific file
		commits, err = repoService.gitService.GetCommitHistoryForFile(repository.Path, filePath, limit)
	} else {
		// Get general commit history with pagination
		commits, err = repoService.gitService.GetCommitHistoryWithPagination(repository.Path, limit, offset)
	}

	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "git_error",
			Message: "Failed to retrieve commit history: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	// Get total commit count for pagination metadata
	totalCommits, err := repoService.gitService.GetCommitCount(repository.Path)
	if err != nil {
		// Don't fail the request if we can't get total count
		totalCommits = len(commits)
	}

	c.JSON(http.StatusOK, gin.H{
		"commits":  commits,
		"total":    totalCommits,
		"limit":    limit,
		"offset":   offset,
		"has_more": offset+len(commits) < totalCommits,
		"path":     filePath,
	})
}

// GetRepositoryCommit handles retrieving a specific commit
func GetRepositoryCommit(c *gin.Context) {
	// Get repository ID from URL parameter
	repoIDStr := c.Param("id")
	repoID, err := strconv.Atoi(repoIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_id",
			Message: "Invalid repository ID",
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get commit hash from URL parameter
	commitHash := c.Param("commit")
	if commitHash == "" {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "missing_commit",
			Message: "Commit hash is required",
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get user ID from middleware
	userID, exists := middleware.GetUserID(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, ErrorResponse{
			Error:   "unauthorized",
			Message: "User not authenticated",
			Code:    http.StatusUnauthorized,
		})
		return
	}

	// Get repository to verify ownership
	repository, err := repoService.getRepository(repoID, userID)
	if err != nil {
		if err == sql.ErrNoRows {
			c.JSON(http.StatusNotFound, ErrorResponse{
				Error:   "not_found",
				Message: "Repository not found",
				Code:    http.StatusNotFound,
			})
		} else {
			c.JSON(http.StatusInternalServerError, ErrorResponse{
				Error:   "database_error",
				Message: "Failed to retrieve repository",
				Code:    http.StatusInternalServerError,
			})
		}
		return
	}

	// Get commit details from Git service
	commit, err := repoService.gitService.GetCommit(repository.Path, commitHash)
	if err != nil {
		c.JSON(http.StatusNotFound, ErrorResponse{
			Error:   "commit_not_found",
			Message: "Commit not found: " + err.Error(),
			Code:    http.StatusNotFound,
		})
		return
	}

	c.JSON(http.StatusOK, commit)
}

// Commit and diff handlers

// GetRepositoryCommitDiff handles retrieving the diff for a specific commit
func GetRepositoryCommitDiff(c *gin.Context) {
	// Get repository ID from URL parameter
	repoIDStr := c.Param("id")
	repoID, err := strconv.Atoi(repoIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_id",
			Message: "Invalid repository ID",
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get commit hash from URL parameter
	commitHash := c.Param("commit")
	if commitHash == "" {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "missing_commit",
			Message: "Commit hash is required",
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get user ID from middleware
	userID, exists := middleware.GetUserID(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, ErrorResponse{
			Error:   "unauthorized",
			Message: "User not authenticated",
			Code:    http.StatusUnauthorized,
		})
		return
	}

	// Get repository to verify ownership
	repository, err := repoService.getRepository(repoID, userID)
	if err != nil {
		if err == sql.ErrNoRows {
			c.JSON(http.StatusNotFound, ErrorResponse{
				Error:   "not_found",
				Message: "Repository not found",
				Code:    http.StatusNotFound,
			})
		} else {
			c.JSON(http.StatusInternalServerError, ErrorResponse{
				Error:   "database_error",
				Message: "Failed to retrieve repository",
				Code:    http.StatusInternalServerError,
			})
		}
		return
	}

	// Get commit diff from Git service
	diff, err := repoService.gitService.GetCommitDiff(repository.Path, commitHash)
	if err != nil {
		c.JSON(http.StatusNotFound, ErrorResponse{
			Error:   "commit_not_found",
			Message: "Failed to retrieve commit diff: " + err.Error(),
			Code:    http.StatusNotFound,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"commit": commitHash,
		"diff":   diff,
	})
}

// GetRepositoryFileDiff handles retrieving the diff for a specific file in a commit
func GetRepositoryFileDiff(c *gin.Context) {
	// Get repository ID from URL parameter
	repoIDStr := c.Param("id")
	repoID, err := strconv.Atoi(repoIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_id",
			Message: "Invalid repository ID",
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get commit hash from URL parameter
	commitHash := c.Param("commit")
	if commitHash == "" {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "missing_commit",
			Message: "Commit hash is required",
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get user ID from middleware
	userID, exists := middleware.GetUserID(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, ErrorResponse{
			Error:   "unauthorized",
			Message: "User not authenticated",
			Code:    http.StatusUnauthorized,
		})
		return
	}

	// Get repository to verify ownership
	repository, err := repoService.getRepository(repoID, userID)
	if err != nil {
		if err == sql.ErrNoRows {
			c.JSON(http.StatusNotFound, ErrorResponse{
				Error:   "not_found",
				Message: "Repository not found",
				Code:    http.StatusNotFound,
			})
		} else {
			c.JSON(http.StatusInternalServerError, ErrorResponse{
				Error:   "database_error",
				Message: "Failed to retrieve repository",
				Code:    http.StatusInternalServerError,
			})
		}
		return
	}

	// Get required query parameter
	filePath := c.Query("path")
	if filePath == "" {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "missing_path",
			Message: "File path is required",
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get file diff from Git service
	fileDiff, err := repoService.gitService.GetFileDiff(repository.Path, commitHash, filePath)
	if err != nil {
		c.JSON(http.StatusNotFound, ErrorResponse{
			Error:   "file_not_found",
			Message: "Failed to retrieve file diff: " + err.Error(),
			Code:    http.StatusNotFound,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"commit":    commitHash,
		"file_path": filePath,
		"diff":      fileDiff,
	})
}

// GetRepositoryDiffBetweenCommits handles retrieving the diff between two commits
func GetRepositoryDiffBetweenCommits(c *gin.Context) {
	// Get repository ID from URL parameter
	repoIDStr := c.Param("id")
	repoID, err := strconv.Atoi(repoIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_id",
			Message: "Invalid repository ID",
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get user ID from middleware
	userID, exists := middleware.GetUserID(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, ErrorResponse{
			Error:   "unauthorized",
			Message: "User not authenticated",
			Code:    http.StatusUnauthorized,
		})
		return
	}

	// Get repository to verify ownership
	repository, err := repoService.getRepository(repoID, userID)
	if err != nil {
		if err == sql.ErrNoRows {
			c.JSON(http.StatusNotFound, ErrorResponse{
				Error:   "not_found",
				Message: "Repository not found",
				Code:    http.StatusNotFound,
			})
		} else {
			c.JSON(http.StatusInternalServerError, ErrorResponse{
				Error:   "database_error",
				Message: "Failed to retrieve repository",
				Code:    http.StatusInternalServerError,
			})
		}
		return
	}

	// Get required query parameters
	fromCommit := c.Query("from")
	toCommit := c.Query("to")

	if fromCommit == "" || toCommit == "" {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "missing_commits",
			Message: "Both 'from' and 'to' commit hashes are required",
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get diff between commits from Git service
	diff, err := repoService.gitService.GetDiffBetweenCommits(repository.Path, fromCommit, toCommit)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "git_error",
			Message: "Failed to retrieve diff between commits: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"from_commit": fromCommit,
		"to_commit":   toCommit,
		"diff":        diff,
	})
}

// listUserRepositories retrieves repositories owned by a specific user (legacy method for web handlers)
func (rs *RepositoryService) listUserRepositories(userID int) ([]models.Repository, error) {
	query := `
		SELECT id, name, description, owner_id, owner_type, path, visibility, is_private, 
		       default_branch, is_archived, size, stars_count, forks_count, created_at, updated_at
		FROM repositories
		WHERE owner_type = 'user' AND owner_id = ?
		ORDER BY created_at DESC
	`

	rows, err := rs.db.Query(query, userID)
	if err != nil {
		return nil, err
	}
	defer func() {
		if err := rows.Close(); err != nil {
			fmt.Printf("Error closing database rows: %v\n", err)
		}
	}()

	var repositories []models.Repository
	for rows.Next() {
		var repo models.Repository
		err := rows.Scan(&repo.ID, &repo.Name, &repo.Description, &repo.OwnerID, &repo.OwnerType, 
			&repo.Path, &repo.Visibility, &repo.IsPrivate, &repo.DefaultBranch, &repo.IsArchived, 
			&repo.Size, &repo.StarsCount, &repo.ForksCount, &repo.CreatedAt, &repo.UpdatedAt)
		if err != nil {
			return nil, err
		}
		repositories = append(repositories, repo)
	}

	if err = rows.Err(); err != nil {
		return nil, err
	}

	return repositories, nil
}