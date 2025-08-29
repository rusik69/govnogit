package services

import (
	"database/sql"
	"fmt"
	"log"
	"net"
	"strings"
	"sync"
	"time"

	"github.com/rusik69/govnogit/backend/internal/models"
)

// SecurityService handles security monitoring and threat detection
type SecurityService struct {
	db          *sql.DB
	auditService *AuditService
	
	// In-memory tracking for real-time monitoring
	loginAttempts map[string][]time.Time // IP -> timestamps
	suspiciousIPs map[string]time.Time   // IP -> first seen
	mutex         sync.RWMutex
}

// NewSecurityService creates a new security service
func NewSecurityService(db *sql.DB, auditService *AuditService) *SecurityService {
	service := &SecurityService{
		db:            db,
		auditService:  auditService,
		loginAttempts: make(map[string][]time.Time),
		suspiciousIPs: make(map[string]time.Time),
	}

	// Start background monitoring
	go service.startBackgroundMonitoring()
	
	return service
}

// MonitorLoginAttempt monitors login attempts for security threats
func (s *SecurityService) MonitorLoginAttempt(ipAddress string, userID *int, success bool, userAgent string) {
	s.mutex.Lock()
	defer s.mutex.Unlock()

	now := time.Now()

	if !success {
		// Track failed login attempts
		if _, exists := s.loginAttempts[ipAddress]; !exists {
			s.loginAttempts[ipAddress] = make([]time.Time, 0)
		}
		
		s.loginAttempts[ipAddress] = append(s.loginAttempts[ipAddress], now)
		
		// Clean old attempts (older than 1 hour)
		cutoff := now.Add(-time.Hour)
		filtered := make([]time.Time, 0)
		for _, attempt := range s.loginAttempts[ipAddress] {
			if attempt.After(cutoff) {
				filtered = append(filtered, attempt)
			}
		}
		s.loginAttempts[ipAddress] = filtered

		// Check for brute force
		if len(s.loginAttempts[ipAddress]) >= 5 {
			s.handleBruteForceDetection(ipAddress, userID, len(s.loginAttempts[ipAddress]))
		}

		// Log failed login
		s.auditService.LogAction(userID, models.ActionSecurityLoginFailed, "authentication", nil,
			map[string]interface{}{
				"ip_address":  ipAddress,
				"user_agent":  userAgent,
				"attempt_count": len(s.loginAttempts[ipAddress]),
			}, ipAddress, userAgent, false, nil)
	} else {
		// Successful login - clear failed attempts for this IP
		delete(s.loginAttempts, ipAddress)
		
		// Log successful login
		s.auditService.LogAction(userID, models.ActionUserLogin, "authentication", nil,
			map[string]interface{}{
				"ip_address": ipAddress,
				"user_agent": userAgent,
			}, ipAddress, userAgent, true, nil)
	}

	// Check for suspicious IP patterns
	if s.isSuspiciousIP(ipAddress) {
		s.handleSuspiciousIP(ipAddress, userID)
	}
}

// MonitorSessionActivity monitors user session activity for anomalies
func (s *SecurityService) MonitorSessionActivity(userID int, ipAddress, userAgent string, action string) {
	// Check for session hijacking indicators
	if s.detectSessionAnomaly(userID, ipAddress, userAgent) {
		s.handleSessionAnomaly(userID, ipAddress, userAgent, action)
	}

	// Log user activity
	s.auditService.LogUserActivity(userID, action, "session", 
		fmt.Sprintf("IP: %s, UserAgent: %s", ipAddress, userAgent), ipAddress, userAgent)
}

// MonitorPrivilegeEscalation monitors for privilege escalation attempts
func (s *SecurityService) MonitorPrivilegeEscalation(actorUserID int, targetUserID int, oldRole, newRole models.UserRole, ipAddress, userAgent string) {
	// Check if this is a suspicious privilege escalation
	suspicious := false
	
	// Root role changes are always high-risk
	if newRole == models.RoleRoot || oldRole == models.RoleRoot {
		suspicious = true
	}
	
	// Multiple role changes in short time
	if s.hasRecentRoleChanges(actorUserID, 3, time.Hour) {
		suspicious = true
	}

	details := map[string]interface{}{
		"actor_user_id":  actorUserID,
		"target_user_id": targetUserID,
		"old_role":       oldRole,
		"new_role":       newRole,
		"suspicious":     suspicious,
	}

	if suspicious {
		s.auditService.LogAction(&actorUserID, models.ActionSecurityUnauthorized, "user_role", &targetUserID,
			details, ipAddress, userAgent, false, nil)
		
		s.createSecurityAlert(models.SecurityEventPrivilegeEscalation, models.SeverityCritical,
			&actorUserID, ipAddress, details)
	} else {
		s.auditService.LogAction(&actorUserID, models.ActionUserRoleChange, "user", &targetUserID,
			details, ipAddress, userAgent, true, nil)
	}
}

// MonitorDataAccess monitors data access patterns for anomalies
func (s *SecurityService) MonitorDataAccess(userID int, resource string, resourceID *int, action string, ipAddress, userAgent string) {
	// Check for unusual access patterns
	if s.detectUnusualAccess(userID, resource, action) {
		details := map[string]interface{}{
			"resource":    resource,
			"resource_id": resourceID,
			"action":      action,
			"pattern":     "unusual_access",
		}

		s.createSecurityAlert(models.SecurityEventDataBreach, models.SeverityHigh,
			&userID, ipAddress, details)
	}

	// Log data access
	s.auditService.LogUserActivity(userID, action, resource,
		fmt.Sprintf("Resource ID: %v", resourceID), ipAddress, userAgent)
}

// handleBruteForceDetection handles brute force attack detection
func (s *SecurityService) handleBruteForceDetection(ipAddress string, userID *int, attemptCount int) {
	log.Printf("SECURITY ALERT: Brute force attack detected from IP %s (%d attempts)", ipAddress, attemptCount)

	details := map[string]interface{}{
		"ip_address":     ipAddress,
		"attempt_count":  attemptCount,
		"time_window":    "1 hour",
		"detection_time": time.Now(),
	}

	// Log the brute force attempt
	s.auditService.LogAction(userID, models.ActionSecurityBruteForce, "authentication", nil,
		details, ipAddress, "", false, nil)

	// Create security alert
	s.createSecurityAlert(models.SecurityEventBruteForce, models.SeverityCritical, userID, ipAddress, details)

	// In production, you might want to:
	// 1. Temporarily block the IP address
	// 2. Send notifications to administrators
	// 3. Trigger additional security measures
}

// handleSuspiciousIP handles suspicious IP detection
func (s *SecurityService) handleSuspiciousIP(ipAddress string, userID *int) {
	s.mutex.Lock()
	defer s.mutex.Unlock()

	// Check if we've already flagged this IP recently
	if lastSeen, exists := s.suspiciousIPs[ipAddress]; exists {
		if time.Since(lastSeen) < 24*time.Hour {
			return // Already flagged recently
		}
	}

	s.suspiciousIPs[ipAddress] = time.Now()

	log.Printf("SECURITY ALERT: Suspicious IP detected: %s", ipAddress)

	details := map[string]interface{}{
		"ip_address":     ipAddress,
		"detection_time": time.Now(),
		"reason":         s.getSuspiciousIPReason(ipAddress),
	}

	s.auditService.LogAction(userID, models.ActionSecuritySuspiciousIP, "authentication", nil,
		details, ipAddress, "", false, nil)

	s.createSecurityAlert(models.SecurityEventSuspiciousIP, models.SeverityHigh, userID, ipAddress, details)
}

// handleSessionAnomaly handles session anomaly detection
func (s *SecurityService) handleSessionAnomaly(userID int, ipAddress, userAgent, action string) {
	log.Printf("SECURITY ALERT: Session anomaly detected for user %d from IP %s", userID, ipAddress)

	details := map[string]interface{}{
		"user_id":        userID,
		"ip_address":     ipAddress,
		"user_agent":     userAgent,
		"action":         action,
		"detection_time": time.Now(),
	}

	s.auditService.LogAction(&userID, models.ActionSecuritySessionHijack, "session", nil,
		details, ipAddress, userAgent, false, nil)

	s.createSecurityAlert(models.SecurityEventSessionAnomaly, models.SeverityCritical, &userID, ipAddress, details)
}

// isSuspiciousIP checks if an IP address is suspicious
func (s *SecurityService) isSuspiciousIP(ipAddress string) bool {
	ip := net.ParseIP(ipAddress)
	if ip == nil {
		return true
	}

	// Private IPs are generally safe
	if ip.IsPrivate() || ip.IsLoopback() {
		return false
	}

	// Check against known threat indicators
	// In production, this would use threat intelligence feeds
	suspiciousPatterns := []string{
		"tor-exit",
		"proxy",
		"vpn",
		"botnet",
	}

	ipStr := strings.ToLower(ipAddress)
	for _, pattern := range suspiciousPatterns {
		if strings.Contains(ipStr, pattern) {
			return true
		}
	}

	// Check for geographic anomalies (simplified)
	// In production, you'd use GeoIP databases
	return false
}

// getSuspiciousIPReason returns the reason why an IP is considered suspicious
func (s *SecurityService) getSuspiciousIPReason(ipAddress string) string {
	ip := net.ParseIP(ipAddress)
	if ip == nil {
		return "invalid_ip_format"
	}

	suspiciousPatterns := map[string]string{
		"tor-exit": "tor_exit_node",
		"proxy":    "proxy_service",
		"vpn":      "vpn_service",
		"botnet":   "known_botnet",
	}

	ipStr := strings.ToLower(ipAddress)
	for pattern, reason := range suspiciousPatterns {
		if strings.Contains(ipStr, pattern) {
			return reason
		}
	}

	return "threat_intelligence"
}

// detectSessionAnomaly detects session anomalies
func (s *SecurityService) detectSessionAnomaly(userID int, ipAddress, userAgent string) bool {
	// Check for rapid IP changes
	query := `
		SELECT DISTINCT ip_address, user_agent
		FROM user_activity_logs
		WHERE user_id = $1 AND created_at > $2
		ORDER BY created_at DESC
		LIMIT 5
	`

	rows, err := s.db.Query(query, userID, time.Now().Add(-time.Hour))
	if err != nil {
		return false
	}
	defer rows.Close()

	var recentIPs []string
	var recentUserAgents []string

	for rows.Next() {
		var ip, ua string
		if err := rows.Scan(&ip, &ua); err != nil {
			continue
		}
		recentIPs = append(recentIPs, ip)
		recentUserAgents = append(recentUserAgents, ua)
	}

	// Check for too many different IPs in short time
	uniqueIPs := make(map[string]bool)
	for _, ip := range recentIPs {
		uniqueIPs[ip] = true
	}

	if len(uniqueIPs) > 3 {
		return true // Too many different IPs
	}

	// Check for user agent changes (possible session hijacking)
	if len(recentUserAgents) > 0 && recentUserAgents[0] != userAgent {
		// Significant user agent change
		return true
	}

	return false
}

// detectUnusualAccess detects unusual data access patterns
func (s *SecurityService) detectUnusualAccess(userID int, resource, action string) bool {
	// Check for bulk data access
	query := `
		SELECT COUNT(*)
		FROM user_activity_logs
		WHERE user_id = $1 AND resource = $2 AND action = $3 AND created_at > $4
	`

	var count int
	err := s.db.QueryRow(query, userID, resource, action, time.Now().Add(-time.Hour)).Scan(&count)
	if err != nil {
		return false
	}

	// More than 100 accesses per hour is suspicious
	return count > 100
}

// hasRecentRoleChanges checks if a user has made recent role changes
func (s *SecurityService) hasRecentRoleChanges(userID int, threshold int, window time.Duration) bool {
	query := `
		SELECT COUNT(*)
		FROM audit_logs
		WHERE user_id = $1 AND action = $2 AND created_at > $3
	`

	var count int
	err := s.db.QueryRow(query, userID, models.ActionUserRoleChange, time.Now().Add(-window)).Scan(&count)
	if err != nil {
		return false
	}

	return count >= threshold
}

// createSecurityAlert creates a security alert
func (s *SecurityService) createSecurityAlert(eventType models.SecurityEventType, severity models.SecuritySeverity, userID *int, ipAddress string, details map[string]interface{}) {
	// Log the security alert
	log.Printf("SECURITY ALERT [%s]: %s from IP %s (User: %v)", severity, eventType, ipAddress, userID)

	// In production, this would:
	// 1. Insert into security_alerts table
	// 2. Send notifications to administrators
	// 3. Trigger automated responses
	// 4. Update threat intelligence

	// For now, we'll create an audit log entry
	s.auditService.LogAction(userID, models.AuditAction("security.alert"), string(eventType), nil,
		details, ipAddress, "", false, nil)
}

// startBackgroundMonitoring starts background security monitoring tasks
func (s *SecurityService) startBackgroundMonitoring() {
	ticker := time.NewTicker(5 * time.Minute)
	defer ticker.Stop()

	for {
		select {
		case <-ticker.C:
			s.performPeriodicSecurityChecks()
		}
	}
}

// performPeriodicSecurityChecks performs periodic security checks
func (s *SecurityService) performPeriodicSecurityChecks() {
	s.mutex.Lock()
	defer s.mutex.Unlock()

	now := time.Now()
	
	// Clean up old login attempts
	for ip, attempts := range s.loginAttempts {
		cutoff := now.Add(-time.Hour)
		filtered := make([]time.Time, 0)
		for _, attempt := range attempts {
			if attempt.After(cutoff) {
				filtered = append(filtered, attempt)
			}
		}
		
		if len(filtered) == 0 {
			delete(s.loginAttempts, ip)
		} else {
			s.loginAttempts[ip] = filtered
		}
	}

	// Clean up old suspicious IPs
	for ip, firstSeen := range s.suspiciousIPs {
		if now.Sub(firstSeen) > 24*time.Hour {
			delete(s.suspiciousIPs, ip)
		}
	}

	// Check for anomalous patterns in recent activity
	s.checkForAnomalousPatterns()
}

// checkForAnomalousPatterns checks for anomalous patterns in system activity
func (s *SecurityService) checkForAnomalousPatterns() {
	// Check for unusual activity spikes
	query := `
		SELECT COUNT(*) as activity_count, DATE_TRUNC('hour', created_at) as hour
		FROM user_activity_logs
		WHERE created_at > $1
		GROUP BY DATE_TRUNC('hour', created_at)
		ORDER BY activity_count DESC
		LIMIT 1
	`

	var maxActivity int
	var hour time.Time
	err := s.db.QueryRow(query, time.Now().Add(-24*time.Hour)).Scan(&maxActivity, &hour)
	if err != nil {
		return
	}

	// If activity is more than 10x normal, flag it
	if maxActivity > 1000 { // Threshold would be based on normal patterns
		log.Printf("SECURITY ALERT: Unusual activity spike detected: %d activities in hour %v", maxActivity, hour)
		
		details := map[string]interface{}{
			"activity_count": maxActivity,
			"hour":          hour,
			"threshold":     1000,
		}

		s.createSecurityAlert(models.SecurityEventDataBreach, models.SeverityMedium, nil, "", details)
	}
}

// GetSecurityDashboard returns security dashboard data
func (s *SecurityService) GetSecurityDashboard() (map[string]interface{}, error) {
	dashboard := make(map[string]interface{})

	// Get current security statistics
	stats, err := s.auditService.GetSecurityStatistics(7) // Last 7 days
	if err != nil {
		return nil, fmt.Errorf("failed to get security statistics: %w", err)
	}
	dashboard["statistics"] = stats

	// Get recent security events
	filter := &models.AuditLogFilter{
		StartDate: &[]time.Time{time.Now().Add(-24 * time.Hour)}[0],
		Limit:     10,
	}
	
	// Filter for security events only
	securityAction := models.ActionSecurityLoginFailed
	filter.Action = &securityAction

	recentEvents, err := s.auditService.GetAuditLogs(filter)
	if err != nil {
		return nil, fmt.Errorf("failed to get recent security events: %w", err)
	}
	dashboard["recent_events"] = recentEvents

	// Get current threat status
	s.mutex.RLock()
	dashboard["active_threats"] = map[string]interface{}{
		"brute_force_ips":  len(s.loginAttempts),
		"suspicious_ips":   len(s.suspiciousIPs),
		"monitoring_since": time.Now().Format(time.RFC3339),
	}
	s.mutex.RUnlock()

	return dashboard, nil
}