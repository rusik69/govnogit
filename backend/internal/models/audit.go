package models

import (
	"encoding/json"
	"time"
)

// AuditLog represents an audit log entry for administrative and security events
type AuditLog struct {
	ID           int                    `json:"id" db:"id"`
	UserID       *int                   `json:"user_id" db:"user_id"`
	Action       AuditAction            `json:"action" db:"action"`
	Resource     string                 `json:"resource" db:"resource"`
	ResourceID   *int                   `json:"resource_id" db:"resource_id"`
	Details      map[string]interface{} `json:"details" db:"-"`
	DetailsJSON  string                 `json:"-" db:"details"`
	IPAddress    string                 `json:"ip_address" db:"ip_address"`
	UserAgent    string                 `json:"user_agent" db:"user_agent"`
	Success      bool                   `json:"success" db:"success"`
	ErrorMessage *string                `json:"error_message" db:"error_message"`
	CreatedAt    time.Time              `json:"created_at" db:"created_at"`
}

// AuditAction represents the type of action being audited
type AuditAction string

const (
	// User management actions
	ActionUserCreate       AuditAction = "user.create"
	ActionUserUpdate       AuditAction = "user.update"
	ActionUserDelete       AuditAction = "user.delete"
	ActionUserLogin        AuditAction = "user.login"
	ActionUserLogout       AuditAction = "user.logout"
	ActionUserPasswordReset AuditAction = "user.password_reset"
	ActionUserRoleChange   AuditAction = "user.role_change"
	ActionUserActivate     AuditAction = "user.activate"
	ActionUserDeactivate   AuditAction = "user.deactivate"

	// Organization management actions
	ActionOrgCreate        AuditAction = "organization.create"
	ActionOrgUpdate        AuditAction = "organization.update"
	ActionOrgDelete        AuditAction = "organization.delete"
	ActionOrgMemberAdd     AuditAction = "organization.member.add"
	ActionOrgMemberRemove  AuditAction = "organization.member.remove"
	ActionOrgMemberRoleChange AuditAction = "organization.member.role_change"
	ActionOrgInviteCreate  AuditAction = "organization.invite.create"
	ActionOrgInviteAccept  AuditAction = "organization.invite.accept"
	ActionOrgInviteRevoke  AuditAction = "organization.invite.revoke"

	// Repository management actions
	ActionRepoCreate       AuditAction = "repository.create"
	ActionRepoUpdate       AuditAction = "repository.update"
	ActionRepoDelete       AuditAction = "repository.delete"
	ActionRepoTransfer     AuditAction = "repository.transfer"
	ActionRepoArchive      AuditAction = "repository.archive"
	ActionRepoUnarchive    AuditAction = "repository.unarchive"
	ActionRepoCollabAdd    AuditAction = "repository.collaborator.add"
	ActionRepoCollabRemove AuditAction = "repository.collaborator.remove"

	// Security events
	ActionSecurityLoginFailed    AuditAction = "security.login_failed"
	ActionSecurityPasswordWeak   AuditAction = "security.password_weak"
	ActionSecuritySuspiciousIP   AuditAction = "security.suspicious_ip"
	ActionSecurityBruteForce     AuditAction = "security.brute_force"
	ActionSecurityUnauthorized   AuditAction = "security.unauthorized_access"
	ActionSecurityTokenExpired   AuditAction = "security.token_expired"
	ActionSecuritySessionHijack  AuditAction = "security.session_hijack"

	// System administration actions
	ActionSystemConfigUpdate AuditAction = "system.config_update"
	ActionSystemMaintenance  AuditAction = "system.maintenance"
	ActionSystemBackup       AuditAction = "system.backup"
	ActionSystemRestore      AuditAction = "system.restore"
	ActionSystemShutdown     AuditAction = "system.shutdown"
)

// UserActivityLog represents user activity for monitoring and analytics
type UserActivityLog struct {
	ID        int       `json:"id" db:"id"`
	UserID    int       `json:"user_id" db:"user_id"`
	Action    string    `json:"action" db:"action"`
	Resource  string    `json:"resource" db:"resource"`
	Details   string    `json:"details" db:"details"`
	IPAddress string    `json:"ip_address" db:"ip_address"`
	UserAgent string    `json:"user_agent" db:"user_agent"`
	CreatedAt time.Time `json:"created_at" db:"created_at"`
}

// SecurityEvent represents a security-related event that requires monitoring
type SecurityEvent struct {
	ID          int                    `json:"id"`
	EventType   SecurityEventType      `json:"event_type"`
	Severity    SecuritySeverity       `json:"severity"`
	UserID      *int                   `json:"user_id"`
	IPAddress   string                 `json:"ip_address"`
	UserAgent   string                 `json:"user_agent"`
	Details     map[string]interface{} `json:"details"`
	Resolved    bool                   `json:"resolved"`
	ResolvedBy  *int                   `json:"resolved_by"`
	ResolvedAt  *time.Time             `json:"resolved_at"`
	CreatedAt   time.Time              `json:"created_at"`
}

// SecurityEventType represents the type of security event
type SecurityEventType string

const (
	SecurityEventLoginFailed     SecurityEventType = "login_failed"
	SecurityEventBruteForce      SecurityEventType = "brute_force"
	SecurityEventSuspiciousIP    SecurityEventType = "suspicious_ip"
	SecurityEventUnauthorized    SecurityEventType = "unauthorized_access"
	SecurityEventPasswordWeak    SecurityEventType = "password_weak"
	SecurityEventTokenMisuse     SecurityEventType = "token_misuse"
	SecurityEventSessionAnomaly  SecurityEventType = "session_anomaly"
	SecurityEventDataBreach      SecurityEventType = "data_breach"
	SecurityEventPrivilegeEscalation SecurityEventType = "privilege_escalation"
)

// SecuritySeverity represents the severity level of a security event
type SecuritySeverity string

const (
	SeverityLow      SecuritySeverity = "low"
	SeverityMedium   SecuritySeverity = "medium"
	SeverityHigh     SecuritySeverity = "high"
	SeverityCritical SecuritySeverity = "critical"
)

// AuditLogFilter represents filters for querying audit logs
type AuditLogFilter struct {
	UserID     *int        `json:"user_id"`
	Action     *AuditAction `json:"action"`
	Resource   *string     `json:"resource"`
	ResourceID *int        `json:"resource_id"`
	Success    *bool       `json:"success"`
	StartDate  *time.Time  `json:"start_date"`
	EndDate    *time.Time  `json:"end_date"`
	IPAddress  *string     `json:"ip_address"`
	Limit      int         `json:"limit"`
	Offset     int         `json:"offset"`
}

// SecurityAlert represents an alert generated from security events
type SecurityAlert struct {
	ID          int                    `json:"id"`
	EventType   SecurityEventType      `json:"event_type"`
	Severity    SecuritySeverity       `json:"severity"`
	Title       string                 `json:"title"`
	Description string                 `json:"description"`
	UserID      *int                   `json:"user_id"`
	IPAddress   string                 `json:"ip_address"`
	EventCount  int                    `json:"event_count"`
	FirstSeen   time.Time              `json:"first_seen"`
	LastSeen    time.Time              `json:"last_seen"`
	Acknowledged bool                   `json:"acknowledged"`
	AcknowledgedBy *int                `json:"acknowledged_by"`
	AcknowledgedAt *time.Time          `json:"acknowledged_at"`
	Resolved    bool                   `json:"resolved"`
	ResolvedBy  *int                   `json:"resolved_by"`
	ResolvedAt  *time.Time             `json:"resolved_at"`
	CreatedAt   time.Time              `json:"created_at"`
	UpdatedAt   time.Time              `json:"updated_at"`
}

// MarshalDetails converts the Details map to JSON string for database storage
func (al *AuditLog) MarshalDetails() error {
	if al.Details == nil {
		al.DetailsJSON = "{}"
		return nil
	}
	
	data, err := json.Marshal(al.Details)
	if err != nil {
		return err
	}
	
	al.DetailsJSON = string(data)
	return nil
}

// UnmarshalDetails converts the JSON string from database to Details map
func (al *AuditLog) UnmarshalDetails() error {
	if al.DetailsJSON == "" {
		al.Details = make(map[string]interface{})
		return nil
	}
	
	return json.Unmarshal([]byte(al.DetailsJSON), &al.Details)
}

// IsHighRisk returns true if the audit log represents a high-risk action
func (al *AuditLog) IsHighRisk() bool {
	highRiskActions := map[AuditAction]bool{
		ActionUserDelete:         true,
		ActionUserRoleChange:     true,
		ActionUserDeactivate:     true,
		ActionOrgDelete:          true,
		ActionRepoDelete:         true,
		ActionRepoTransfer:       true,
		ActionSystemConfigUpdate: true,
		ActionSystemMaintenance:  true,
		ActionSystemShutdown:     true,
	}
	
	return highRiskActions[al.Action]
}

// IsSecurityEvent returns true if the audit log represents a security event
func (al *AuditLog) IsSecurityEvent() bool {
	securityActions := map[AuditAction]bool{
		ActionSecurityLoginFailed:   true,
		ActionSecurityPasswordWeak:  true,
		ActionSecuritySuspiciousIP:  true,
		ActionSecurityBruteForce:    true,
		ActionSecurityUnauthorized:  true,
		ActionSecurityTokenExpired:  true,
		ActionSecuritySessionHijack: true,
	}
	
	return securityActions[al.Action]
}

// GetSeverity returns the security severity based on the action
func (al *AuditLog) GetSeverity() SecuritySeverity {
	switch al.Action {
	case ActionSecurityBruteForce, ActionSecuritySessionHijack, ActionSecurityUnauthorized:
		return SeverityCritical
	case ActionSecuritySuspiciousIP, ActionSecurityTokenExpired:
		return SeverityHigh
	case ActionSecurityLoginFailed, ActionSecurityPasswordWeak:
		return SeverityMedium
	default:
		if al.IsHighRisk() {
			return SeverityHigh
		}
		return SeverityLow
	}
}