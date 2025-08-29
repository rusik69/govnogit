package handlers

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gorilla/mux"
	"github.com/rusik69/govnogit/backend/internal/models"
	"github.com/rusik69/govnogit/backend/internal/services"
)

// AuditHandler handles audit log related HTTP requests
type AuditHandler struct {
	auditService    *services.AuditService
	securityService *services.SecurityService
}

// NewAuditHandler creates a new audit handler
func NewAuditHandler(auditService *services.AuditService, securityService *services.SecurityService) *AuditHandler {
	return &AuditHandler{
		auditService:    auditService,
		securityService: securityService,
	}
}

// GetAuditLogs handles GET /api/admin/audit-logs
func (h *AuditHandler) GetAuditLogs(w http.ResponseWriter, r *http.Request) {
	// Check if user has admin privileges
	user := getUserFromContext(r.Context())
	if user == nil || !user.IsAdmin() {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	// Parse query parameters
	filter := &models.AuditLogFilter{
		Limit:  50, // Default limit
		Offset: 0,
	}

	if userIDStr := r.URL.Query().Get("user_id"); userIDStr != "" {
		if userID, err := strconv.Atoi(userIDStr); err == nil {
			filter.UserID = &userID
		}
	}

	if actionStr := r.URL.Query().Get("action"); actionStr != "" {
		action := models.AuditAction(actionStr)
		filter.Action = &action
	}

	if resource := r.URL.Query().Get("resource"); resource != "" {
		filter.Resource = &resource
	}

	if resourceIDStr := r.URL.Query().Get("resource_id"); resourceIDStr != "" {
		if resourceID, err := strconv.Atoi(resourceIDStr); err == nil {
			filter.ResourceID = &resourceID
		}
	}

	if successStr := r.URL.Query().Get("success"); successStr != "" {
		if success, err := strconv.ParseBool(successStr); err == nil {
			filter.Success = &success
		}
	}

	if startDateStr := r.URL.Query().Get("start_date"); startDateStr != "" {
		if startDate, err := time.Parse(time.RFC3339, startDateStr); err == nil {
			filter.StartDate = &startDate
		}
	}

	if endDateStr := r.URL.Query().Get("end_date"); endDateStr != "" {
		if endDate, err := time.Parse(time.RFC3339, endDateStr); err == nil {
			filter.EndDate = &endDate
		}
	}

	if ipAddress := r.URL.Query().Get("ip_address"); ipAddress != "" {
		filter.IPAddress = &ipAddress
	}

	if limitStr := r.URL.Query().Get("limit"); limitStr != "" {
		if limit, err := strconv.Atoi(limitStr); err == nil && limit > 0 && limit <= 1000 {
			filter.Limit = limit
		}
	}

	if offsetStr := r.URL.Query().Get("offset"); offsetStr != "" {
		if offset, err := strconv.Atoi(offsetStr); err == nil && offset >= 0 {
			filter.Offset = offset
		}
	}

	// Get audit logs
	logs, err := h.auditService.GetAuditLogs(filter)
	if err != nil {
		http.Error(w, fmt.Sprintf("Failed to get audit logs: %v", err), http.StatusInternalServerError)
		return
	}

	// Log this admin action
	h.auditService.LogAction(&user.ID, models.ActionSystemConfigUpdate, "audit_logs", nil,
		map[string]interface{}{
			"action": "view_audit_logs",
			"filter": filter,
		}, getClientIP(r), r.UserAgent(), true, nil)

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"logs":  logs,
		"count": len(logs),
	})
}

// GetUserActivityLogs handles GET /api/admin/users/{id}/activity
func (h *AuditHandler) GetUserActivityLogs(w http.ResponseWriter, r *http.Request) {
	// Check if user has admin privileges
	user := getUserFromContext(r.Context())
	if user == nil || !user.IsAdmin() {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	// Get user ID from URL
	vars := mux.Vars(r)
	userIDStr := vars["id"]
	userID, err := strconv.Atoi(userIDStr)
	if err != nil {
		http.Error(w, "Invalid user ID", http.StatusBadRequest)
		return
	}

	// Parse pagination parameters
	limit := 50
	offset := 0

	if limitStr := r.URL.Query().Get("limit"); limitStr != "" {
		if l, err := strconv.Atoi(limitStr); err == nil && l > 0 && l <= 1000 {
			limit = l
		}
	}

	if offsetStr := r.URL.Query().Get("offset"); offsetStr != "" {
		if o, err := strconv.Atoi(offsetStr); err == nil && o >= 0 {
			offset = o
		}
	}

	// Get user activity logs
	logs, err := h.auditService.GetUserActivityLogs(userID, limit, offset)
	if err != nil {
		http.Error(w, fmt.Sprintf("Failed to get user activity logs: %v", err), http.StatusInternalServerError)
		return
	}

	// Log this admin action
	h.auditService.LogAction(&user.ID, models.ActionSystemConfigUpdate, "user_activity", &userID,
		map[string]interface{}{
			"action":     "view_user_activity",
			"target_user": userID,
		}, getClientIP(r), r.UserAgent(), true, nil)

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"logs":  logs,
		"count": len(logs),
	})
}

// ExportAuditLogs handles GET /api/admin/audit-logs/export
func (h *AuditHandler) ExportAuditLogs(w http.ResponseWriter, r *http.Request) {
	// Check if user has admin privileges
	user := getUserFromContext(r.Context())
	if user == nil || !user.IsAdmin() {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	// Parse export parameters (similar to GetAuditLogs)
	filter := &models.AuditLogFilter{
		Limit: 10000, // Higher limit for export
	}

	// Apply same filters as GetAuditLogs
	if userIDStr := r.URL.Query().Get("user_id"); userIDStr != "" {
		if userID, err := strconv.Atoi(userIDStr); err == nil {
			filter.UserID = &userID
		}
	}

	if actionStr := r.URL.Query().Get("action"); actionStr != "" {
		action := models.AuditAction(actionStr)
		filter.Action = &action
	}

	if startDateStr := r.URL.Query().Get("start_date"); startDateStr != "" {
		if startDate, err := time.Parse(time.RFC3339, startDateStr); err == nil {
			filter.StartDate = &startDate
		}
	}

	if endDateStr := r.URL.Query().Get("end_date"); endDateStr != "" {
		if endDate, err := time.Parse(time.RFC3339, endDateStr); err == nil {
			filter.EndDate = &endDate
		}
	}

	// Export audit logs
	csvData, err := h.auditService.ExportAuditLogs(filter)
	if err != nil {
		http.Error(w, fmt.Sprintf("Failed to export audit logs: %v", err), http.StatusInternalServerError)
		return
	}

	// Log this admin action
	h.auditService.LogAction(&user.ID, models.ActionSystemConfigUpdate, "audit_logs", nil,
		map[string]interface{}{
			"action": "export_audit_logs",
			"filter": filter,
		}, getClientIP(r), r.UserAgent(), true, nil)

	// Set headers for file download
	filename := fmt.Sprintf("audit_logs_%s.csv", time.Now().Format("2006-01-02_15-04-05"))
	w.Header().Set("Content-Type", "text/csv")
	w.Header().Set("Content-Disposition", fmt.Sprintf("attachment; filename=%s", filename))
	w.Header().Set("Content-Length", strconv.Itoa(len(csvData)))

	w.Write(csvData)
}

// GetSecurityDashboard handles GET /api/admin/security/dashboard
func (h *AuditHandler) GetSecurityDashboard(w http.ResponseWriter, r *http.Request) {
	// Check if user has admin privileges
	user := getUserFromContext(r.Context())
	if user == nil || !user.IsAdmin() {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	// Get security dashboard data
	dashboard, err := h.securityService.GetSecurityDashboard()
	if err != nil {
		http.Error(w, fmt.Sprintf("Failed to get security dashboard: %v", err), http.StatusInternalServerError)
		return
	}

	// Log this admin action
	h.auditService.LogAction(&user.ID, models.ActionSystemConfigUpdate, "security_dashboard", nil,
		map[string]interface{}{
			"action": "view_security_dashboard",
		}, getClientIP(r), r.UserAgent(), true, nil)

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(dashboard)
}

// GetSecurityStatistics handles GET /api/admin/security/statistics
func (h *AuditHandler) GetSecurityStatistics(w http.ResponseWriter, r *http.Request) {
	// Check if user has admin privileges
	user := getUserFromContext(r.Context())
	if user == nil || !user.IsAdmin() {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	// Parse days parameter
	days := 7 // Default to 7 days
	if daysStr := r.URL.Query().Get("days"); daysStr != "" {
		if d, err := strconv.Atoi(daysStr); err == nil && d > 0 && d <= 365 {
			days = d
		}
	}

	// Get security statistics
	stats, err := h.auditService.GetSecurityStatistics(days)
	if err != nil {
		http.Error(w, fmt.Sprintf("Failed to get security statistics: %v", err), http.StatusInternalServerError)
		return
	}

	// Log this admin action
	h.auditService.LogAction(&user.ID, models.ActionSystemConfigUpdate, "security_statistics", nil,
		map[string]interface{}{
			"action": "view_security_statistics",
			"days":   days,
		}, getClientIP(r), r.UserAgent(), true, nil)

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"statistics": stats,
		"period":     fmt.Sprintf("%d days", days),
	})
}

// CleanupOldLogs handles POST /api/admin/audit-logs/cleanup
func (h *AuditHandler) CleanupOldLogs(w http.ResponseWriter, r *http.Request) {
	// Check if user has root privileges (this is a sensitive operation)
	user := getUserFromContext(r.Context())
	if user == nil || !user.IsRoot() {
		http.Error(w, "Unauthorized - Root access required", http.StatusUnauthorized)
		return
	}

	// Parse request body
	var request struct {
		RetentionDays int `json:"retention_days"`
	}

	if err := json.NewDecoder(r.Body).Decode(&request); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	// Validate retention days (minimum 30 days for compliance)
	if request.RetentionDays < 30 {
		http.Error(w, "Retention period must be at least 30 days", http.StatusBadRequest)
		return
	}

	// Perform cleanup
	err := h.auditService.CleanupOldLogs(request.RetentionDays)
	if err != nil {
		// Log the failed attempt
		errorMsg := err.Error()
		h.auditService.LogAction(&user.ID, models.ActionSystemMaintenance, "audit_logs", nil,
			map[string]interface{}{
				"action":         "cleanup_old_logs",
				"retention_days": request.RetentionDays,
			}, getClientIP(r), r.UserAgent(), false, &errorMsg)

		http.Error(w, fmt.Sprintf("Failed to cleanup old logs: %v", err), http.StatusInternalServerError)
		return
	}

	// Log successful cleanup
	h.auditService.LogAction(&user.ID, models.ActionSystemMaintenance, "audit_logs", nil,
		map[string]interface{}{
			"action":         "cleanup_old_logs",
			"retention_days": request.RetentionDays,
		}, getClientIP(r), r.UserAgent(), true, nil)

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "Old logs cleaned up successfully",
		"retention_days": request.RetentionDays,
	})
}

// getClientIP extracts the client IP address from the request
func getClientIP(r *http.Request) string {
	// Check X-Forwarded-For header first (for load balancers/proxies)
	if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
		// X-Forwarded-For can contain multiple IPs, take the first one
		if idx := strings.Index(xff, ","); idx != -1 {
			return strings.TrimSpace(xff[:idx])
		}
		return strings.TrimSpace(xff)
	}

	// Check X-Real-IP header
	if xri := r.Header.Get("X-Real-IP"); xri != "" {
		return strings.TrimSpace(xri)
	}

	// Fall back to RemoteAddr
	if idx := strings.LastIndex(r.RemoteAddr, ":"); idx != -1 {
		return r.RemoteAddr[:idx]
	}

	return r.RemoteAddr
}

// getUserFromContext extracts the user from the request context
// This assumes the authentication middleware sets the user in the context
func getUserFromContext(ctx context.Context) *models.User {
	if user, ok := ctx.Value("user").(*models.User); ok {
		return user
	}
	return nil
}