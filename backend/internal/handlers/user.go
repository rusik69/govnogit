package handlers

import (
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/rusik69/govnogit/backend/internal/middleware"
	"github.com/rusik69/govnogit/backend/internal/models"
	"github.com/rusik69/govnogit/backend/internal/services"
	"github.com/gin-gonic/gin"
)

var userService *services.UserService

// InitUserService initializes the user service
func InitUserService() {
	userService = services.NewUserService()
}



// CreateUserRequest represents the request to create a new user
type CreateUserRequest struct {
	Username  string          `json:"username" binding:"required,min=3,max=50"`
	Email     string          `json:"email" binding:"required,email"`
	Password  string          `json:"password" binding:"required,min=8"`
	FullName  string          `json:"full_name"`
	AvatarURL string          `json:"avatar_url"`
	Bio       string          `json:"bio"`
	Location  string          `json:"location"`
	Website   string          `json:"website"`
	Role      models.UserRole `json:"role" binding:"required"`
}

// UpdateUserRequest represents the request to update a user
type UpdateUserRequest struct {
	Username  string          `json:"username" binding:"required,min=3,max=50"`
	Email     string          `json:"email" binding:"required,email"`
	FullName  string          `json:"full_name"`
	AvatarURL string          `json:"avatar_url"`
	Bio       string          `json:"bio"`
	Location  string          `json:"location"`
	Website   string          `json:"website"`
	Role      models.UserRole `json:"role"`
	IsActive  bool            `json:"is_active"`
}

// UpdateUserProfileRequest represents the request to update user profile (self-update)
type UpdateUserProfileRequest struct {
	FullName  string `json:"full_name"`
	AvatarURL string `json:"avatar_url"`
	Bio       string `json:"bio"`
	Location  string `json:"location"`
	Website   string `json:"website"`
}

// ChangePasswordRequest represents the request to change password
type ChangePasswordRequest struct {
	CurrentPassword string `json:"current_password" binding:"required"`
	NewPassword     string `json:"new_password" binding:"required,min=8"`
}

// AdminChangePasswordRequest represents the request for admin to change user password
type AdminChangePasswordRequest struct {
	NewPassword string `json:"new_password" binding:"required,min=8"`
}

// SearchUsersRequest represents the request to search users
type SearchUsersRequest struct {
	Query              string          `form:"query"`
	Role               models.UserRole `form:"role"`
	IsActive           *bool           `form:"is_active"`
	Location           string          `form:"location"`
	HasRepositories    *bool           `form:"has_repositories"`
	HasOrganizations   *bool           `form:"has_organizations"`
	CreatedAfter       string          `form:"created_after"`
	CreatedBefore      string          `form:"created_before"`
	LastLoginAfter     string          `form:"last_login_after"`
	LastLoginBefore    string          `form:"last_login_before"`
	SortBy             string          `form:"sort_by"`
	SortOrder          string          `form:"sort_order"`
	Limit              int             `form:"limit"`
	Offset             int             `form:"offset"`
}

// CreateUser creates a new user (admin/root only)
func CreateUser(c *gin.Context) {
	var req CreateUserRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_request",
			Message: "Invalid request data: " + err.Error(),
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get current user ID
	currentUserID, exists := middleware.GetUserID(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, ErrorResponse{
			Error:   "unauthorized",
			Message: "User not authenticated",
			Code:    http.StatusUnauthorized,
		})
		return
	}

	// Check if current user can manage users
	if !userService.CanManageUsers(currentUserID) {
		c.JSON(http.StatusForbidden, ErrorResponse{
			Error:   "forbidden",
			Message: "Insufficient permissions to create users",
			Code:    http.StatusForbidden,
		})
		return
	}

	// Validate role assignment permissions
	currentUser, err := userService.GetUser(currentUserID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "user_lookup_failed",
			Message: "Failed to verify current user permissions",
			Code:    http.StatusInternalServerError,
		})
		return
	}

	// Only root can create admin/root users
	if (req.Role == models.RoleAdmin || req.Role == models.RoleRoot) && currentUser.Role != models.RoleRoot {
		c.JSON(http.StatusForbidden, ErrorResponse{
			Error:   "insufficient_permissions",
			Message: "Only root users can create admin or root users",
			Code:    http.StatusForbidden,
		})
		return
	}

	// Check username availability
	available, err := userService.IsUsernameAvailable(req.Username, 0)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "availability_check_failed",
			Message: "Failed to check username availability",
			Code:    http.StatusInternalServerError,
		})
		return
	}
	if !available {
		c.JSON(http.StatusConflict, ErrorResponse{
			Error:   "username_taken",
			Message: "Username is already taken",
			Code:    http.StatusConflict,
		})
		return
	}

	// Check email availability
	available, err = userService.IsEmailAvailable(req.Email, 0)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "availability_check_failed",
			Message: "Failed to check email availability",
			Code:    http.StatusInternalServerError,
		})
		return
	}
	if !available {
		c.JSON(http.StatusConflict, ErrorResponse{
			Error:   "email_taken",
			Message: "Email is already registered",
			Code:    http.StatusConflict,
		})
		return
	}

	// Create user model
	user := &models.User{
		Username:  req.Username,
		Email:     req.Email,
		FullName:  req.FullName,
		AvatarURL: req.AvatarURL,
		Bio:       req.Bio,
		Location:  req.Location,
		Website:   req.Website,
		Role:      req.Role,
	}

	// Create user
	createdUser, err := userService.CreateUser(user, req.Password, currentUserID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "creation_failed",
			Message: "Failed to create user: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message": "User created successfully",
		"user":    createdUser,
	})
}

// ListUsers lists all users with pagination (admin/root only)
func ListUsers(c *gin.Context) {
	// Get current user ID
	currentUserID, exists := middleware.GetUserID(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, ErrorResponse{
			Error:   "unauthorized",
			Message: "User not authenticated",
			Code:    http.StatusUnauthorized,
		})
		return
	}

	// Check if user has permission to list users
	if !userService.CanManageUsers(currentUserID) {
		c.JSON(http.StatusForbidden, ErrorResponse{
			Error:   "forbidden",
			Message: "Insufficient permissions to list users",
			Code:    http.StatusForbidden,
		})
		return
	}

	// Parse pagination parameters
	limit := 20
	offset := 0
	if limitStr := c.Query("limit"); limitStr != "" {
		if parsedLimit, err := strconv.Atoi(limitStr); err == nil && parsedLimit > 0 && parsedLimit <= 100 {
			limit = parsedLimit
		}
	}
	if offsetStr := c.Query("offset"); offsetStr != "" {
		if parsedOffset, err := strconv.Atoi(offsetStr); err == nil && parsedOffset >= 0 {
			offset = parsedOffset
		}
	}

	// List users with statistics
	users, err := userService.ListUsers(limit, offset)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "list_failed",
			Message: "Failed to list users: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	// Get total count for pagination
	totalCount, err := userService.GetUserCount()
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "count_failed",
			Message: "Failed to get user count: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"users":       users,
		"total":       totalCount,
		"limit":       limit,
		"offset":      offset,
		"page":        (offset / limit) + 1,
		"total_pages": (totalCount + limit - 1) / limit,
	})
}

// GetUser retrieves a user by ID
func GetUser(c *gin.Context) {
	userIDStr := c.Param("id")
	userID, err := strconv.Atoi(userIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_user_id",
			Message: "Invalid user ID",
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get current user ID
	currentUserID, exists := middleware.GetUserID(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, ErrorResponse{
			Error:   "unauthorized",
			Message: "User not authenticated",
			Code:    http.StatusUnauthorized,
		})
		return
	}

	// Users can view their own profile, admins/root can view any profile
	if currentUserID != userID {
		currentUser, err := userService.GetUser(currentUserID)
		if err != nil || (currentUser.Role != models.RoleRoot && currentUser.Role != models.RoleAdmin) {
			c.JSON(http.StatusForbidden, ErrorResponse{
				Error:   "forbidden",
				Message: "Insufficient permissions to view user",
				Code:    http.StatusForbidden,
			})
			return
		}
	}

	// Get user
	user, err := userService.GetUser(userID)
	if err != nil {
		c.JSON(http.StatusNotFound, ErrorResponse{
			Error:   "user_not_found",
			Message: "User not found",
			Code:    http.StatusNotFound,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"user": user,
	})
}

// UpdateUserStatusRequest represents the request to update user status
type UpdateUserStatusRequest struct {
	IsActive bool `json:"is_active"`
}

// UpdateUserStatus updates a user's active status (admin/root only)
func UpdateUserStatus(c *gin.Context) {
	userIDStr := c.Param("id")
	userID, err := strconv.Atoi(userIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_user_id",
			Message: "Invalid user ID",
			Code:    http.StatusBadRequest,
		})
		return
	}

	var req UpdateUserStatusRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_request",
			Message: "Invalid request data: " + err.Error(),
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get current user ID
	currentUserID, exists := middleware.GetUserID(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, ErrorResponse{
			Error:   "unauthorized",
			Message: "User not authenticated",
			Code:    http.StatusUnauthorized,
		})
		return
	}

	// Update user status
	err = userService.UpdateUserStatus(userID, req.IsActive, currentUserID)
	if err != nil {
		c.JSON(http.StatusForbidden, ErrorResponse{
			Error:   "update_failed",
			Message: "Failed to update user status: " + err.Error(),
			Code:    http.StatusForbidden,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "User status updated successfully",
	})
}

// SearchUsers searches for users with filters and pagination (admin/root only)
func SearchUsers(c *gin.Context) {
	// Get current user ID
	currentUserID, exists := middleware.GetUserID(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, ErrorResponse{
			Error:   "unauthorized",
			Message: "User not authenticated",
			Code:    http.StatusUnauthorized,
		})
		return
	}

	// Check if user has permission to search users
	if !userService.CanManageUsers(currentUserID) {
		c.JSON(http.StatusForbidden, ErrorResponse{
			Error:   "forbidden",
			Message: "Insufficient permissions to search users",
			Code:    http.StatusForbidden,
		})
		return
	}

	// Parse search parameters
	var req SearchUsersRequest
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
	filters := services.UserSearchFilters{
		Query:            req.Query,
		Role:             req.Role,
		IsActive:         req.IsActive,
		Location:         req.Location,
		HasRepositories:  req.HasRepositories,
		HasOrganizations: req.HasOrganizations,
		SortBy:           req.SortBy,
		SortOrder:        req.SortOrder,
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
	if req.LastLoginAfter != "" {
		if t, err := time.Parse("2006-01-02", req.LastLoginAfter); err == nil {
			filters.LastLoginAfter = &t
		}
	}
	if req.LastLoginBefore != "" {
		if t, err := time.Parse("2006-01-02", req.LastLoginBefore); err == nil {
			filters.LastLoginBefore = &t
		}
	}

	// Search users with advanced filters
	result, err := userService.SearchUsersAdvanced(filters, req.Limit, req.Offset)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "search_failed",
			Message: "Failed to search users: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusOK, result)
}

// UpdateUser updates a user's information (admin/root only or self-update)
func UpdateUser(c *gin.Context) {
	userIDStr := c.Param("id")
	userID, err := strconv.Atoi(userIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_user_id",
			Message: "Invalid user ID",
			Code:    http.StatusBadRequest,
		})
		return
	}

	var req UpdateUserRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_request",
			Message: "Invalid request data: " + err.Error(),
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get current user ID
	currentUserID, exists := middleware.GetUserID(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, ErrorResponse{
			Error:   "unauthorized",
			Message: "User not authenticated",
			Code:    http.StatusUnauthorized,
		})
		return
	}

	// Check permissions
	if !userService.CanManageUser(currentUserID, userID) {
		c.JSON(http.StatusForbidden, ErrorResponse{
			Error:   "forbidden",
			Message: "Insufficient permissions to update this user",
			Code:    http.StatusForbidden,
		})
		return
	}

	// Get current user to check role assignment permissions
	currentUser, err := userService.GetUser(currentUserID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "user_lookup_failed",
			Message: "Failed to verify current user permissions",
			Code:    http.StatusInternalServerError,
		})
		return
	}

	// Get target user
	targetUser, err := userService.GetUser(userID)
	if err != nil {
		c.JSON(http.StatusNotFound, ErrorResponse{
			Error:   "user_not_found",
			Message: "User not found",
			Code:    http.StatusNotFound,
		})
		return
	}

	// Validate role changes
	if req.Role != targetUser.Role {
		// Only root can change roles to/from admin/root
		if (req.Role == models.RoleAdmin || req.Role == models.RoleRoot || 
			targetUser.Role == models.RoleAdmin || targetUser.Role == models.RoleRoot) && 
			currentUser.Role != models.RoleRoot {
			c.JSON(http.StatusForbidden, ErrorResponse{
				Error:   "insufficient_permissions",
				Message: "Only root users can modify admin or root roles",
				Code:    http.StatusForbidden,
			})
			return
		}
	}

	// Check username availability if changed
	if req.Username != targetUser.Username {
		available, err := userService.IsUsernameAvailable(req.Username, userID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, ErrorResponse{
				Error:   "availability_check_failed",
				Message: "Failed to check username availability",
				Code:    http.StatusInternalServerError,
			})
			return
		}
		if !available {
			c.JSON(http.StatusConflict, ErrorResponse{
				Error:   "username_taken",
				Message: "Username is already taken",
				Code:    http.StatusConflict,
			})
			return
		}
	}

	// Check email availability if changed
	if req.Email != targetUser.Email {
		available, err := userService.IsEmailAvailable(req.Email, userID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, ErrorResponse{
				Error:   "availability_check_failed",
				Message: "Failed to check email availability",
				Code:    http.StatusInternalServerError,
			})
			return
		}
		if !available {
			c.JSON(http.StatusConflict, ErrorResponse{
				Error:   "email_taken",
				Message: "Email is already registered",
				Code:    http.StatusConflict,
			})
			return
		}
	}

	// Update user model
	targetUser.Username = req.Username
	targetUser.Email = req.Email
	targetUser.FullName = req.FullName
	targetUser.AvatarURL = req.AvatarURL
	targetUser.Bio = req.Bio
	targetUser.Location = req.Location
	targetUser.Website = req.Website
	targetUser.Role = req.Role
	targetUser.IsActive = req.IsActive

	// Update user
	err = userService.UpdateUser(targetUser, currentUserID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "update_failed",
			Message: "Failed to update user: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "User updated successfully",
		"user":    targetUser,
	})
}

// UpdateUserProfile updates user profile information (self-update only)
func UpdateUserProfile(c *gin.Context) {
	var req UpdateUserProfileRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_request",
			Message: "Invalid request data: " + err.Error(),
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get current user ID
	currentUserID, exists := middleware.GetUserID(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, ErrorResponse{
			Error:   "unauthorized",
			Message: "User not authenticated",
			Code:    http.StatusUnauthorized,
		})
		return
	}

	// Update user profile
	err := userService.UpdateUserProfile(currentUserID, req.FullName, req.AvatarURL, req.Bio, req.Location, req.Website)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "update_failed",
			Message: "Failed to update profile: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	// Get updated user
	user, err := userService.GetUser(currentUserID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "user_lookup_failed",
			Message: "Failed to retrieve updated user",
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Profile updated successfully",
		"user":    user,
	})
}

// ChangePassword changes a user's password
func ChangePassword(c *gin.Context) {
	var req ChangePasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_request",
			Message: "Invalid request data: " + err.Error(),
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get current user ID
	currentUserID, exists := middleware.GetUserID(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, ErrorResponse{
			Error:   "unauthorized",
			Message: "User not authenticated",
			Code:    http.StatusUnauthorized,
		})
		return
	}

	// Get current user to verify current password
	user, err := userService.GetUserByEmail(c.GetString("email"))
	if err != nil {
		// Fallback to getting user by ID
		user, err = userService.GetUser(currentUserID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, ErrorResponse{
				Error:   "user_lookup_failed",
				Message: "Failed to verify current user",
				Code:    http.StatusInternalServerError,
			})
			return
		}
	}

	// Verify current password
	err = userService.VerifyPassword(user, req.CurrentPassword)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_password",
			Message: "Current password is incorrect",
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Update password
	err = userService.UpdatePassword(currentUserID, req.NewPassword, currentUserID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "password_update_failed",
			Message: "Failed to update password: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Password changed successfully",
	})
}

// AdminChangePassword allows admin/root to change any user's password
func AdminChangePassword(c *gin.Context) {
	userIDStr := c.Param("id")
	userID, err := strconv.Atoi(userIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_user_id",
			Message: "Invalid user ID",
			Code:    http.StatusBadRequest,
		})
		return
	}

	var req AdminChangePasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_request",
			Message: "Invalid request data: " + err.Error(),
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get current user ID
	currentUserID, exists := middleware.GetUserID(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, ErrorResponse{
			Error:   "unauthorized",
			Message: "User not authenticated",
			Code:    http.StatusUnauthorized,
		})
		return
	}

	// Check permissions
	if !userService.CanManageUser(currentUserID, userID) {
		c.JSON(http.StatusForbidden, ErrorResponse{
			Error:   "forbidden",
			Message: "Insufficient permissions to change this user's password",
			Code:    http.StatusForbidden,
		})
		return
	}

	// Update password
	err = userService.UpdatePassword(userID, req.NewPassword, currentUserID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "password_update_failed",
			Message: "Failed to update password: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Password changed successfully",
	})
}

// DeleteUser soft deletes a user (admin/root only)
func DeleteUser(c *gin.Context) {
	userIDStr := c.Param("id")
	userID, err := strconv.Atoi(userIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_user_id",
			Message: "Invalid user ID",
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get current user ID
	currentUserID, exists := middleware.GetUserID(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, ErrorResponse{
			Error:   "unauthorized",
			Message: "User not authenticated",
			Code:    http.StatusUnauthorized,
		})
		return
	}

	// Prevent self-deletion
	if currentUserID == userID {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "self_deletion",
			Message: "Cannot delete your own account",
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Delete user (soft delete)
	err = userService.DeleteUser(userID, currentUserID)
	if err != nil {
		if strings.Contains(err.Error(), "insufficient permissions") {
			c.JSON(http.StatusForbidden, ErrorResponse{
				Error:   "forbidden",
				Message: err.Error(),
				Code:    http.StatusForbidden,
			})
		} else if strings.Contains(err.Error(), "cannot delete root user") {
			c.JSON(http.StatusBadRequest, ErrorResponse{
				Error:   "cannot_delete_root",
				Message: err.Error(),
				Code:    http.StatusBadRequest,
			})
		} else {
			c.JSON(http.StatusInternalServerError, ErrorResponse{
				Error:   "deletion_failed",
				Message: "Failed to delete user: " + err.Error(),
				Code:    http.StatusInternalServerError,
			})
		}
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "User deleted successfully",
	})
}

// GetUserStatistics returns user statistics (admin/root only)
func GetUserStatistics(c *gin.Context) {
	// Get current user ID
	currentUserID, exists := middleware.GetUserID(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, ErrorResponse{
			Error:   "unauthorized",
			Message: "User not authenticated",
			Code:    http.StatusUnauthorized,
		})
		return
	}

	// Check if user has permission to view statistics
	if !userService.CanManageUsers(currentUserID) {
		c.JSON(http.StatusForbidden, ErrorResponse{
			Error:   "forbidden",
			Message: "Insufficient permissions to view user statistics",
			Code:    http.StatusForbidden,
		})
		return
	}

	// Get statistics
	stats, err := userService.GetUserStatistics()
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "statistics_failed",
			Message: "Failed to retrieve user statistics: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"statistics": stats,
	})
}

// CheckUsernameAvailability checks if a username is available
func CheckUsernameAvailability(c *gin.Context) {
	username := c.Query("username")
	if username == "" {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "missing_username",
			Message: "Username parameter is required",
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get current user ID for exclusion (if updating)
	currentUserID, _ := middleware.GetUserID(c)

	available, err := userService.IsUsernameAvailable(username, currentUserID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "availability_check_failed",
			Message: "Failed to check username availability",
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"username":  username,
		"available": available,
	})
}

// CheckEmailAvailability checks if an email is available
func CheckEmailAvailability(c *gin.Context) {
	email := c.Query("email")
	if email == "" {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "missing_email",
			Message: "Email parameter is required",
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get current user ID for exclusion (if updating)
	currentUserID, _ := middleware.GetUserID(c)

	available, err := userService.IsEmailAvailable(email, currentUserID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "availability_check_failed",
			Message: "Failed to check email availability",
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"email":     email,
		"available": available,
	})
}