package handlers

import (
	"bytes"
	"context"
	"database/sql"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gorilla/mux"
	"github.com/rusik69/govnogit/backend/internal/models"
	"github.com/rusik69/govnogit/backend/internal/services"
)

func setupAuditTestDB(t *testing.T) *sql.DB {
	db, err := sql.Open("sqlite3", ":memory:")
	if err != nil {
		t.Fatalf("Failed to create test database: %v", err)
	}

	// Create required tables
	auditTableSQL := `
		CREATE TABLE IF NOT EXISTS audit_logs (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			user_id INTEGER NULL,
			action TEXT NOT NULL,
			resource TEXT DEFAULT '',
			resource_id INTEGER NULL,
			details TEXT DEFAULT '',
			ip_address TEXT DEFAULT '',
			user_agent TEXT DEFAULT '',
			success INTEGER DEFAULT 1,
			error_message TEXT NULL,
			created_at DATETIME DEFAULT CURRENT_TIMESTAMP
		);
	`
	
	usersTableSQL := `
		CREATE TABLE IF NOT EXISTS users (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			username TEXT NOT NULL UNIQUE,
			email TEXT NOT NULL UNIQUE,
			password_hash TEXT NOT NULL,
			role TEXT DEFAULT 'user',
			is_active INTEGER DEFAULT 1,
			created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
			updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
		);
	`

	if _, err := db.Exec(auditTableSQL); err != nil {
		t.Fatalf("Failed to create audit_logs table: %v", err)
	}
	
	if _, err := db.Exec(usersTableSQL); err != nil {
		t.Fatalf("Failed to create users table: %v", err)
	}

	return db
}

func setupAuditHandlerTest(t *testing.T) (*AuditHandler, func()) {
	db := setupAuditTestDB(t)
	
	auditService := services.NewAuditService(db)
	securityService := services.NewSecurityService(db, auditService)
	handler := NewAuditHandler(auditService, securityService)

	return handler, func() { db.Close() }
}

func TestAuditHandler_GetAuditLogs(t *testing.T) {
	handler, cleanup := setupAuditHandlerTest(t)
	defer cleanup()

	// Create test audit logs
	handler.auditService.LogAction(&[]int{1}[0], models.ActionUserLogin, "authentication", nil,
		map[string]interface{}{"method": "password"}, "192.168.1.1", "Mozilla/5.0", true, nil)
	handler.auditService.LogAction(&[]int{2}[0], models.ActionSecurityLoginFailed, "authentication", nil,
		map[string]interface{}{"reason": "invalid_password"}, "192.168.1.2", "Mozilla/5.0", false, nil)

	tests := []struct {
		name           string
		user           *models.User
		queryParams    string
		expectedStatus int
		expectedCount  int
	}{
		{
			name: "admin user can access audit logs",
			user: &models.User{ID: 1, Role: models.RoleAdmin},
			queryParams: "",
			expectedStatus: http.StatusOK,
			expectedCount: 2,
		},
		{
			name: "filter by user ID",
			user: &models.User{ID: 1, Role: models.RoleAdmin},
			queryParams: "?user_id=1",
			expectedStatus: http.StatusOK,
			expectedCount: 1,
		},
		{
			name: "filter by action",
			user: &models.User{ID: 1, Role: models.RoleAdmin},
			queryParams: "?action=user.login",
			expectedStatus: http.StatusOK,
			expectedCount: 1,
		},
		{
			name: "filter by success status",
			user: &models.User{ID: 1, Role: models.RoleAdmin},
			queryParams: "?success=false",
			expectedStatus: http.StatusOK,
			expectedCount: 1,
		},
		{
			name: "regular user cannot access audit logs",
			user: &models.User{ID: 2, Role: models.RoleUser},
			queryParams: "",
			expectedStatus: http.StatusUnauthorized,
		},
		{
			name: "unauthenticated user cannot access audit logs",
			user: nil,
			queryParams: "",
			expectedStatus: http.StatusUnauthorized,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req := httptest.NewRequest("GET", "/api/admin/audit-logs"+tt.queryParams, nil)
			
			// Add user to context if provided
			if tt.user != nil {
				ctx := context.WithValue(req.Context(), "user", tt.user)
				req = req.WithContext(ctx)
			}

			w := httptest.NewRecorder()
			handler.GetAuditLogs(w, req)

			if w.Code != tt.expectedStatus {
				t.Errorf("Expected status %d, got %d", tt.expectedStatus, w.Code)
				return
			}

			if tt.expectedStatus == http.StatusOK {
				var response map[string]interface{}
				if err := json.Unmarshal(w.Body.Bytes(), &response); err != nil {
					t.Errorf("Failed to unmarshal response: %v", err)
					return
				}

				logs, ok := response["logs"].([]interface{})
				if !ok {
					t.Errorf("Response missing logs array")
					return
				}

				if len(logs) != tt.expectedCount {
					t.Errorf("Expected %d logs, got %d", tt.expectedCount, len(logs))
				}
			}
		})
	}
}

func TestAuditHandler_GetUserActivityLogs(t *testing.T) {
	handler, cleanup := setupAuditHandlerTest(t)
	defer cleanup()

	// Create test user activity logs
	handler.auditService.LogUserActivity(1, "view_repository", "repository", "test details", "192.168.1.1", "Mozilla/5.0")
	handler.auditService.LogUserActivity(1, "create_repository", "repository", "test details", "192.168.1.1", "Mozilla/5.0")
	handler.auditService.LogUserActivity(2, "view_repository", "repository", "test details", "192.168.1.2", "Mozilla/5.0")

	tests := []struct {
		name           string
		user           *models.User
		targetUserID   string
		expectedStatus int
		expectedCount  int
	}{
		{
			name:           "admin can view user activity",
			user:           &models.User{ID: 1, Role: models.RoleAdmin},
			targetUserID:   "1",
			expectedStatus: http.StatusOK,
			expectedCount:  2,
		},
		{
			name:           "admin can view other user activity",
			user:           &models.User{ID: 1, Role: models.RoleAdmin},
			targetUserID:   "2",
			expectedStatus: http.StatusOK,
			expectedCount:  1,
		},
		{
			name:           "regular user cannot view activity",
			user:           &models.User{ID: 2, Role: models.RoleUser},
			targetUserID:   "1",
			expectedStatus: http.StatusUnauthorized,
		},
		{
			name:           "invalid user ID",
			user:           &models.User{ID: 1, Role: models.RoleAdmin},
			targetUserID:   "invalid",
			expectedStatus: http.StatusBadRequest,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req := httptest.NewRequest("GET", "/api/admin/users/"+tt.targetUserID+"/activity", nil)
			
			// Add user to context
			if tt.user != nil {
				ctx := context.WithValue(req.Context(), "user", tt.user)
				req = req.WithContext(ctx)
			}

			// Set up mux vars
			req = mux.SetURLVars(req, map[string]string{"id": tt.targetUserID})

			w := httptest.NewRecorder()
			handler.GetUserActivityLogs(w, req)

			if w.Code != tt.expectedStatus {
				t.Errorf("Expected status %d, got %d", tt.expectedStatus, w.Code)
				return
			}

			if tt.expectedStatus == http.StatusOK {
				var response map[string]interface{}
				if err := json.Unmarshal(w.Body.Bytes(), &response); err != nil {
					t.Errorf("Failed to unmarshal response: %v", err)
					return
				}

				logs, ok := response["logs"].([]interface{})
				if !ok {
					t.Errorf("Response missing logs array")
					return
				}

				if len(logs) != tt.expectedCount {
					t.Errorf("Expected %d logs, got %d", tt.expectedCount, len(logs))
				}
			}
		})
	}
}

func TestAuditHandler_ExportAuditLogs(t *testing.T) {
	handler, cleanup := setupAuditHandlerTest(t)
	defer cleanup()

	// Create test audit log
	handler.auditService.LogAction(&[]int{1}[0], models.ActionUserLogin, "authentication", nil,
		map[string]interface{}{"method": "password"}, "192.168.1.1", "Mozilla/5.0", true, nil)

	tests := []struct {
		name           string
		user           *models.User
		expectedStatus int
		checkCSV       bool
	}{
		{
			name:           "admin can export audit logs",
			user:           &models.User{ID: 1, Role: models.RoleAdmin},
			expectedStatus: http.StatusOK,
			checkCSV:       true,
		},
		{
			name:           "regular user cannot export audit logs",
			user:           &models.User{ID: 2, Role: models.RoleUser},
			expectedStatus: http.StatusUnauthorized,
			checkCSV:       false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req := httptest.NewRequest("GET", "/api/admin/audit-logs/export", nil)
			
			if tt.user != nil {
				ctx := context.WithValue(req.Context(), "user", tt.user)
				req = req.WithContext(ctx)
			}

			w := httptest.NewRecorder()
			handler.ExportAuditLogs(w, req)

			if w.Code != tt.expectedStatus {
				t.Errorf("Expected status %d, got %d", tt.expectedStatus, w.Code)
				return
			}

			if tt.checkCSV {
				// Verify CSV headers
				contentType := w.Header().Get("Content-Type")
				if contentType != "text/csv" {
					t.Errorf("Expected Content-Type text/csv, got %s", contentType)
				}

				// Verify CSV content
				csvContent := w.Body.String()
				if !strings.Contains(csvContent, "ID,User ID,Action,Resource") {
					t.Errorf("CSV missing expected headers")
				}
				if !strings.Contains(csvContent, "user.login") {
					t.Errorf("CSV missing expected data")
				}
			}
		})
	}
}

func TestAuditHandler_GetSecurityDashboard(t *testing.T) {
	handler, cleanup := setupAuditHandlerTest(t)
	defer cleanup()

	// Create some test security events
	handler.auditService.LogAction(&[]int{1}[0], models.ActionSecurityLoginFailed, "authentication", nil,
		map[string]interface{}{}, "192.168.1.1", "Mozilla/5.0", false, nil)
	handler.auditService.LogAction(&[]int{1}[0], models.ActionUserLogin, "authentication", nil,
		map[string]interface{}{}, "192.168.1.1", "Mozilla/5.0", true, nil)

	tests := []struct {
		name           string
		user           *models.User
		expectedStatus int
	}{
		{
			name:           "admin can access security dashboard",
			user:           &models.User{ID: 1, Role: models.RoleAdmin},
			expectedStatus: http.StatusOK,
		},
		{
			name:           "regular user cannot access security dashboard",
			user:           &models.User{ID: 2, Role: models.RoleUser},
			expectedStatus: http.StatusUnauthorized,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req := httptest.NewRequest("GET", "/api/admin/security/dashboard", nil)
			
			if tt.user != nil {
				ctx := context.WithValue(req.Context(), "user", tt.user)
				req = req.WithContext(ctx)
			}

			w := httptest.NewRecorder()
			handler.GetSecurityDashboard(w, req)

			if w.Code != tt.expectedStatus {
				t.Errorf("Expected status %d, got %d", tt.expectedStatus, w.Code)
				return
			}

			if tt.expectedStatus == http.StatusOK {
				var response map[string]interface{}
				if err := json.Unmarshal(w.Body.Bytes(), &response); err != nil {
					t.Errorf("Failed to unmarshal response: %v", err)
					return
				}

				// Verify dashboard structure
				if _, exists := response["statistics"]; !exists {
					t.Errorf("Dashboard missing statistics")
				}
				if _, exists := response["recent_events"]; !exists {
					t.Errorf("Dashboard missing recent_events")
				}
				if _, exists := response["active_threats"]; !exists {
					t.Errorf("Dashboard missing active_threats")
				}
			}
		})
	}
}

func TestAuditHandler_GetSecurityStatistics(t *testing.T) {
	handler, cleanup := setupAuditHandlerTest(t)
	defer cleanup()

	// Create test security events
	handler.auditService.LogAction(&[]int{1}[0], models.ActionSecurityLoginFailed, "authentication", nil,
		map[string]interface{}{}, "192.168.1.1", "Mozilla/5.0", false, nil)
	handler.auditService.LogAction(&[]int{1}[0], models.ActionUserLogin, "authentication", nil,
		map[string]interface{}{}, "192.168.1.1", "Mozilla/5.0", true, nil)

	tests := []struct {
		name           string
		user           *models.User
		queryParams    string
		expectedStatus int
	}{
		{
			name:           "admin can get security statistics",
			user:           &models.User{ID: 1, Role: models.RoleAdmin},
			queryParams:    "",
			expectedStatus: http.StatusOK,
		},
		{
			name:           "admin can get statistics with custom period",
			user:           &models.User{ID: 1, Role: models.RoleAdmin},
			queryParams:    "?days=30",
			expectedStatus: http.StatusOK,
		},
		{
			name:           "regular user cannot get security statistics",
			user:           &models.User{ID: 2, Role: models.RoleUser},
			queryParams:    "",
			expectedStatus: http.StatusUnauthorized,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req := httptest.NewRequest("GET", "/api/admin/security/statistics"+tt.queryParams, nil)
			
			if tt.user != nil {
				ctx := context.WithValue(req.Context(), "user", tt.user)
				req = req.WithContext(ctx)
			}

			w := httptest.NewRecorder()
			handler.GetSecurityStatistics(w, req)

			if w.Code != tt.expectedStatus {
				t.Errorf("Expected status %d, got %d", tt.expectedStatus, w.Code)
				return
			}

			if tt.expectedStatus == http.StatusOK {
				var response map[string]interface{}
				if err := json.Unmarshal(w.Body.Bytes(), &response); err != nil {
					t.Errorf("Failed to unmarshal response: %v", err)
					return
				}

				// Verify statistics structure
				if _, exists := response["statistics"]; !exists {
					t.Errorf("Response missing statistics")
				}
				if _, exists := response["period"]; !exists {
					t.Errorf("Response missing period")
				}
			}
		})
	}
}

func TestAuditHandler_CleanupOldLogs(t *testing.T) {
	handler, cleanup := setupAuditHandlerTest(t)
	defer cleanup()

	tests := []struct {
		name           string
		user           *models.User
		requestBody    map[string]interface{}
		expectedStatus int
	}{
		{
			name: "root user can cleanup old logs",
			user: &models.User{ID: 1, Role: models.RoleRoot},
			requestBody: map[string]interface{}{
				"retention_days": 90,
			},
			expectedStatus: http.StatusOK,
		},
		{
			name: "admin user cannot cleanup old logs",
			user: &models.User{ID: 2, Role: models.RoleAdmin},
			requestBody: map[string]interface{}{
				"retention_days": 90,
			},
			expectedStatus: http.StatusUnauthorized,
		},
		{
			name: "invalid retention period",
			user: &models.User{ID: 1, Role: models.RoleRoot},
			requestBody: map[string]interface{}{
				"retention_days": 15, // Less than minimum 30 days
			},
			expectedStatus: http.StatusBadRequest,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			body, _ := json.Marshal(tt.requestBody)
			req := httptest.NewRequest("POST", "/api/admin/audit-logs/cleanup", bytes.NewReader(body))
			req.Header.Set("Content-Type", "application/json")
			
			if tt.user != nil {
				ctx := context.WithValue(req.Context(), "user", tt.user)
				req = req.WithContext(ctx)
			}

			w := httptest.NewRecorder()
			handler.CleanupOldLogs(w, req)

			if w.Code != tt.expectedStatus {
				t.Errorf("Expected status %d, got %d", tt.expectedStatus, w.Code)
				return
			}

			if tt.expectedStatus == http.StatusOK {
				var response map[string]interface{}
				if err := json.Unmarshal(w.Body.Bytes(), &response); err != nil {
					t.Errorf("Failed to unmarshal response: %v", err)
					return
				}

				if _, exists := response["message"]; !exists {
					t.Errorf("Response missing success message")
				}
			}
		})
	}
}

func TestGetClientIP(t *testing.T) {
	tests := []struct {
		name           string
		headers        map[string]string
		remoteAddr     string
		expectedIP     string
	}{
		{
			name: "X-Forwarded-For header",
			headers: map[string]string{
				"X-Forwarded-For": "203.0.113.1, 192.168.1.1",
			},
			remoteAddr: "192.168.1.1:12345",
			expectedIP: "203.0.113.1",
		},
		{
			name: "X-Real-IP header",
			headers: map[string]string{
				"X-Real-IP": "203.0.113.2",
			},
			remoteAddr: "192.168.1.1:12345",
			expectedIP: "203.0.113.2",
		},
		{
			name:       "RemoteAddr fallback",
			headers:    map[string]string{},
			remoteAddr: "192.168.1.1:12345",
			expectedIP: "192.168.1.1",
		},
		{
			name:       "RemoteAddr without port",
			headers:    map[string]string{},
			remoteAddr: "192.168.1.1",
			expectedIP: "192.168.1.1",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req := httptest.NewRequest("GET", "/test", nil)
			req.RemoteAddr = tt.remoteAddr
			
			for key, value := range tt.headers {
				req.Header.Set(key, value)
			}

			ip := getClientIP(req)
			if ip != tt.expectedIP {
				t.Errorf("Expected IP %s, got %s", tt.expectedIP, ip)
			}
		})
	}
}