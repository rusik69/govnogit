package handlers

import (
	"net/http"
	"strconv"
	"time"

	"github.com/rusik69/govnogit/backend/internal/middleware"
	"github.com/rusik69/govnogit/backend/internal/services"
	"github.com/gin-gonic/gin"
)

var adminService *services.AdminService

// InitAdminService initializes the admin service
func InitAdminService() {
	adminService = services.NewAdminService()
}

// BulkUserActionRequest represents a bulk action request for users
type BulkUserActionRequest struct {
	UserIDs []int  `json:"user_ids" binding:"required"`
	Action  string `json:"action" binding:"required"`
}

// BulkOrganizationActionRequest represents a bulk action request for organizations
type BulkOrganizationActionRequest struct {
	OrganizationIDs []int  `json:"organization_ids" binding:"required"`
	Action          string `json:"action" binding:"required"`
}

// GetSystemStatistics returns comprehensive system statistics for admin dashboard
func GetSystemStatistics(c *gin.Context) {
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
	if !userService.CanManageSystem(currentUserID) {
		c.JSON(http.StatusForbidden, ErrorResponse{
			Error:   "forbidden",
			Message: "Insufficient permissions to view system statistics",
			Code:    http.StatusForbidden,
		})
		return
	}

	// Get system statistics
	stats, err := adminService.GetSystemStatistics()
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "statistics_failed",
			Message: "Failed to retrieve system statistics: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"statistics": stats,
	})
}

// GetUserActivityLogs returns user activity monitoring data
func GetUserActivityLogs(c *gin.Context) {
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
	if !userService.CanManageUsers(currentUserID) {
		c.JSON(http.StatusForbidden, ErrorResponse{
			Error:   "forbidden",
			Message: "Insufficient permissions to view user activity",
			Code:    http.StatusForbidden,
		})
		return
	}

	// Parse pagination parameters
	limit := 50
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

	// Parse time range parameters
	var startTime, endTime *time.Time
	if startStr := c.Query("start_time"); startStr != "" {
		if parsed, err := time.Parse(time.RFC3339, startStr); err == nil {
			startTime = &parsed
		}
	}
	if endStr := c.Query("end_time"); endStr != "" {
		if parsed, err := time.Parse(time.RFC3339, endStr); err == nil {
			endTime = &parsed
		}
	}

	// Get user activity logs
	logs, total, err := adminService.GetUserActivityLogs(limit, offset, startTime, endTime)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "activity_logs_failed",
			Message: "Failed to retrieve user activity logs: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"logs":        logs,
		"total":       total,
		"limit":       limit,
		"offset":      offset,
		"page":        (offset / limit) + 1,
		"total_pages": (total + limit - 1) / limit,
	})
}

// GetAuditLogs returns audit log entries for security monitoring
func GetAuditLogs(c *gin.Context) {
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
	if !userService.CanManageSystem(currentUserID) {
		c.JSON(http.StatusForbidden, ErrorResponse{
			Error:   "forbidden",
			Message: "Insufficient permissions to view audit logs",
			Code:    http.StatusForbidden,
		})
		return
	}

	// Parse pagination parameters
	limit := 50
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

	// Parse filter parameters
	action := c.Query("action")
	userIDStr := c.Query("user_id")
	var userID *int
	if userIDStr != "" {
		if parsed, err := strconv.Atoi(userIDStr); err == nil {
			userID = &parsed
		}
	}

	// Parse time range parameters
	var startTime, endTime *time.Time
	if startStr := c.Query("start_time"); startStr != "" {
		if parsed, err := time.Parse(time.RFC3339, startStr); err == nil {
			startTime = &parsed
		}
	}
	if endStr := c.Query("end_time"); endStr != "" {
		if parsed, err := time.Parse(time.RFC3339, endStr); err == nil {
			endTime = &parsed
		}
	}

	// Get audit logs
	logs, total, err := adminService.GetAuditLogs(limit, offset, action, userID, startTime, endTime)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "audit_logs_failed",
			Message: "Failed to retrieve audit logs: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"logs":        logs,
		"total":       total,
		"limit":       limit,
		"offset":      offset,
		"page":        (offset / limit) + 1,
		"total_pages": (total + limit - 1) / limit,
	})
}

// GetOrganizationOversight returns organization oversight data for admin management
func GetOrganizationOversight(c *gin.Context) {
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
	if !userService.CanManageUsers(currentUserID) {
		c.JSON(http.StatusForbidden, ErrorResponse{
			Error:   "forbidden",
			Message: "Insufficient permissions to view organization oversight",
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

	// Get organization oversight data
	oversight, total, err := adminService.GetOrganizationOversight(limit, offset)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "oversight_failed",
			Message: "Failed to retrieve organization oversight: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"organizations": oversight,
		"total":         total,
		"limit":         limit,
		"offset":        offset,
		"page":          (offset / limit) + 1,
		"total_pages":   (total + limit - 1) / limit,
	})
}

// GetSystemHealthMetrics returns system health and performance metrics
func GetSystemHealthMetrics(c *gin.Context) {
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
	if !userService.CanManageSystem(currentUserID) {
		c.JSON(http.StatusForbidden, ErrorResponse{
			Error:   "forbidden",
			Message: "Insufficient permissions to view system health metrics",
			Code:    http.StatusForbidden,
		})
		return
	}

	// Get system health metrics
	metrics, err := adminService.GetSystemHealthMetrics()
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "health_metrics_failed",
			Message: "Failed to retrieve system health metrics: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"metrics": metrics,
	})
}

// BulkUserActions performs bulk actions on multiple users
func BulkUserActions(c *gin.Context) {
	var req BulkUserActionRequest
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

	// Check if user has admin privileges
	if !userService.CanManageUsers(currentUserID) {
		c.JSON(http.StatusForbidden, ErrorResponse{
			Error:   "forbidden",
			Message: "Insufficient permissions to perform bulk user actions",
			Code:    http.StatusForbidden,
		})
		return
	}

	// Perform bulk action
	results, err := adminService.BulkUserActions(req.UserIDs, req.Action, currentUserID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "bulk_action_failed",
			Message: "Failed to perform bulk user action: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Bulk user action completed",
		"results": results,
	})
}

// BulkOrganizationActions performs bulk actions on multiple organizations
func BulkOrganizationActions(c *gin.Context) {
	var req BulkOrganizationActionRequest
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

	// Check if user has admin privileges
	if !userService.CanManageSystem(currentUserID) {
		c.JSON(http.StatusForbidden, ErrorResponse{
			Error:   "forbidden",
			Message: "Insufficient permissions to perform bulk organization actions",
			Code:    http.StatusForbidden,
		})
		return
	}

	// Perform bulk action
	results, err := adminService.BulkOrganizationActions(req.OrganizationIDs, req.Action, currentUserID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "bulk_action_failed",
			Message: "Failed to perform bulk organization action: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Bulk organization action completed",
		"results": results,
	})
}

// GetSystemConfiguration returns current system configuration
func GetSystemConfiguration(c *gin.Context) {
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
	if !userService.CanManageSystem(currentUserID) {
		c.JSON(http.StatusForbidden, ErrorResponse{
			Error:   "forbidden",
			Message: "Insufficient permissions to view system configuration",
			Code:    http.StatusForbidden,
		})
		return
	}

	// Get system configuration
	config, err := adminService.GetSystemConfiguration()
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "config_failed",
			Message: "Failed to retrieve system configuration: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"configuration": config,
	})
}

// GetDashboardSummary returns a summary of key metrics for the admin dashboard
func GetDashboardSummary(c *gin.Context) {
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
	if !userService.CanManageUsers(currentUserID) {
		c.JSON(http.StatusForbidden, ErrorResponse{
			Error:   "forbidden",
			Message: "Insufficient permissions to view dashboard summary",
			Code:    http.StatusForbidden,
		})
		return
	}

	// Get dashboard summary
	summary, err := adminService.GetDashboardSummary()
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "summary_failed",
			Message: "Failed to retrieve dashboard summary: " + err.Error(),
			Code:    http.StatusInternalServerError,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"summary": summary,
	})
}