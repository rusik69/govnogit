package services

import (
	"database/sql"
	"strings"
	"testing"
	"time"

	"github.com/rusik69/govnogit/backend/internal/database"
	"github.com/rusik69/govnogit/backend/internal/models"
)

func setupAuditTestDB(t *testing.T) *sql.DB {
	config := database.GetTestDatabaseConfig()
	
	if err := database.InitDB(config); err != nil {
		t.Fatalf("Failed to initialize test database: %v", err)
	}

	// Run migrations
	if err := database.RunMigrations(); err != nil {
		t.Fatalf("Failed to run migrations: %v", err)
	}

	return database.GetDB()
}

func TestAuditService_LogAction(t *testing.T) {
	db := setupAuditTestDB(t)
	defer database.CloseDB()

	auditService := NewAuditService(db)

	tests := []struct {
		name         string
		userID       *int
		action       models.AuditAction
		resource     string
		resourceID   *int
		details      map[string]interface{}
		ipAddress    string
		userAgent    string
		success      bool
		errorMessage *string
		wantErr      bool
	}{
		{
			name:       "successful user login",
			userID:     &[]int{1}[0],
			action:     models.ActionUserLogin,
			resource:   "authentication",
			resourceID: nil,
			details: map[string]interface{}{
				"method": "password",
			},
			ipAddress: "192.168.1.1",
			userAgent: "Mozilla/5.0",
			success:   true,
			wantErr:   false,
		},
		{
			name:       "failed login attempt",
			userID:     nil,
			action:     models.ActionSecurityLoginFailed,
			resource:   "authentication",
			resourceID: nil,
			details: map[string]interface{}{
				"username": "testuser",
				"reason":   "invalid_password",
			},
			ipAddress: "192.168.1.1",
			userAgent: "Mozilla/5.0",
			success:   false,
			errorMessage: &[]string{"Invalid credentials"}[0],
			wantErr:   false,
		},
		{
			name:       "user role change",
			userID:     &[]int{1}[0],
			action:     models.ActionUserRoleChange,
			resource:   "user",
			resourceID: &[]int{2}[0],
			details: map[string]interface{}{
				"old_role": "user",
				"new_role": "admin",
			},
			ipAddress: "192.168.1.1",
			userAgent: "Mozilla/5.0",
			success:   true,
			wantErr:   false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := auditService.LogAction(tt.userID, tt.action, tt.resource, tt.resourceID,
				tt.details, tt.ipAddress, tt.userAgent, tt.success, tt.errorMessage)

			if (err != nil) != tt.wantErr {
				t.Errorf("LogAction() error = %v, wantErr %v", err, tt.wantErr)
				return
			}

			if !tt.wantErr {
				// Verify the log was created
				filter := &models.AuditLogFilter{
					Action: &tt.action,
					Limit:  1,
				}
				logs, err := auditService.GetAuditLogs(filter)
				if err != nil {
					t.Errorf("Failed to retrieve audit log: %v", err)
					return
				}

				if len(logs) != 1 {
					t.Errorf("Expected 1 audit log, got %d", len(logs))
					return
				}

				log := logs[0]
				if log.Action != tt.action {
					t.Errorf("Expected action %s, got %s", tt.action, log.Action)
				}
				if log.Resource != tt.resource {
					t.Errorf("Expected resource %s, got %s", tt.resource, log.Resource)
				}
				if log.Success != tt.success {
					t.Errorf("Expected success %t, got %t", tt.success, log.Success)
				}
				if log.IPAddress != tt.ipAddress {
					t.Errorf("Expected IP %s, got %s", tt.ipAddress, log.IPAddress)
				}
			}
		})
	}
}

func TestAuditService_GetAuditLogs(t *testing.T) {
	db := setupAuditTestDB(t)
	defer database.CloseDB()

	auditService := NewAuditService(db)

	// Create test data
	testLogs := []struct {
		userID    *int
		action    models.AuditAction
		resource  string
		ipAddress string
		success   bool
	}{
		{&[]int{1}[0], models.ActionUserLogin, "authentication", "192.168.1.1", true},
		{&[]int{1}[0], models.ActionUserLogout, "authentication", "192.168.1.1", true},
		{&[]int{2}[0], models.ActionSecurityLoginFailed, "authentication", "192.168.1.2", false},
		{&[]int{1}[0], models.ActionUserRoleChange, "user", "192.168.1.1", true},
	}

	for _, log := range testLogs {
		err := auditService.LogAction(log.userID, log.action, log.resource, nil,
			map[string]interface{}{}, log.ipAddress, "test-agent", log.success, nil)
		if err != nil {
			t.Fatalf("Failed to create test log: %v", err)
		}
	}

	tests := []struct {
		name        string
		filter      *models.AuditLogFilter
		expectedLen int
	}{
		{
			name:        "get all logs",
			filter:      &models.AuditLogFilter{Limit: 10},
			expectedLen: 4,
		},
		{
			name: "filter by user ID",
			filter: &models.AuditLogFilter{
				UserID: &[]int{1}[0],
				Limit:  10,
			},
			expectedLen: 3,
		},
		{
			name: "filter by action",
			filter: &models.AuditLogFilter{
				Action: &[]models.AuditAction{models.ActionUserLogin}[0],
				Limit:  10,
			},
			expectedLen: 1,
		},
		{
			name: "filter by success",
			filter: &models.AuditLogFilter{
				Success: &[]bool{false}[0],
				Limit:   10,
			},
			expectedLen: 1,
		},
		{
			name: "filter by IP address",
			filter: &models.AuditLogFilter{
				IPAddress: &[]string{"192.168.1.2"}[0],
				Limit:     10,
			},
			expectedLen: 1,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			logs, err := auditService.GetAuditLogs(tt.filter)
			if err != nil {
				t.Errorf("GetAuditLogs() error = %v", err)
				return
			}

			if len(logs) != tt.expectedLen {
				t.Errorf("Expected %d logs, got %d", tt.expectedLen, len(logs))
			}
		})
	}
}

func TestAuditService_LogUserActivity(t *testing.T) {
	db := setupAuditTestDB(t)
	defer database.CloseDB()

	auditService := NewAuditService(db)

	err := auditService.LogUserActivity(1, "view_repository", "repository", 
		"Repository: test-repo", "192.168.1.1", "Mozilla/5.0")
	if err != nil {
		t.Errorf("LogUserActivity() error = %v", err)
		return
	}

	// Verify the activity log was created
	logs, err := auditService.GetUserActivityLogs(1, 10, 0)
	if err != nil {
		t.Errorf("GetUserActivityLogs() error = %v", err)
		return
	}

	if len(logs) != 1 {
		t.Errorf("Expected 1 activity log, got %d", len(logs))
		return
	}

	log := logs[0]
	if log.UserID != 1 {
		t.Errorf("Expected user ID 1, got %d", log.UserID)
	}
	if log.Action != "view_repository" {
		t.Errorf("Expected action 'view_repository', got %s", log.Action)
	}
	if log.Resource != "repository" {
		t.Errorf("Expected resource 'repository', got %s", log.Resource)
	}
}

func TestAuditService_GetSecurityStatistics(t *testing.T) {
	db := setupAuditTestDB(t)
	defer database.CloseDB()

	auditService := NewAuditService(db)

	// Create test security events
	securityEvents := []models.AuditAction{
		models.ActionSecurityLoginFailed,
		models.ActionSecurityLoginFailed,
		models.ActionUserLogin,
		models.ActionUserLogin,
		models.ActionUserLogin,
		models.ActionUserRoleChange,
	}

	for _, action := range securityEvents {
		success := action != models.ActionSecurityLoginFailed
		err := auditService.LogAction(&[]int{1}[0], action, "test", nil,
			map[string]interface{}{}, "192.168.1.1", "test-agent", success, nil)
		if err != nil {
			t.Fatalf("Failed to create test event: %v", err)
		}
	}

	stats, err := auditService.GetSecurityStatistics(7)
	if err != nil {
		t.Errorf("GetSecurityStatistics() error = %v", err)
		return
	}

	// Verify statistics
	if stats["failed_logins"] != 2 {
		t.Errorf("Expected 2 failed logins, got %v", stats["failed_logins"])
	}
	if stats["successful_logins"] != 3 {
		t.Errorf("Expected 3 successful logins, got %v", stats["successful_logins"])
	}
	if stats["high_risk_actions"] != 1 {
		t.Errorf("Expected 1 high-risk action, got %v", stats["high_risk_actions"])
	}
}

func TestAuditService_ExportAuditLogs(t *testing.T) {
	db := setupAuditTestDB(t)
	defer database.CloseDB()

	auditService := NewAuditService(db)

	// Create test data
	err := auditService.LogAction(&[]int{1}[0], models.ActionUserLogin, "authentication", nil,
		map[string]interface{}{"method": "password"}, "192.168.1.1", "Mozilla/5.0", true, nil)
	if err != nil {
		t.Fatalf("Failed to create test log: %v", err)
	}

	filter := &models.AuditLogFilter{Limit: 100}
	csvData, err := auditService.ExportAuditLogs(filter)
	if err != nil {
		t.Errorf("ExportAuditLogs() error = %v", err)
		return
	}

	csvStr := string(csvData)
	if !strings.Contains(csvStr, "ID,User ID,Action,Resource") {
		t.Errorf("CSV export missing expected headers")
	}
	if !strings.Contains(csvStr, "user.login") {
		t.Errorf("CSV export missing expected data")
	}
}

func TestAuditService_CleanupOldLogs(t *testing.T) {
	db := setupAuditTestDB(t)
	defer database.CloseDB()

	auditService := NewAuditService(db)

	// Create old and new logs
	oldTime := time.Now().AddDate(0, 0, -100) // 100 days ago
	newTime := time.Now()

	// Insert old log directly to control timestamp
	_, err := db.Exec(`
		INSERT INTO audit_logs (user_id, action, resource, details, ip_address, user_agent, success, created_at)
		VALUES (1, 'user.login', 'authentication', '{}', '192.168.1.1', 'test', true, ?)
	`, oldTime)
	if err != nil {
		t.Fatalf("Failed to insert old log: %v", err)
	}

	// Insert new log
	err = auditService.LogAction(&[]int{1}[0], models.ActionUserLogin, "authentication", nil,
		map[string]interface{}{}, "192.168.1.1", "test", true, nil)
	if err != nil {
		t.Fatalf("Failed to insert new log: %v", err)
	}

	// Cleanup logs older than 30 days
	err = auditService.CleanupOldLogs(30)
	if err != nil {
		t.Errorf("CleanupOldLogs() error = %v", err)
		return
	}

	// Verify only new log remains
	filter := &models.AuditLogFilter{Limit: 10}
	logs, err := auditService.GetAuditLogs(filter)
	if err != nil {
		t.Errorf("Failed to get logs after cleanup: %v", err)
		return
	}

	if len(logs) != 1 {
		t.Errorf("Expected 1 log after cleanup, got %d", len(logs))
	}

	// Verify the remaining log is the new one
	if logs[0].CreatedAt.Before(newTime.Add(-time.Minute)) {
		t.Errorf("Remaining log appears to be old")
	}
}

func TestAuditLog_IsHighRisk(t *testing.T) {
	tests := []struct {
		name     string
		action   models.AuditAction
		expected bool
	}{
		{"user delete is high risk", models.ActionUserDelete, true},
		{"role change is high risk", models.ActionUserRoleChange, true},
		{"system config is high risk", models.ActionSystemConfigUpdate, true},
		{"user login is not high risk", models.ActionUserLogin, false},
		{"user logout is not high risk", models.ActionUserLogout, false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			log := &models.AuditLog{Action: tt.action}
			if got := log.IsHighRisk(); got != tt.expected {
				t.Errorf("IsHighRisk() = %v, want %v", got, tt.expected)
			}
		})
	}
}

func TestAuditLog_IsSecurityEvent(t *testing.T) {
	tests := []struct {
		name     string
		action   models.AuditAction
		expected bool
	}{
		{"login failed is security event", models.ActionSecurityLoginFailed, true},
		{"brute force is security event", models.ActionSecurityBruteForce, true},
		{"suspicious IP is security event", models.ActionSecuritySuspiciousIP, true},
		{"user login is not security event", models.ActionUserLogin, false},
		{"user create is not security event", models.ActionUserCreate, false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			log := &models.AuditLog{Action: tt.action}
			if got := log.IsSecurityEvent(); got != tt.expected {
				t.Errorf("IsSecurityEvent() = %v, want %v", got, tt.expected)
			}
		})
	}
}

func TestAuditLog_GetSeverity(t *testing.T) {
	tests := []struct {
		name     string
		action   models.AuditAction
		expected models.SecuritySeverity
	}{
		{"brute force is critical", models.ActionSecurityBruteForce, models.SeverityCritical},
		{"session hijack is critical", models.ActionSecuritySessionHijack, models.SeverityCritical},
		{"suspicious IP is high", models.ActionSecuritySuspiciousIP, models.SeverityHigh},
		{"login failed is medium", models.ActionSecurityLoginFailed, models.SeverityMedium},
		{"user delete is high (high risk)", models.ActionUserDelete, models.SeverityHigh},
		{"user login is low", models.ActionUserLogin, models.SeverityLow},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			log := &models.AuditLog{Action: tt.action}
			if got := log.GetSeverity(); got != tt.expected {
				t.Errorf("GetSeverity() = %v, want %v", got, tt.expected)
			}
		})
	}
}