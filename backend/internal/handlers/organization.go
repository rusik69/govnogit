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

var organizationService *services.OrganizationService

// InitOrganizationService initializes the organization service
func InitOrganizationService() {
	organizationService = services.NewOrganizationService()
}

// CreateOrganizationRequest represents the request to create a new organization
type CreateOrganizationRequest struct {
	Name        string `json:"name" binding:"required,min=3,max=50"`
	DisplayName string `json:"display_name" binding:"required,min=1,max=100"`
	Description string `json:"description"`
	AvatarURL   string `json:"avatar_url"`
	Website     string `json:"website"`
	Location    string `json:"location"`
}

// UpdateOrganizationRequest represents the request to update an organization
type UpdateOrganizationRequest struct {
	Name        string `json:"name" binding:"required,min=3,max=50"`
	DisplayName string `json:"display_name" binding:"required,min=1,max=100"`
	Description string `json:"description"`
	AvatarURL   string `json:"avatar_url"`
	Website     string `json:"website"`
	Location    string `json:"location"`
}

// AddMemberRequest represents the request to add a member to an organization
type AddMemberRequest struct {
	UserID int                        `json:"user_id" binding:"required"`
	Role   models.OrganizationMemberRole `json:"role" binding:"required"`
}

// UpdateMemberRoleRequest represents the request to update a member's role
type UpdateMemberRoleRequest struct {
	Role models.OrganizationMemberRole `json:"role" binding:"required"`
}

// CreateInvitationRequest represents the request to create an organization invitation
type CreateInvitationRequest struct {
	Email string                        `json:"email" binding:"required,email"`
	Role  models.OrganizationMemberRole `json:"role" binding:"required"`
}

// CreateOrganization creates a new organization
func CreateOrganization(c *gin.Context) {
	var req CreateOrganizationRequest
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

	// Create organization
	org, err := organizationService.CreateOrganization(req.Name, req.DisplayName, req.Description, currentUserID)
	if err != nil {
		if strings.Contains(err.Error(), "user not found") || strings.Contains(err.Error(), "user is not active") {
			c.JSON(http.StatusBadRequest, ErrorResponse{
				Error:   "invalid_user",
				Message: err.Error(),
				Code:    http.StatusBadRequest,
			})
		} else {
			c.JSON(http.StatusInternalServerError, ErrorResponse{
				Error:   "creation_failed",
				Message: "Failed to create organization: " + err.Error(),
				Code:    http.StatusInternalServerError,
			})
		}
		return
	}

	// Update organization with additional fields if provided
	if req.AvatarURL != "" || req.Website != "" || req.Location != "" {
		updatedOrg, err := organizationService.UpdateOrganization(
			org.ID, req.Name, req.DisplayName, req.Description,
			req.AvatarURL, req.Website, req.Location, currentUserID,
		)
		if err != nil {
			// Log the error but don't fail the creation
			// The organization was created successfully, just the additional fields failed
		} else {
			org = updatedOrg
		}
	}

	c.JSON(http.StatusCreated, gin.H{
		"message":      "Organization created successfully",
		"organization": org,
	})
}

// GetOrganization retrieves an organization by ID
func GetOrganization(c *gin.Context) {
	orgIDStr := c.Param("id")
	orgID, err := strconv.Atoi(orgIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_organization_id",
			Message: "Invalid organization ID",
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

	// Get organization
	org, err := organizationService.GetOrganization(orgID)
	if err != nil {
		c.JSON(http.StatusNotFound, ErrorResponse{
			Error:   "organization_not_found",
			Message: "Organization not found",
			Code:    http.StatusNotFound,
		})
		return
	}

	// Check if user is a member or has admin privileges
	userRole, err := organizationService.GetUserRole(orgID, currentUserID)
	isMember := err == nil

	// Get current user to check admin privileges
	currentUser, err := userService.GetUser(currentUserID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "user_lookup_failed",
			Message: "Failed to verify user permissions",
			Code:    http.StatusInternalServerError,
		})
		return
	}

	// Allow access if user is member or admin/root
	if !isMember && !currentUser.IsAdmin() {
		c.JSON(http.StatusForbidden, ErrorResponse{
			Error:   "forbidden",
			Message: "Insufficient permissions to view organization",
			Code:    http.StatusForbidden,
		})
		return
	}

	response := gin.H{
		"organization": org,
	}

	// Add user role if they are a member
	if isMember {
		response["user_role"] = userRole
	}

	c.JSON(http.StatusOK, response)
}

// UpdateOrganization updates an organization's details
func UpdateOrganization(c *gin.Context) {
	orgIDStr := c.Param("id")
	orgID, err := strconv.Atoi(orgIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_organization_id",
			Message: "Invalid organization ID",
			Code:    http.StatusBadRequest,
		})
		return
	}

	var req UpdateOrganizationRequest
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

	// Update organization
	org, err := organizationService.UpdateOrganization(
		orgID, req.Name, req.DisplayName, req.Description,
		req.AvatarURL, req.Website, req.Location, currentUserID,
	)
	if err != nil {
		if strings.Contains(err.Error(), "insufficient permissions") {
			c.JSON(http.StatusForbidden, ErrorResponse{
				Error:   "forbidden",
				Message: err.Error(),
				Code:    http.StatusForbidden,
			})
		} else {
			c.JSON(http.StatusInternalServerError, ErrorResponse{
				Error:   "update_failed",
				Message: "Failed to update organization: " + err.Error(),
				Code:    http.StatusInternalServerError,
			})
		}
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message":      "Organization updated successfully",
		"organization": org,
	})
}

// DeleteOrganization soft deletes an organization
func DeleteOrganization(c *gin.Context) {
	orgIDStr := c.Param("id")
	orgID, err := strconv.Atoi(orgIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_organization_id",
			Message: "Invalid organization ID",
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

	// Delete organization
	err = organizationService.DeleteOrganization(orgID, currentUserID)
	if err != nil {
		if strings.Contains(err.Error(), "only organization owners") {
			c.JSON(http.StatusForbidden, ErrorResponse{
				Error:   "forbidden",
				Message: err.Error(),
				Code:    http.StatusForbidden,
			})
		} else {
			c.JSON(http.StatusInternalServerError, ErrorResponse{
				Error:   "deletion_failed",
				Message: "Failed to delete organization: " + err.Error(),
				Code:    http.StatusInternalServerError,
			})
		}
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Organization deleted successfully",
	})
}

// ListUserOrganizations lists organizations a user is a member of
func ListUserOrganizations(c *gin.Context) {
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

	// List user organizations
	organizations, err := organizationService.ListUserOrganizations(currentUserID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "list_failed",
			Message: "Failed to list organizations: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"organizations": organizations,
	})
}

// SearchOrganizationsRequest represents the request to search organizations
type SearchOrganizationsRequest struct {
	Query         string `form:"query"`
	Location      string `form:"location"`
	IsActive      *bool  `form:"is_active"`
	CreatedAfter  string `form:"created_after"`
	CreatedBefore string `form:"created_before"`
	MinMembers    *int   `form:"min_members"`
	MaxMembers    *int   `form:"max_members"`
	HasRepos      *bool  `form:"has_repositories"`
	SortBy        string `form:"sort_by"`
	SortOrder     string `form:"sort_order"`
	Limit         int    `form:"limit"`
	Offset        int    `form:"offset"`
}

// SearchMembersRequest represents the request to search organization members
type SearchMembersRequest struct {
	Query  string                        `form:"query"`
	Role   models.OrganizationMemberRole `form:"role"`
	Limit  int                           `form:"limit"`
	Offset int                           `form:"offset"`
}

// ListAllOrganizations lists all organizations (admin/root only)
func ListAllOrganizations(c *gin.Context) {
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

	// Check if user has admin privileges
	currentUser, err := userService.GetUser(currentUserID)
	if err != nil || !currentUser.IsAdmin() {
		c.JSON(http.StatusForbidden, ErrorResponse{
			Error:   "forbidden",
			Message: "Insufficient permissions to list all organizations",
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

	// List all organizations
	organizations, err := organizationService.ListAllOrganizations(limit, offset)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "list_failed",
			Message: "Failed to list organizations: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"organizations": organizations,
		"limit":         limit,
		"offset":        offset,
		"page":          (offset / limit) + 1,
	})
}

// SearchOrganizations searches for organizations with advanced filtering (admin/root only)
func SearchOrganizations(c *gin.Context) {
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

	// Check if user has admin privileges
	currentUser, err := userService.GetUser(currentUserID)
	if err != nil || !currentUser.IsAdmin() {
		c.JSON(http.StatusForbidden, ErrorResponse{
			Error:   "forbidden",
			Message: "Insufficient permissions to search organizations",
			Code:    http.StatusForbidden,
		})
		return
	}

	// Parse search parameters
	var req SearchOrganizationsRequest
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
	filters := services.OrganizationSearchFilters{
		Query:     req.Query,
		Location:  req.Location,
		IsActive:  req.IsActive,
		MinMembers: req.MinMembers,
		MaxMembers: req.MaxMembers,
		HasRepos:  req.HasRepos,
		SortBy:    req.SortBy,
		SortOrder: req.SortOrder,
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

	// Search organizations with advanced filters
	result, err := organizationService.SearchOrganizations(filters, req.Limit, req.Offset)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "search_failed",
			Message: "Failed to search organizations: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusOK, result)
}

// SearchMembers searches for members within an organization
func SearchMembers(c *gin.Context) {
	orgIDStr := c.Param("id")
	orgID, err := strconv.Atoi(orgIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_organization_id",
			Message: "Invalid organization ID",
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

	// Parse search parameters
	var req SearchMembersRequest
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

	// Search members
	result, err := organizationService.SearchMembersInOrganization(orgID, req.Query, req.Role, req.Limit, req.Offset, currentUserID)
	if err != nil {
		if strings.Contains(err.Error(), "insufficient permissions") {
			c.JSON(http.StatusForbidden, ErrorResponse{
				Error:   "forbidden",
				Message: err.Error(),
				Code:    http.StatusForbidden,
			})
		} else {
			c.JSON(http.StatusInternalServerError, ErrorResponse{
				Error:   "search_failed",
				Message: "Failed to search members: " + err.Error(),
				Code:    http.StatusInternalServerError,
			})
		}
		return
	}

	c.JSON(http.StatusOK, result)
}

// AddMember adds a user to an organization
func AddMember(c *gin.Context) {
	orgIDStr := c.Param("id")
	orgID, err := strconv.Atoi(orgIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_organization_id",
			Message: "Invalid organization ID",
			Code:    http.StatusBadRequest,
		})
		return
	}

	var req AddMemberRequest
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

	// Add member
	err = organizationService.AddMember(orgID, req.UserID, req.Role, currentUserID)
	if err != nil {
		if strings.Contains(err.Error(), "insufficient permissions") {
			c.JSON(http.StatusForbidden, ErrorResponse{
				Error:   "forbidden",
				Message: err.Error(),
				Code:    http.StatusForbidden,
			})
		} else if strings.Contains(err.Error(), "user not found") || strings.Contains(err.Error(), "user is not active") {
			c.JSON(http.StatusBadRequest, ErrorResponse{
				Error:   "invalid_user",
				Message: err.Error(),
				Code:    http.StatusBadRequest,
			})
		} else {
			c.JSON(http.StatusInternalServerError, ErrorResponse{
				Error:   "add_member_failed",
				Message: "Failed to add member: " + err.Error(),
				Code:    http.StatusInternalServerError,
			})
		}
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Member added successfully",
	})
}

// RemoveMember removes a user from an organization
func RemoveMember(c *gin.Context) {
	orgIDStr := c.Param("id")
	orgID, err := strconv.Atoi(orgIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_organization_id",
			Message: "Invalid organization ID",
			Code:    http.StatusBadRequest,
		})
		return
	}

	userIDStr := c.Param("user_id")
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

	// Remove member
	err = organizationService.RemoveMember(orgID, userID, currentUserID)
	if err != nil {
		if strings.Contains(err.Error(), "insufficient permissions") {
			c.JSON(http.StatusForbidden, ErrorResponse{
				Error:   "forbidden",
				Message: err.Error(),
				Code:    http.StatusForbidden,
			})
		} else if strings.Contains(err.Error(), "cannot remove the last owner") {
			c.JSON(http.StatusBadRequest, ErrorResponse{
				Error:   "cannot_remove_last_owner",
				Message: err.Error(),
				Code:    http.StatusBadRequest,
			})
		} else if strings.Contains(err.Error(), "member not found") {
			c.JSON(http.StatusNotFound, ErrorResponse{
				Error:   "member_not_found",
				Message: err.Error(),
				Code:    http.StatusNotFound,
			})
		} else {
			c.JSON(http.StatusInternalServerError, ErrorResponse{
				Error:   "remove_member_failed",
				Message: "Failed to remove member: " + err.Error(),
				Code:    http.StatusInternalServerError,
			})
		}
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Member removed successfully",
	})
}

// UpdateMemberRole updates a member's role in an organization
func UpdateMemberRole(c *gin.Context) {
	orgIDStr := c.Param("id")
	orgID, err := strconv.Atoi(orgIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_organization_id",
			Message: "Invalid organization ID",
			Code:    http.StatusBadRequest,
		})
		return
	}

	userIDStr := c.Param("user_id")
	userID, err := strconv.Atoi(userIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_user_id",
			Message: "Invalid user ID",
			Code:    http.StatusBadRequest,
		})
		return
	}

	var req UpdateMemberRoleRequest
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

	// Update member role
	err = organizationService.UpdateMemberRole(orgID, userID, req.Role, currentUserID)
	if err != nil {
		if strings.Contains(err.Error(), "insufficient permissions") {
			c.JSON(http.StatusForbidden, ErrorResponse{
				Error:   "forbidden",
				Message: err.Error(),
				Code:    http.StatusForbidden,
			})
		} else if strings.Contains(err.Error(), "cannot change role of the last owner") {
			c.JSON(http.StatusBadRequest, ErrorResponse{
				Error:   "cannot_change_last_owner",
				Message: err.Error(),
				Code:    http.StatusBadRequest,
			})
		} else if strings.Contains(err.Error(), "member not found") {
			c.JSON(http.StatusNotFound, ErrorResponse{
				Error:   "member_not_found",
				Message: err.Error(),
				Code:    http.StatusNotFound,
			})
		} else {
			c.JSON(http.StatusInternalServerError, ErrorResponse{
				Error:   "update_role_failed",
				Message: "Failed to update member role: " + err.Error(),
				Code:    http.StatusInternalServerError,
			})
		}
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Member role updated successfully",
	})
}

// ListMembers lists all members of an organization
func ListMembers(c *gin.Context) {
	orgIDStr := c.Param("id")
	orgID, err := strconv.Atoi(orgIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_organization_id",
			Message: "Invalid organization ID",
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

	// Check if user is a member or has admin privileges
	userRole, err := organizationService.GetUserRole(orgID, currentUserID)
	isMember := err == nil

	// Get current user to check admin privileges
	currentUser, err := userService.GetUser(currentUserID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "user_lookup_failed",
			Message: "Failed to verify user permissions",
			Code:    http.StatusInternalServerError,
		})
		return
	}

	// Allow access if user is member or admin/root
	if !isMember && !currentUser.IsAdmin() {
		c.JSON(http.StatusForbidden, ErrorResponse{
			Error:   "forbidden",
			Message: "Insufficient permissions to view organization members",
			Code:    http.StatusForbidden,
		})
		return
	}

	// List members
	members, err := organizationService.ListMembers(orgID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "list_failed",
			Message: "Failed to list members: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	response := gin.H{
		"members": members,
	}

	// Add user role if they are a member
	if isMember {
		response["user_role"] = userRole
	}

	c.JSON(http.StatusOK, response)
}

// CreateInvitation creates an invitation to join an organization
func CreateInvitation(c *gin.Context) {
	orgIDStr := c.Param("id")
	orgID, err := strconv.Atoi(orgIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_organization_id",
			Message: "Invalid organization ID",
			Code:    http.StatusBadRequest,
		})
		return
	}

	var req CreateInvitationRequest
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

	// Create invitation
	invitation, err := organizationService.CreateInvitation(orgID, req.Email, req.Role, currentUserID)
	if err != nil {
		if strings.Contains(err.Error(), "insufficient permissions") {
			c.JSON(http.StatusForbidden, ErrorResponse{
				Error:   "forbidden",
				Message: err.Error(),
				Code:    http.StatusForbidden,
			})
		} else if strings.Contains(err.Error(), "organization not found") {
			c.JSON(http.StatusNotFound, ErrorResponse{
				Error:   "organization_not_found",
				Message: err.Error(),
				Code:    http.StatusNotFound,
			})
		} else if strings.Contains(err.Error(), "already a member") || strings.Contains(err.Error(), "pending invitation") {
			c.JSON(http.StatusConflict, ErrorResponse{
				Error:   "invitation_conflict",
				Message: err.Error(),
				Code:    http.StatusConflict,
			})
		} else {
			c.JSON(http.StatusInternalServerError, ErrorResponse{
				Error:   "invitation_failed",
				Message: "Failed to create invitation: " + err.Error(),
				Code:    http.StatusInternalServerError,
			})
		}
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message":    "Invitation created successfully",
		"invitation": invitation,
	})
}

// AcceptInvitation accepts an organization invitation
func AcceptInvitation(c *gin.Context) {
	token := c.Param("token")
	if token == "" {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "missing_token",
			Message: "Invitation token is required",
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

	// Accept invitation
	err := organizationService.AcceptInvitation(token, currentUserID)
	if err != nil {
		if strings.Contains(err.Error(), "invitation not found") || strings.Contains(err.Error(), "invalid") {
			c.JSON(http.StatusNotFound, ErrorResponse{
				Error:   "invitation_not_found",
				Message: err.Error(),
				Code:    http.StatusNotFound,
			})
		} else if strings.Contains(err.Error(), "expired") {
			c.JSON(http.StatusBadRequest, ErrorResponse{
				Error:   "invitation_expired",
				Message: err.Error(),
				Code:    http.StatusBadRequest,
			})
		} else if strings.Contains(err.Error(), "already been accepted") || strings.Contains(err.Error(), "already a member") {
			c.JSON(http.StatusConflict, ErrorResponse{
				Error:   "invitation_conflict",
				Message: err.Error(),
				Code:    http.StatusConflict,
			})
		} else {
			c.JSON(http.StatusInternalServerError, ErrorResponse{
				Error:   "acceptance_failed",
				Message: "Failed to accept invitation: " + err.Error(),
				Code:    http.StatusInternalServerError,
			})
		}
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Invitation accepted successfully",
	})
}

// GetInvitationDetails gets invitation details by token (for invitation acceptance page)
func GetInvitationDetails(c *gin.Context) {
	token := c.Param("token")
	if token == "" {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "missing_token",
			Message: "Invitation token is required",
			Code:    http.StatusBadRequest,
		})
		return
	}

	// Get invitation details
	invitation, org, inviter, err := organizationService.GetInvitationByToken(token)
	if err != nil {
		if strings.Contains(err.Error(), "invitation not found") || strings.Contains(err.Error(), "invalid") {
			c.JSON(http.StatusNotFound, ErrorResponse{
				Error:   "invitation_not_found",
				Message: "Invitation not found or invalid",
				Code:    http.StatusNotFound,
			})
		} else {
			c.JSON(http.StatusInternalServerError, ErrorResponse{
				Error:   "lookup_failed",
				Message: "Failed to get invitation details: " + err.Error(),
				Code:    http.StatusInternalServerError,
			})
		}
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"invitation":   invitation,
		"organization": org,
		"inviter":      inviter,
	})
}

// ListInvitations lists pending invitations for an organization
func ListInvitations(c *gin.Context) {
	orgIDStr := c.Param("id")
	orgID, err := strconv.Atoi(orgIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_organization_id",
			Message: "Invalid organization ID",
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

	// List invitations
	invitations, err := organizationService.ListInvitations(orgID, currentUserID)
	if err != nil {
		if strings.Contains(err.Error(), "insufficient permissions") {
			c.JSON(http.StatusForbidden, ErrorResponse{
				Error:   "forbidden",
				Message: err.Error(),
				Code:    http.StatusForbidden,
			})
		} else {
			c.JSON(http.StatusInternalServerError, ErrorResponse{
				Error:   "list_failed",
				Message: "Failed to list invitations: " + err.Error(),
				Code:    http.StatusInternalServerError,
			})
		}
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"invitations": invitations,
	})
}

// CancelInvitation cancels a pending invitation
func CancelInvitation(c *gin.Context) {
	invitationIDStr := c.Param("invitation_id")
	invitationID, err := strconv.Atoi(invitationIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_invitation_id",
			Message: "Invalid invitation ID",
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

	// Cancel invitation
	err = organizationService.CancelInvitation(invitationID, currentUserID)
	if err != nil {
		if strings.Contains(err.Error(), "insufficient permissions") {
			c.JSON(http.StatusForbidden, ErrorResponse{
				Error:   "forbidden",
				Message: err.Error(),
				Code:    http.StatusForbidden,
			})
		} else if strings.Contains(err.Error(), "invitation not found") {
			c.JSON(http.StatusNotFound, ErrorResponse{
				Error:   "invitation_not_found",
				Message: err.Error(),
				Code:    http.StatusNotFound,
			})
		} else {
			c.JSON(http.StatusInternalServerError, ErrorResponse{
				Error:   "cancellation_failed",
				Message: "Failed to cancel invitation: " + err.Error(),
				Code:    http.StatusInternalServerError,
			})
		}
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Invitation cancelled successfully",
	})
}

// GetOrganizationStatistics returns statistics for an organization
func GetOrganizationStatistics(c *gin.Context) {
	orgIDStr := c.Param("id")
	orgID, err := strconv.Atoi(orgIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_organization_id",
			Message: "Invalid organization ID",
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

	// Check if user is a member or has admin privileges
	userRole, err := organizationService.GetUserRole(orgID, currentUserID)
	isMember := err == nil

	// Get current user to check admin privileges
	currentUser, err := userService.GetUser(currentUserID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "user_lookup_failed",
			Message: "Failed to verify user permissions",
			Code:    http.StatusInternalServerError,
		})
		return
	}

	// Allow access if user is member or admin/root
	if !isMember && !currentUser.IsAdmin() {
		c.JSON(http.StatusForbidden, ErrorResponse{
			Error:   "forbidden",
			Message: "Insufficient permissions to view organization statistics",
			Code:    http.StatusForbidden,
		})
		return
	}

	// Get statistics
	stats, err := organizationService.GetOrganizationStats(orgID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "statistics_failed",
			Message: "Failed to retrieve organization statistics: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	response := gin.H{
		"statistics": stats,
	}

	// Add user role if they are a member
	if isMember {
		response["user_role"] = userRole
	}

	c.JSON(http.StatusOK, response)
}

// GetMemberActivity returns recent activity for organization members
func GetMemberActivity(c *gin.Context) {
	orgIDStr := c.Param("id")
	orgID, err := strconv.Atoi(orgIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{
			Error:   "invalid_organization_id",
			Message: "Invalid organization ID",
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

	// Check if user is a member or has admin privileges
	userRole, err := organizationService.GetUserRole(orgID, currentUserID)
	isMember := err == nil

	// Get current user to check admin privileges
	currentUser, err := userService.GetUser(currentUserID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "user_lookup_failed",
			Message: "Failed to verify user permissions",
			Code:    http.StatusInternalServerError,
		})
		return
	}

	// Allow access if user is member or admin/root
	if !isMember && !currentUser.IsAdmin() {
		c.JSON(http.StatusForbidden, ErrorResponse{
			Error:   "forbidden",
			Message: "Insufficient permissions to view member activity",
			Code:    http.StatusForbidden,
		})
		return
	}

	// Parse limit parameter
	limit := 10
	if limitStr := c.Query("limit"); limitStr != "" {
		if parsedLimit, err := strconv.Atoi(limitStr); err == nil && parsedLimit > 0 && parsedLimit <= 50 {
			limit = parsedLimit
		}
	}

	// Get member activity
	activities, err := organizationService.GetMemberActivity(orgID, limit)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "activity_failed",
			Message: "Failed to retrieve member activity: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	response := gin.H{
		"activities": activities,
		"limit":      limit,
	}

	// Add user role if they are a member
	if isMember {
		response["user_role"] = userRole
	}

	c.JSON(http.StatusOK, response)
}