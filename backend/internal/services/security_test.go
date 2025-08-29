package services

import (
	"testing"
	"time"

	"github.com/rusik69/govnogit/backend/internal/database"
	"github.com/rusik69/govnogit/backend/internal/models"
)

func TestSecurityService_MonitorLoginAttempt(t *testing.T) {
	db := setupAuditTestDB(t)
	defer database.CloseDB()

	auditService := NewAuditService(db)
	securityService := NewSecurityService(db, auditService)

	tests := []struct {
		name      string
		ipAddress string
		userID    *int
		success   bool
		userAgent string
		attempts  int // Number of attempts to make
	}{
		{
			name:      "successful login",
			ipAddress: "192.168.1.1",
			userID:    &[]int{1}[0],
			success:   true,
			userAgent: "Mozilla/5.0",
			attempts:  1,
		},
		{
			name:      "single failed login",
			ipAddress: "192.168.1.2",
			userID:    &[]int{1}[0],
			success:   false,
			userAgent: "Mozilla/5.0",
			attempts:  1,
		},
		{
			name:      "multiple failed logins (brute force)",
			ipAddress: "192.168.1.3",
			userID:    &[]int{1}[0],
			success:   false,
			userAgent: "Mozilla/5.0",
			attempts:  6, // Should trigger brute force detection
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			// Make the specified number of attempts
			for i := 0; i < tt.attempts; i++ {
				securityService.MonitorLoginAttempt(tt.ipAddress, tt.userID, tt.success, tt.userAgent)
			}

			// For brute force test, verify that audit logs were created
			if tt.attempts >= 5 && !tt.success {
				// Check if brute force event was logged
				filter := &models.AuditLogFilter{
					Action: &[]models.AuditAction{models.ActionSecurityBruteForce}[0],
					Limit:  1,
				}
				logs, err := auditService.GetAuditLogs(filter)
				if err != nil {
					t.Errorf("Failed to get audit logs: %v", err)
					return
				}

				if len(logs) == 0 {
					t.Errorf("Expected brute force event to be logged")
				}
			}

			// Verify login attempts are tracked
			securityService.mutex.RLock()
			if tt.success {
				// Successful login should clear failed attempts
				if _, exists := securityService.loginAttempts[tt.ipAddress]; exists {
					t.Errorf("Expected failed attempts to be cleared after successful login")
				}
			} else {
				// Failed login should be tracked
				if attempts, exists := securityService.loginAttempts[tt.ipAddress]; exists {
					if len(attempts) != tt.attempts {
						t.Errorf("Expected %d failed attempts, got %d", tt.attempts, len(attempts))
					}
				} else if tt.attempts > 0 {
					t.Errorf("Expected failed attempts to be tracked")
				}
			}
			securityService.mutex.RUnlock()
		})
	}
}

func TestSecurityService_MonitorSessionActivity(t *testing.T) {
	db := setupAuditTestDB(t)
	defer database.CloseDB()

	auditService := NewAuditService(db)
	securityService := NewSecurityService(db, auditService)

	// Test normal session activity
	securityService.MonitorSessionActivity(1, "192.168.1.1", "Mozilla/5.0", "view_repository")

	// Verify user activity was logged
	logs, err := auditService.GetUserActivityLogs(1, 10, 0)
	if err != nil {
		t.Errorf("Failed to get user activity logs: %v", err)
		return
	}

	if len(logs) != 1 {
		t.Errorf("Expected 1 activity log, got %d", len(logs))
		return
	}

	if logs[0].Action != "view_repository" {
		t.Errorf("Expected action 'view_repository', got %s", logs[0].Action)
	}
}

func TestSecurityService_MonitorPrivilegeEscalation(t *testing.T) {
	db := setupAuditTestDB(t)
	defer database.CloseDB()

	auditService := NewAuditService(db)
	securityService := NewSecurityService(db, auditService)

	tests := []struct {
		name        string
		actorUserID int
		targetUserID int
		oldRole     models.UserRole
		newRole     models.UserRole
		expectAlert bool
	}{
		{
			name:        "normal role change",
			actorUserID: 1,
			targetUserID: 2,
			oldRole:     models.RoleUser,
			newRole:     models.RoleAdmin,
			expectAlert: false,
		},
		{
			name:        "root role assignment (suspicious)",
			actorUserID: 1,
			targetUserID: 2,
			oldRole:     models.RoleUser,
			newRole:     models.RoleRoot,
			expectAlert: true,
		},
		{
			name:        "root role removal (suspicious)",
			actorUserID: 1,
			targetUserID: 2,
			oldRole:     models.RoleRoot,
			newRole:     models.RoleUser,
			expectAlert: true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			securityService.MonitorPrivilegeEscalation(tt.actorUserID, tt.targetUserID, 
				tt.oldRole, tt.newRole, "192.168.1.1", "Mozilla/5.0")

			// Check if appropriate audit log was created
			var expectedAction models.AuditAction
			if tt.expectAlert {
				expectedAction = models.ActionSecurityUnauthorized
			} else {
				expectedAction = models.ActionUserRoleChange
			}

			filter := &models.AuditLogFilter{
				Action: &expectedAction,
				Limit:  1,
			}
			logs, err := auditService.GetAuditLogs(filter)
			if err != nil {
				t.Errorf("Failed to get audit logs: %v", err)
				return
			}

			if len(logs) == 0 {
				t.Errorf("Expected audit log for action %s", expectedAction)
				return
			}

			log := logs[0]
			if tt.expectAlert && log.Success {
				t.Errorf("Expected security alert (success=false), got success=true")
			}
			if !tt.expectAlert && !log.Success {
				t.Errorf("Expected normal operation (success=true), got success=false")
			}
		})
	}
}

func TestSecurityService_MonitorDataAccess(t *testing.T) {
	db := setupAuditTestDB(t)
	defer database.CloseDB()

	auditService := NewAuditService(db)
	securityService := NewSecurityService(db, auditService)

	// Test normal data access
	resourceID := 1
	securityService.MonitorDataAccess(1, "repository", &resourceID, "view", "192.168.1.1", "Mozilla/5.0")

	// Verify user activity was logged
	logs, err := auditService.GetUserActivityLogs(1, 10, 0)
	if err != nil {
		t.Errorf("Failed to get user activity logs: %v", err)
		return
	}

	if len(logs) != 1 {
		t.Errorf("Expected 1 activity log, got %d", len(logs))
		return
	}

	if logs[0].Resource != "repository" {
		t.Errorf("Expected resource 'repository', got %s", logs[0].Resource)
	}
}

func TestSecurityService_isSuspiciousIP(t *testing.T) {
	db := setupAuditTestDB(t)
	defer database.CloseDB()

	auditService := NewAuditService(db)
	securityService := NewSecurityService(db, auditService)

	tests := []struct {
		name      string
		ipAddress string
		expected  bool
	}{
		{"valid private IP", "192.168.1.1", false},
		{"localhost", "127.0.0.1", false},
		{"invalid IP format", "invalid-ip", true},
		{"tor exit node pattern", "tor-exit-node.example.com", true},
		{"proxy pattern", "proxy.example.com", true},
		{"vpn pattern", "vpn.example.com", true},
		{"normal public IP", "8.8.8.8", false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result := securityService.isSuspiciousIP(tt.ipAddress)
			if result != tt.expected {
				t.Errorf("isSuspiciousIP(%s) = %v, want %v", tt.ipAddress, result, tt.expected)
			}
		})
	}
}

func TestSecurityService_detectSessionAnomaly(t *testing.T) {
	db := setupAuditTestDB(t)
	defer database.CloseDB()

	auditService := NewAuditService(db)
	securityService := NewSecurityService(db, auditService)

	userID := 1

	// Create some normal activity
	auditService.LogUserActivity(userID, "view", "repository", "normal activity", 
		"192.168.1.1", "Mozilla/5.0 (Normal)")

	// Test with same IP and user agent (should not be anomalous)
	anomaly1 := securityService.detectSessionAnomaly(userID, "192.168.1.1", "Mozilla/5.0 (Normal)")
	if anomaly1 {
		t.Errorf("Expected no anomaly for consistent IP and user agent")
	}

	// Create activity from multiple IPs to simulate potential session hijacking
	ips := []string{"192.168.1.1", "10.0.0.1", "172.16.0.1", "203.0.113.1"}
	for _, ip := range ips {
		auditService.LogUserActivity(userID, "view", "repository", "activity", ip, "Mozilla/5.0")
	}

	// Test with yet another IP (should be anomalous due to too many IPs)
	anomaly2 := securityService.detectSessionAnomaly(userID, "198.51.100.1", "Mozilla/5.0")
	if !anomaly2 {
		t.Errorf("Expected anomaly for too many different IPs")
	}
}

func TestSecurityService_GetSecurityDashboard(t *testing.T) {
	db := setupAuditTestDB(t)
	defer database.CloseDB()

	auditService := NewAuditService(db)
	securityService := NewSecurityService(db, auditService)

	// Create some test security events
	auditService.LogAction(&[]int{1}[0], models.ActionSecurityLoginFailed, "authentication", nil,
		map[string]interface{}{}, "192.168.1.1", "test", false, nil)
	auditService.LogAction(&[]int{1}[0], models.ActionUserLogin, "authentication", nil,
		map[string]interface{}{}, "192.168.1.1", "test", true, nil)

	// Add some failed attempts to the security service
	securityService.mutex.Lock()
	securityService.loginAttempts["192.168.1.2"] = []time.Time{time.Now()}
	securityService.suspiciousIPs["192.168.1.3"] = time.Now()
	securityService.mutex.Unlock()

	dashboard, err := securityService.GetSecurityDashboard()
	if err != nil {
		t.Errorf("GetSecurityDashboard() error = %v", err)
		return
	}

	// Verify dashboard structure
	if _, exists := dashboard["statistics"]; !exists {
		t.Errorf("Dashboard missing statistics")
	}
	if _, exists := dashboard["recent_events"]; !exists {
		t.Errorf("Dashboard missing recent_events")
	}
	if _, exists := dashboard["active_threats"]; !exists {
		t.Errorf("Dashboard missing active_threats")
	}

	// Verify active threats
	threats, ok := dashboard["active_threats"].(map[string]interface{})
	if !ok {
		t.Errorf("Active threats not in expected format")
		return
	}

	if threats["brute_force_ips"] != 1 {
		t.Errorf("Expected 1 brute force IP, got %v", threats["brute_force_ips"])
	}
	if threats["suspicious_ips"] != 1 {
		t.Errorf("Expected 1 suspicious IP, got %v", threats["suspicious_ips"])
	}
}

func TestSecurityService_performPeriodicSecurityChecks(t *testing.T) {
	db := setupAuditTestDB(t)
	defer database.CloseDB()

	auditService := NewAuditService(db)
	securityService := NewSecurityService(db, auditService)

	// Add some old data that should be cleaned up
	securityService.mutex.Lock()
	securityService.loginAttempts["192.168.1.1"] = []time.Time{
		time.Now().Add(-2 * time.Hour), // Old attempt (should be cleaned)
		time.Now().Add(-30 * time.Minute), // Recent attempt (should remain)
	}
	securityService.suspiciousIPs["192.168.1.2"] = time.Now().Add(-25 * time.Hour) // Old (should be cleaned)
	securityService.suspiciousIPs["192.168.1.3"] = time.Now().Add(-1 * time.Hour)  // Recent (should remain)
	securityService.mutex.Unlock()

	// Perform cleanup
	securityService.performPeriodicSecurityChecks()

	// Verify cleanup
	securityService.mutex.RLock()
	defer securityService.mutex.RUnlock()

	// Check login attempts cleanup
	if attempts, exists := securityService.loginAttempts["192.168.1.1"]; exists {
		if len(attempts) != 1 {
			t.Errorf("Expected 1 recent login attempt after cleanup, got %d", len(attempts))
		}
	} else {
		t.Errorf("Expected login attempts to exist after cleanup")
	}

	// Check suspicious IPs cleanup
	if _, exists := securityService.suspiciousIPs["192.168.1.2"]; exists {
		t.Errorf("Expected old suspicious IP to be cleaned up")
	}
	if _, exists := securityService.suspiciousIPs["192.168.1.3"]; !exists {
		t.Errorf("Expected recent suspicious IP to remain")
	}
}

func TestSecurityService_getSuspiciousIPReason(t *testing.T) {
	db := setupAuditTestDB(t)
	defer database.CloseDB()

	auditService := NewAuditService(db)
	securityService := NewSecurityService(db, auditService)

	tests := []struct {
		name      string
		ipAddress string
		expected  string
	}{
		{"invalid IP", "invalid", "invalid_ip_format"},
		{"tor exit node", "tor-exit.example.com", "tor_exit_node"},
		{"proxy service", "proxy.example.com", "proxy_service"},
		{"vpn service", "vpn.example.com", "vpn_service"},
		{"botnet", "botnet.example.com", "known_botnet"},
		{"normal IP", "8.8.8.8", "threat_intelligence"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result := securityService.getSuspiciousIPReason(tt.ipAddress)
			if result != tt.expected {
				t.Errorf("getSuspiciousIPReason(%s) = %s, want %s", tt.ipAddress, result, tt.expected)
			}
		})
	}
}