package services

import (
	"database/sql"
	"fmt"
	"log"
	"net"
	"strings"
	"time"

	"github.com/rusik69/govnogit/backend/internal/models"
)

// AuditService handles audit logging and security monitoring
type AuditService struct {
	db *sql.DB
}

// NewAuditService creates a new audit service
func NewAuditService(db *sql.DB) *AuditService {
	return &AuditService{db: db}
}

// LogAction logs an audit action
func (s *AuditService) LogAction(userID *int, action models.AuditAction, resource string, resourceID *int, details map[string]interface{}, ipAddress, userAgent string, success bool, errorMessage *string) error {
	auditLog := &models.AuditLog{
		UserID:       userID,
		Action:       action,
		Resource:     resource,
		ResourceID:   resourceID,
		Details:      details,
		IPAddress:    ipAddress,
		UserAgent:    userAgent,
		Success:      success,
		ErrorMessage: errorMessage,
		CreatedAt:    time.Now(),
	}

	// Marshal details to JSON
	if err := auditLog.MarshalDetails(); err != nil {
		return fmt.Errorf("failed to marshal audit log details: %w", err)
	}

	// Insert audit log
	query := `
		INSERT INTO audit_logs (user_id, action, resource, resource_id, details, ip_address, user_agent, success, error_message, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
		RETURNING id
	`

	err := s.db.QueryRow(query, auditLog.UserID, auditLog.Action, auditLog.Resource, auditLog.ResourceID, 
		auditLog.DetailsJSON, auditLog.IPAddress, auditLog.UserAgent, auditLog.Success, auditLog.ErrorMessage, auditLog.CreatedAt).Scan(&auditLog.ID)
	if err != nil {
		return fmt.Errorf("failed to insert audit log: %w", err)
	}

	// Check if this is a security event that needs monitoring
	if auditLog.IsSecurityEvent() || !auditLog.Success {
		go s.processSecurityEvent(auditLog)
	}

	return nil
}

// LogUserActivity logs user activity for monitoring
func (s *AuditService) LogUserActivity(userID int, action, resource, details, ipAddress, userAgent string) error {
	query := `
		INSERT INTO user_activity_logs (user_id, action, resource, details, ip_address, user_agent, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
	`

	_, err := s.db.Exec(query, userID, action, resource, details, ipAddress, userAgent, time.Now())
	if err != nil {
		return fmt.Errorf("failed to insert user activity log: %w", err)
	}

	return nil
}

// GetAuditLogs retrieves audit logs with filtering
func (s *AuditService) GetAuditLogs(filter *models.AuditLogFilter) ([]models.AuditLog, error) {
	query := `
		SELECT id, user_id, action, resource, resource_id, details, ip_address, user_agent, success, error_message, created_at
		FROM audit_logs
		WHERE 1=1
	`
	args := []interface{}{}
	argIndex := 1

	// Apply filters
	if filter.UserID != nil {
		query += fmt.Sprintf(" AND user_id = $%d", argIndex)
		args = append(args, *filter.UserID)
		argIndex++
	}

	if filter.Action != nil {
		query += fmt.Sprintf(" AND action = $%d", argIndex)
		args = append(args, *filter.Action)
		argIndex++
	}

	if filter.Resource != nil {
		query += fmt.Sprintf(" AND resource = $%d", argIndex)
		args = append(args, *filter.Resource)
		argIndex++
	}

	if filter.ResourceID != nil {
		query += fmt.Sprintf(" AND resource_id = $%d", argIndex)
		args = append(args, *filter.ResourceID)
		argIndex++
	}

	if filter.Success != nil {
		query += fmt.Sprintf(" AND success = $%d", argIndex)
		args = append(args, *filter.Success)
		argIndex++
	}

	if filter.StartDate != nil {
		query += fmt.Sprintf(" AND created_at >= $%d", argIndex)
		args = append(args, *filter.StartDate)
		argIndex++
	}

	if filter.EndDate != nil {
		query += fmt.Sprintf(" AND created_at <= $%d", argIndex)
		args = append(args, *filter.EndDate)
		argIndex++
	}

	if filter.IPAddress != nil {
		query += fmt.Sprintf(" AND ip_address = $%d", argIndex)
		args = append(args, *filter.IPAddress)
		argIndex++
	}

	// Add ordering and pagination
	query += " ORDER BY created_at DESC"
	
	if filter.Limit > 0 {
		query += fmt.Sprintf(" LIMIT $%d", argIndex)
		args = append(args, filter.Limit)
		argIndex++
	}

	if filter.Offset > 0 {
		query += fmt.Sprintf(" OFFSET $%d", argIndex)
		args = append(args, filter.Offset)
		argIndex++
	}

	rows, err := s.db.Query(query, args...)
	if err != nil {
		return nil, fmt.Errorf("failed to query audit logs: %w", err)
	}
	defer rows.Close()

	var logs []models.AuditLog
	for rows.Next() {
		var log models.AuditLog
		err := rows.Scan(&log.ID, &log.UserID, &log.Action, &log.Resource, &log.ResourceID,
			&log.DetailsJSON, &log.IPAddress, &log.UserAgent, &log.Success, &log.ErrorMessage, &log.CreatedAt)
		if err != nil {
			return nil, fmt.Errorf("failed to scan audit log: %w", err)
		}

		// Unmarshal details
		if err := log.UnmarshalDetails(); err != nil {
			log.Details = make(map[string]interface{})
		}

		logs = append(logs, log)
	}

	return logs, nil
}

// GetUserActivityLogs retrieves user activity logs
func (s *AuditService) GetUserActivityLogs(userID int, limit, offset int) ([]models.UserActivityLog, error) {
	query := `
		SELECT id, user_id, action, resource, details, ip_address, user_agent, created_at
		FROM user_activity_logs
		WHERE user_id = $1
		ORDER BY created_at DESC
		LIMIT $2 OFFSET $3
	`

	rows, err := s.db.Query(query, userID, limit, offset)
	if err != nil {
		return nil, fmt.Errorf("failed to query user activity logs: %w", err)
	}
	defer rows.Close()

	var logs []models.UserActivityLog
	for rows.Next() {
		var log models.UserActivityLog
		err := rows.Scan(&log.ID, &log.UserID, &log.Action, &log.Resource, &log.Details,
			&log.IPAddress, &log.UserAgent, &log.CreatedAt)
		if err != nil {
			return nil, fmt.Errorf("failed to scan user activity log: %w", err)
		}
		logs = append(logs, log)
	}

	return logs, nil
}

// processSecurityEvent processes security events and creates alerts if necessary
func (s *AuditService) processSecurityEvent(auditLog *models.AuditLog) {
	// Check for brute force attacks
	if auditLog.Action == models.ActionSecurityLoginFailed {
		s.checkBruteForceAttack(auditLog.IPAddress, auditLog.UserID)
	}

	// Check for suspicious IP addresses
	if s.isSuspiciousIP(auditLog.IPAddress) {
		s.createSecurityAlert(models.SecurityEventSuspiciousIP, models.SeverityHigh, auditLog)
	}

	// Check for privilege escalation attempts
	if auditLog.Action == models.ActionUserRoleChange && !auditLog.Success {
		s.createSecurityAlert(models.SecurityEventPrivilegeEscalation, models.SeverityHigh, auditLog)
	}

	// Log security event
	log.Printf("Security event detected: %s from IP %s (User: %v)", auditLog.Action, auditLog.IPAddress, auditLog.UserID)
}

// checkBruteForceAttack checks for brute force login attempts
func (s *AuditService) checkBruteForceAttack(ipAddress string, userID *int) {
	// Count failed login attempts in the last 15 minutes
	query := `
		SELECT COUNT(*)
		FROM audit_logs
		WHERE action = $1 AND ip_address = $2 AND created_at > $3
	`

	var count int
	err := s.db.QueryRow(query, models.ActionSecurityLoginFailed, ipAddress, time.Now().Add(-15*time.Minute)).Scan(&count)
	if err != nil {
		log.Printf("Error checking brute force attempts: %v", err)
		return
	}

	// If more than 5 failed attempts in 15 minutes, it's a brute force attack
	if count >= 5 {
		auditLog := &models.AuditLog{
			UserID:    userID,
			Action:    models.ActionSecurityBruteForce,
			Resource:  "authentication",
			IPAddress: ipAddress,
			Success:   false,
			Details: map[string]interface{}{
				"failed_attempts": count,
				"time_window":     "15 minutes",
			},
			CreatedAt: time.Now(),
		}

		s.createSecurityAlert(models.SecurityEventBruteForce, models.SeverityCritical, auditLog)
	}
}

// isSuspiciousIP checks if an IP address is suspicious
func (s *AuditService) isSuspiciousIP(ipAddress string) bool {
	// Parse IP address
	ip := net.ParseIP(ipAddress)
	if ip == nil {
		return true // Invalid IP is suspicious
	}

	// Check for private IP ranges (these are generally safe)
	if ip.IsPrivate() || ip.IsLoopback() {
		return false
	}

	// Check for known suspicious patterns
	suspiciousPatterns := []string{
		"tor-exit", // Tor exit nodes
		"proxy",    // Known proxy services
		"vpn",      // VPN services
	}

	// This is a simplified check - in production, you'd use threat intelligence feeds
	for _, pattern := range suspiciousPatterns {
		if strings.Contains(strings.ToLower(ipAddress), pattern) {
			return true
		}
	}

	// Check if IP has had multiple failed attempts recently
	query := `
		SELECT COUNT(DISTINCT user_id)
		FROM audit_logs
		WHERE ip_address = $1 AND success = false AND created_at > $2
	`

	var distinctUsers int
	err := s.db.QueryRow(query, ipAddress, time.Now().Add(-24*time.Hour)).Scan(&distinctUsers)
	if err == nil && distinctUsers > 3 {
		return true // IP targeting multiple users is suspicious
	}

	return false
}

// createSecurityAlert creates a security alert
func (s *AuditService) createSecurityAlert(eventType models.SecurityEventType, severity models.SecuritySeverity, auditLog *models.AuditLog) {
	// This would typically insert into a security_alerts table
	// For now, we'll log it and could extend to send notifications
	log.Printf("SECURITY ALERT [%s]: %s from IP %s (User: %v) - Severity: %s", 
		severity, eventType, auditLog.IPAddress, auditLog.UserID, severity)

	// In a production system, you would:
	// 1. Insert into security_alerts table
	// 2. Send notifications to administrators
	// 3. Potentially trigger automated responses (IP blocking, account lockout)
	// 4. Update threat intelligence feeds
}

// GetSecurityStatistics returns security-related statistics
func (s *AuditService) GetSecurityStatistics(days int) (map[string]interface{}, error) {
	startDate := time.Now().AddDate(0, 0, -days)
	
	stats := make(map[string]interface{})

	// Failed login attempts
	query := `SELECT COUNT(*) FROM audit_logs WHERE action = $1 AND created_at > $2`
	var failedLogins int
	err := s.db.QueryRow(query, models.ActionSecurityLoginFailed, startDate).Scan(&failedLogins)
	if err != nil {
		return nil, fmt.Errorf("failed to get failed login count: %w", err)
	}
	stats["failed_logins"] = failedLogins

	// Successful logins
	query = `SELECT COUNT(*) FROM audit_logs WHERE action = $1 AND success = true AND created_at > $2`
	var successfulLogins int
	err = s.db.QueryRow(query, models.ActionUserLogin, startDate).Scan(&successfulLogins)
	if err != nil {
		return nil, fmt.Errorf("failed to get successful login count: %w", err)
	}
	stats["successful_logins"] = successfulLogins

	// Unique IP addresses
	query = `SELECT COUNT(DISTINCT ip_address) FROM audit_logs WHERE created_at > $1`
	var uniqueIPs int
	err = s.db.QueryRow(query, startDate).Scan(&uniqueIPs)
	if err != nil {
		return nil, fmt.Errorf("failed to get unique IP count: %w", err)
	}
	stats["unique_ips"] = uniqueIPs

	// High-risk actions
	query = `SELECT COUNT(*) FROM audit_logs WHERE action IN ($1, $2, $3, $4, $5) AND created_at > $6`
	var highRiskActions int
	err = s.db.QueryRow(query, models.ActionUserDelete, models.ActionUserRoleChange, 
		models.ActionOrgDelete, models.ActionRepoDelete, models.ActionSystemConfigUpdate, startDate).Scan(&highRiskActions)
	if err != nil {
		return nil, fmt.Errorf("failed to get high-risk action count: %w", err)
	}
	stats["high_risk_actions"] = highRiskActions

	// Security events
	query = `SELECT COUNT(*) FROM audit_logs WHERE action LIKE 'security.%' AND created_at > $1`
	var securityEvents int
	err = s.db.QueryRow(query, startDate).Scan(&securityEvents)
	if err != nil {
		return nil, fmt.Errorf("failed to get security event count: %w", err)
	}
	stats["security_events"] = securityEvents

	return stats, nil
}

// ExportAuditLogs exports audit logs for compliance reporting
func (s *AuditService) ExportAuditLogs(filter *models.AuditLogFilter) ([]byte, error) {
	logs, err := s.GetAuditLogs(filter)
	if err != nil {
		return nil, fmt.Errorf("failed to get audit logs for export: %w", err)
	}

	// Convert to CSV format for compliance
	csv := "ID,User ID,Action,Resource,Resource ID,IP Address,Success,Created At,Details\n"
	for _, log := range logs {
		userIDStr := ""
		if log.UserID != nil {
			userIDStr = fmt.Sprintf("%d", *log.UserID)
		}
		
		resourceIDStr := ""
		if log.ResourceID != nil {
			resourceIDStr = fmt.Sprintf("%d", *log.ResourceID)
		}

		detailsStr := ""
		if log.DetailsJSON != "" {
			detailsStr = strings.ReplaceAll(log.DetailsJSON, "\"", "'")
		}

		csv += fmt.Sprintf("%d,%s,%s,%s,%s,%s,%t,%s,\"%s\"\n",
			log.ID, userIDStr, log.Action, log.Resource, resourceIDStr,
			log.IPAddress, log.Success, log.CreatedAt.Format(time.RFC3339), detailsStr)
	}

	return []byte(csv), nil
}

// CleanupOldLogs removes old audit logs based on retention policy
func (s *AuditService) CleanupOldLogs(retentionDays int) error {
	cutoffDate := time.Now().AddDate(0, 0, -retentionDays)

	// Delete old audit logs
	query := `DELETE FROM audit_logs WHERE created_at < $1`
	result, err := s.db.Exec(query, cutoffDate)
	if err != nil {
		return fmt.Errorf("failed to cleanup old audit logs: %w", err)
	}

	rowsAffected, _ := result.RowsAffected()
	log.Printf("Cleaned up %d old audit log entries", rowsAffected)

	// Delete old user activity logs
	query = `DELETE FROM user_activity_logs WHERE created_at < $1`
	result, err = s.db.Exec(query, cutoffDate)
	if err != nil {
		return fmt.Errorf("failed to cleanup old user activity logs: %w", err)
	}

	rowsAffected, _ = result.RowsAffected()
	log.Printf("Cleaned up %d old user activity log entries", rowsAffected)

	return nil
}