package services

import (
	"database/sql"
	"fmt"
	"log"
	"time"

	"github.com/rusik69/govnogit/backend/internal/database"
	"github.com/rusik69/govnogit/backend/internal/models"
)

// PermissionService handles centralized access control logic
type PermissionService struct {
	db          *sql.DB
	userService *UserService
	orgService  *OrganizationService
}

// NewPermissionService creates a new permission service
func NewPermissionService() *PermissionService {
	return &PermissionService{
		db:          database.GetDB(),
		userService: NewUserService(),
		orgService:  NewOrganizationService(),
	}
}

// NewPermissionServiceWithDB creates a new permission service with a specific database connection
func NewPermissionServiceWithDB(db *sql.DB) *PermissionService {
	userService := &UserService{db: db}
	orgService := NewOrganizationServiceWithDB(db)
	return &PermissionService{
		db:          db,
		userService: userService,
		orgService:  orgService,
	}
}

// AuditAction represents types of actions that can be audited
type AuditAction string

const (
	AuditActionUserCreate           AuditAction = "user_create"
	AuditActionUserUpdate           AuditAction = "user_update"
	AuditActionUserDelete           AuditAction = "user_delete"
	AuditActionUserPasswordChange   AuditAction = "user_password_change"
	AuditActionUserRoleChange       AuditAction = "user_role_change"
	AuditActionUserStatusChange     AuditAction = "user_status_change"
	AuditActionOrganizationCreate   AuditAction = "organization_create"
	AuditActionOrganizationUpdate   AuditAction = "organization_update"
	AuditActionOrganizationDelete   AuditAction = "organization_delete"
	AuditActionMemberAdd            AuditAction = "member_add"
	AuditActionMemberRemove         AuditAction = "member_remove"
	AuditActionMemberRoleChange     AuditAction = "member_role_change"
	AuditActionInvitationCreate     AuditAction = "invitation_create"
	AuditActionInvitationAccept     AuditAction = "invitation_accept"
	AuditActionInvitationCancel     AuditAction = "invitation_cancel"
	AuditActionRepositoryCreate     AuditAction = "repository_create"
	AuditActionRepositoryUpdate     AuditAction = "repository_update"
	AuditActionRepositoryDelete     AuditAction = "repository_delete"
	AuditActionRepositoryTransfer   AuditAction = "repository_transfer"
	AuditActionRepositoryAccess     AuditAction = "repository_access"
	AuditActionSystemSettingsChange AuditAction = "system_settings_change"
	AuditActionLogin                AuditAction = "login"
	AuditActionLogout               AuditAction = "logout"
	AuditActionLoginFailed          AuditAction = "login_failed"
)

// AuditLog represents an audit log entry
type AuditLog struct {
	ID          int         `json:"id" db:"id"`
	UserID      *int        `json:"user_id" db:"user_id"`
	Action      AuditAction `json:"action" db:"action"`
	ResourceID  *int        `json:"resource_id" db:"resource_id"`
	ResourceType string     `json:"resource_type" db:"resource_type"`
	Details     string      `json:"details" db:"details"`
	IPAddress   string      `json:"ip_address" db:"ip_address"`
	UserAgent   string      `json:"user_agent" db:"user_agent"`
	CreatedAt   time.Time   `json:"created_at" db:"created_at"`
}

// User Management Permissions

// CanManageUsers checks if a user can manage other users
func (s *PermissionService) CanManageUsers(userID int) (bool, error) {
	user, err := s.userService.GetUser(userID)
	if err != nil {
		return false, fmt.Errorf("failed to get user: %w", err)
	}

	if !user.IsActive {
		return false, nil
	}

	return user.IsAdmin(), nil
}

// CanManageUser checks if a user can manage another specific user
func (s *PermissionService) CanManageUser(managerID, targetID int) (bool, error) {
	// Users can always manage themselves
	if managerID == targetID {
		return true, nil
	}

	manager, err := s.userService.GetUser(managerID)
	if err != nil {
		return false, fmt.Errorf("failed to get manager user: %w", err)
	}

	if !manager.IsActive {
		return false, nil
	}

	target, err := s.userService.GetUser(targetID)
	if err != nil {
		return false, fmt.Errorf("failed to get target user: %w", err)
	}

	// Root can manage anyone
	if manager.IsRoot() {
		return true, nil
	}

	// Admin can manage regular users but not other admins or root
	if manager.IsAdmin() {
		return target.Role == models.RoleUser, nil
	}

	return false, nil
}

// CanChangeUserRole checks if a user can change another user's role
func (s *PermissionService) CanChangeUserRole(managerID, targetID int, newRole models.UserRole) (bool, error) {
	manager, err := s.userService.GetUser(managerID)
	if err != nil {
		return false, fmt.Errorf("failed to get manager user: %w", err)
	}

	if !manager.IsActive {
		return false, nil
	}

	target, err := s.userService.GetUser(targetID)
	if err != nil {
		return false, fmt.Errorf("failed to get target user: %w", err)
	}

	// Only root can change roles to root
	if newRole == models.RoleRoot && !manager.IsRoot() {
		return false, nil
	}

	// Only root can change root users
	if target.IsRoot() && !manager.IsRoot() {
		return false, nil
	}

	// Root can change anyone's role
	if manager.IsRoot() {
		return true, nil
	}

	// Admin can change regular users to admin or user, but not to root
	if manager.IsAdmin() {
		return target.Role == models.RoleUser && newRole != models.RoleRoot, nil
	}

	return false, nil
}

// CanManageSystem checks if a user can manage system settings
func (s *PermissionService) CanManageSystem(userID int) (bool, error) {
	user, err := s.userService.GetUser(userID)
	if err != nil {
		return false, fmt.Errorf("failed to get user: %w", err)
	}

	return user.IsActive && user.IsRoot(), nil
}

// Organization Permissions

// CanManageOrganization checks if a user can manage organization settings
func (s *PermissionService) CanManageOrganization(userID, orgID int) (bool, error) {
	// Check if user is active
	user, err := s.userService.GetUser(userID)
	if err != nil {
		return false, fmt.Errorf("failed to get user: %w", err)
	}

	if !user.IsActive {
		return false, nil
	}

	// Root users can manage any organization
	if user.IsRoot() {
		return true, nil
	}

	// Check organization membership and role
	role, err := s.orgService.GetUserRole(orgID, userID)
	if err != nil {
		return false, nil // User is not a member
	}

	return role == models.OrgRoleOwner || role == models.OrgRoleAdmin, nil
}

// CanManageOrganizationMembers checks if a user can manage organization members
func (s *PermissionService) CanManageOrganizationMembers(userID, orgID int) (bool, error) {
	// Check if user is active
	user, err := s.userService.GetUser(userID)
	if err != nil {
		return false, fmt.Errorf("failed to get user: %w", err)
	}

	if !user.IsActive {
		return false, nil
	}

	// Root users can manage any organization
	if user.IsRoot() {
		return true, nil
	}

	// Check organization membership and role
	role, err := s.orgService.GetUserRole(orgID, userID)
	if err != nil {
		return false, nil // User is not a member
	}

	return role == models.OrgRoleOwner || role == models.OrgRoleAdmin, nil
}

// CanChangeOrganizationMemberRole checks if a user can change another member's role
func (s *PermissionService) CanChangeOrganizationMemberRole(managerID, targetID, orgID int, newRole models.OrganizationMemberRole) (bool, error) {
	// Check if manager can manage members
	canManage, err := s.CanManageOrganizationMembers(managerID, orgID)
	if err != nil || !canManage {
		return false, err
	}

	// Get manager's role
	managerRole, err := s.orgService.GetUserRole(orgID, managerID)
	if err != nil {
		return false, fmt.Errorf("failed to get manager role: %w", err)
	}

	// Get target's current role
	targetRole, err := s.orgService.GetUserRole(orgID, targetID)
	if err != nil {
		return false, fmt.Errorf("failed to get target role: %w", err)
	}

	// Only owners can promote to owner or demote owners
	if newRole == models.OrgRoleOwner || targetRole == models.OrgRoleOwner {
		return managerRole == models.OrgRoleOwner, nil
	}

	// Owners and admins can manage other roles
	return managerRole == models.OrgRoleOwner || managerRole == models.OrgRoleAdmin, nil
}

// CanDeleteOrganization checks if a user can delete an organization
func (s *PermissionService) CanDeleteOrganization(userID, orgID int) (bool, error) {
	// Check if user is active
	user, err := s.userService.GetUser(userID)
	if err != nil {
		return false, fmt.Errorf("failed to get user: %w", err)
	}

	if !user.IsActive {
		return false, nil
	}

	// Root users can delete any organization
	if user.IsRoot() {
		return true, nil
	}

	// Only organization owners can delete the organization
	role, err := s.orgService.GetUserRole(orgID, userID)
	if err != nil {
		return false, nil // User is not a member
	}

	return role == models.OrgRoleOwner, nil
}

// Repository Permissions

// CanAccessRepository checks if a user can access a repository
func (s *PermissionService) CanAccessRepository(userID, repoID int) (bool, error) {
	// Get repository details
	var repo models.Repository
	query := `
		SELECT id, name, owner_id, owner_type, visibility, is_private
		FROM repositories WHERE id = $1
	`
	err := s.db.QueryRow(query, repoID).Scan(
		&repo.ID, &repo.Name, &repo.OwnerID, &repo.OwnerType, &repo.Visibility, &repo.IsPrivate,
	)
	if err != nil {
		return false, fmt.Errorf("failed to get repository: %w", err)
	}

	// Public repositories are accessible to everyone
	if repo.IsPublic() {
		return true, nil
	}

	// Check if user is active
	user, err := s.userService.GetUser(userID)
	if err != nil {
		return false, fmt.Errorf("failed to get user: %w", err)
	}

	if !user.IsActive {
		return false, nil
	}

	// Root users can access any repository
	if user.IsRoot() {
		return true, nil
	}

	// Check ownership
	if repo.IsOwnedByUser() && repo.OwnerID == userID {
		return true, nil
	}

	if repo.IsOwnedByOrganization() {
		// Check if user is a member of the organization
		_, err := s.orgService.GetUserRole(repo.OwnerID, userID)
		if err == nil {
			return true, nil // User is a member
		}
	}

	// Check direct repository collaborator access
	var hasAccess bool
	err = s.db.QueryRow(
		"SELECT EXISTS(SELECT 1 FROM repository_collaborators WHERE repository_id = $1 AND user_id = $2)",
		repoID, userID,
	).Scan(&hasAccess)
	if err != nil {
		return false, fmt.Errorf("failed to check collaborator access: %w", err)
	}

	return hasAccess, nil
}

// CanModifyRepository checks if a user can modify a repository
func (s *PermissionService) CanModifyRepository(userID, repoID int) (bool, error) {
	// Get repository details
	var repo models.Repository
	query := `
		SELECT id, name, owner_id, owner_type, visibility, is_private
		FROM repositories WHERE id = $1
	`
	err := s.db.QueryRow(query, repoID).Scan(
		&repo.ID, &repo.Name, &repo.OwnerID, &repo.OwnerType, &repo.Visibility, &repo.IsPrivate,
	)
	if err != nil {
		return false, fmt.Errorf("failed to get repository: %w", err)
	}

	// Check if user is active
	user, err := s.userService.GetUser(userID)
	if err != nil {
		return false, fmt.Errorf("failed to get user: %w", err)
	}

	if !user.IsActive {
		return false, nil
	}

	// Root users can modify any repository
	if user.IsRoot() {
		return true, nil
	}

	// Check ownership
	if repo.IsOwnedByUser() && repo.OwnerID == userID {
		return true, nil
	}

	if repo.IsOwnedByOrganization() {
		// Check if user has sufficient role in the organization
		role, err := s.orgService.GetUserRole(repo.OwnerID, userID)
		if err != nil {
			// Check direct collaborator access with write permissions
			var permission string
			err = s.db.QueryRow(
				"SELECT permission FROM repository_collaborators WHERE repository_id = $1 AND user_id = $2",
				repoID, userID,
			).Scan(&permission)
			if err != nil {
				return false, nil
			}
			return permission == string(models.PermissionWrite) || permission == string(models.PermissionAdmin), nil
		}

		// Organization members with maintainer role or higher can modify repositories
		return role == models.OrgRoleOwner || role == models.OrgRoleAdmin || role == models.OrgRoleMaintainer, nil
	}

	// Check direct repository collaborator access with write permissions
	var permission string
	err = s.db.QueryRow(
		"SELECT permission FROM repository_collaborators WHERE repository_id = $1 AND user_id = $2",
		repoID, userID,
	).Scan(&permission)
	if err != nil {
		return false, nil
	}

	return permission == string(models.PermissionWrite) || permission == string(models.PermissionAdmin), nil
}

// CanAdminRepository checks if a user can perform admin actions on a repository
func (s *PermissionService) CanAdminRepository(userID, repoID int) (bool, error) {
	// Get repository details
	var repo models.Repository
	query := `
		SELECT id, name, owner_id, owner_type, visibility, is_private
		FROM repositories WHERE id = $1
	`
	err := s.db.QueryRow(query, repoID).Scan(
		&repo.ID, &repo.Name, &repo.OwnerID, &repo.OwnerType, &repo.Visibility, &repo.IsPrivate,
	)
	if err != nil {
		return false, fmt.Errorf("failed to get repository: %w", err)
	}

	// Check if user is active
	user, err := s.userService.GetUser(userID)
	if err != nil {
		return false, fmt.Errorf("failed to get user: %w", err)
	}

	if !user.IsActive {
		return false, nil
	}

	// Root users can admin any repository
	if user.IsRoot() {
		return true, nil
	}

	// Check ownership
	if repo.IsOwnedByUser() && repo.OwnerID == userID {
		return true, nil
	}

	if repo.IsOwnedByOrganization() {
		// Check if user has sufficient role in the organization
		role, err := s.orgService.GetUserRole(repo.OwnerID, userID)
		if err != nil {
			// Check direct collaborator access with admin permissions
			var permission string
			err = s.db.QueryRow(
				"SELECT permission FROM repository_collaborators WHERE repository_id = $1 AND user_id = $2",
				repoID, userID,
			).Scan(&permission)
			if err != nil {
				return false, nil
			}
			return permission == string(models.PermissionAdmin), nil
		}

		// Organization owners and admins can admin repositories
		return role == models.OrgRoleOwner || role == models.OrgRoleAdmin, nil
	}

	// Check direct repository collaborator access with admin permissions
	var permission string
	err = s.db.QueryRow(
		"SELECT permission FROM repository_collaborators WHERE repository_id = $1 AND user_id = $2",
		repoID, userID,
	).Scan(&permission)
	if err != nil {
		return false, nil
	}

	return permission == string(models.PermissionAdmin), nil
}

// CanTransferRepository checks if a user can transfer repository ownership
func (s *PermissionService) CanTransferRepository(userID, repoID int) (bool, error) {
	// Only repository admins can transfer ownership
	return s.CanAdminRepository(userID, repoID)
}

// CanCreateRepositoryInOrganization checks if a user can create repositories in an organization
func (s *PermissionService) CanCreateRepositoryInOrganization(userID, orgID int) (bool, error) {
	// Check if user is active
	user, err := s.userService.GetUser(userID)
	if err != nil {
		return false, fmt.Errorf("failed to get user: %w", err)
	}

	if !user.IsActive {
		return false, nil
	}

	// Root users can create repositories in any organization
	if user.IsRoot() {
		return true, nil
	}

	// Check organization membership and role
	role, err := s.orgService.GetUserRole(orgID, userID)
	if err != nil {
		return false, nil // User is not a member
	}

	// Members with developer role or higher can create repositories
	return role == models.OrgRoleOwner || role == models.OrgRoleAdmin || 
		   role == models.OrgRoleMaintainer || role == models.OrgRoleDeveloper, nil
}

// Audit Logging

// LogAuditEvent logs a security-sensitive operation
func (s *PermissionService) LogAuditEvent(userID *int, action AuditAction, resourceID *int, resourceType, details, ipAddress, userAgent string) error {
	query := `
		INSERT INTO audit_logs (user_id, action, resource_id, resource_type, details, ip_address, user_agent, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
	`
	_, err := s.db.Exec(query, userID, action, resourceID, resourceType, details, ipAddress, userAgent, time.Now())
	if err != nil {
		return fmt.Errorf("failed to log audit event: %w", err)
	}

	return nil
}

// GetAuditLogs retrieves audit logs with pagination and filtering
func (s *PermissionService) GetAuditLogs(userID *int, action AuditAction, resourceType string, limit, offset int) ([]*AuditLog, error) {
	whereConditions := []string{}
	args := []interface{}{}
	argIndex := 1

	if userID != nil {
		whereConditions = append(whereConditions, fmt.Sprintf("user_id = $%d", argIndex))
		args = append(args, *userID)
		argIndex++
	}

	if action != "" {
		whereConditions = append(whereConditions, fmt.Sprintf("action = $%d", argIndex))
		args = append(args, action)
		argIndex++
	}

	if resourceType != "" {
		whereConditions = append(whereConditions, fmt.Sprintf("resource_type = $%d", argIndex))
		args = append(args, resourceType)
		argIndex++
	}

	whereClause := ""
	if len(whereConditions) > 0 {
		whereClause = "WHERE " + fmt.Sprintf("%s", whereConditions[0])
		for i := 1; i < len(whereConditions); i++ {
			whereClause += " AND " + whereConditions[i]
		}
	}

	query := fmt.Sprintf(`
		SELECT id, user_id, action, resource_id, resource_type, details, ip_address, user_agent, created_at
		FROM audit_logs
		%s
		ORDER BY created_at DESC
		LIMIT $%d OFFSET $%d
	`, whereClause, argIndex, argIndex+1)

	args = append(args, limit, offset)
	rows, err := s.db.Query(query, args...)
	if err != nil {
		return nil, fmt.Errorf("failed to get audit logs: %w", err)
	}
	defer func() {
		if err := rows.Close(); err != nil {
			log.Printf("Error closing rows: %v", err)
		}
	}()

	var logs []*AuditLog
	for rows.Next() {
		var auditLog AuditLog
		err := rows.Scan(
			&auditLog.ID, &auditLog.UserID, &auditLog.Action, &auditLog.ResourceID,
			&auditLog.ResourceType, &auditLog.Details, &auditLog.IPAddress,
			&auditLog.UserAgent, &auditLog.CreatedAt,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to scan audit log: %w", err)
		}
		logs = append(logs, &auditLog)
	}

	return logs, nil
}

// GetAuditLogCount returns the total count of audit logs matching the criteria
func (s *PermissionService) GetAuditLogCount(userID *int, action AuditAction, resourceType string) (int, error) {
	whereConditions := []string{}
	args := []interface{}{}
	argIndex := 1

	if userID != nil {
		whereConditions = append(whereConditions, fmt.Sprintf("user_id = $%d", argIndex))
		args = append(args, *userID)
		argIndex++
	}

	if action != "" {
		whereConditions = append(whereConditions, fmt.Sprintf("action = $%d", argIndex))
		args = append(args, action)
		argIndex++
	}

	if resourceType != "" {
		whereConditions = append(whereConditions, fmt.Sprintf("resource_type = $%d", argIndex))
		args = append(args, resourceType)
		argIndex++
	}

	whereClause := ""
	if len(whereConditions) > 0 {
		whereClause = "WHERE " + fmt.Sprintf("%s", whereConditions[0])
		for i := 1; i < len(whereConditions); i++ {
			whereClause += " AND " + whereConditions[i]
		}
	}

	query := fmt.Sprintf("SELECT COUNT(*) FROM audit_logs %s", whereClause)

	var count int
	err := s.db.QueryRow(query, args...).Scan(&count)
	if err != nil {
		return 0, fmt.Errorf("failed to get audit log count: %w", err)
	}

	return count, nil
}

// Security Monitoring

// DetectSuspiciousActivity detects potentially suspicious activities
func (s *PermissionService) DetectSuspiciousActivity(userID int, ipAddress string, timeWindow time.Duration) (bool, error) {
	// Check for multiple failed login attempts
	var failedAttempts int
	err := s.db.QueryRow(`
		SELECT COUNT(*) 
		FROM audit_logs 
		WHERE user_id = $1 AND action = $2 AND ip_address = $3 AND created_at > $4
	`, userID, AuditActionLoginFailed, ipAddress, time.Now().Add(-timeWindow)).Scan(&failedAttempts)
	if err != nil {
		return false, fmt.Errorf("failed to check failed login attempts: %w", err)
	}

	if failedAttempts >= 5 {
		return true, nil
	}

	// Check for rapid role changes
	var roleChanges int
	err = s.db.QueryRow(`
		SELECT COUNT(*) 
		FROM audit_logs 
		WHERE resource_id = $1 AND action = $2 AND created_at > $3
	`, userID, AuditActionUserRoleChange, time.Now().Add(-timeWindow)).Scan(&roleChanges)
	if err != nil {
		return false, fmt.Errorf("failed to check role changes: %w", err)
	}

	if roleChanges >= 3 {
		return true, nil
	}

	// Check for unusual access patterns (accessing many repositories in short time)
	var repoAccesses int
	err = s.db.QueryRow(`
		SELECT COUNT(DISTINCT resource_id) 
		FROM audit_logs 
		WHERE user_id = $1 AND action = $2 AND resource_type = 'repository' AND created_at > $3
	`, userID, AuditActionRepositoryAccess, time.Now().Add(-time.Hour)).Scan(&repoAccesses)
	if err != nil {
		return false, fmt.Errorf("failed to check repository accesses: %w", err)
	}

	if repoAccesses >= 20 {
		return true, nil
	}

	return false, nil
}

// GetSecurityAlerts returns recent security alerts
func (s *PermissionService) GetSecurityAlerts(limit int) ([]map[string]interface{}, error) {
	// Get recent failed login attempts
	query := `
		SELECT user_id, ip_address, COUNT(*) as attempts, MAX(created_at) as last_attempt
		FROM audit_logs 
		WHERE action = $1 AND created_at > $2
		GROUP BY user_id, ip_address
		HAVING COUNT(*) >= 3
		ORDER BY last_attempt DESC
		LIMIT $3
	`
	rows, err := s.db.Query(query, AuditActionLoginFailed, time.Now().Add(-24*time.Hour), limit)
	if err != nil {
		return nil, fmt.Errorf("failed to get security alerts: %w", err)
	}
	defer func() {
		if err := rows.Close(); err != nil {
			log.Printf("Error closing rows: %v", err)
		}
	}()

	var alerts []map[string]interface{}
	for rows.Next() {
		var userID *int
		var ipAddress string
		var attempts int
		var lastAttempt time.Time

		err := rows.Scan(&userID, &ipAddress, &attempts, &lastAttempt)
		if err != nil {
			return nil, fmt.Errorf("failed to scan security alert: %w", err)
		}

		alert := map[string]interface{}{
			"type":         "failed_login_attempts",
			"user_id":      userID,
			"ip_address":   ipAddress,
			"attempts":     attempts,
			"last_attempt": lastAttempt,
			"severity":     "medium",
		}

		if attempts >= 10 {
			alert["severity"] = "high"
		}

		alerts = append(alerts, alert)
	}

	return alerts, nil
}

// Validation helpers

// ValidatePermissionLevel validates a repository permission level
func (s *PermissionService) ValidatePermissionLevel(permission models.RepositoryPermissionLevel) bool {
	validPermissions := []models.RepositoryPermissionLevel{
		models.PermissionRead,
		models.PermissionWrite,
		models.PermissionAdmin,
	}

	for _, validPerm := range validPermissions {
		if permission == validPerm {
			return true
		}
	}

	return false
}

// ValidateOrganizationRole validates an organization member role
func (s *PermissionService) ValidateOrganizationRole(role models.OrganizationMemberRole) bool {
	validRoles := []models.OrganizationMemberRole{
		models.OrgRoleOwner,
		models.OrgRoleAdmin,
		models.OrgRoleMaintainer,
		models.OrgRoleDeveloper,
		models.OrgRoleGuest,
	}

	for _, validRole := range validRoles {
		if role == validRole {
			return true
		}
	}

	return false
}

// ValidateUserRole validates a user role
func (s *PermissionService) ValidateUserRole(role models.UserRole) bool {
	validRoles := []models.UserRole{
		models.RoleRoot,
		models.RoleAdmin,
		models.RoleUser,
	}

	for _, validRole := range validRoles {
		if role == validRole {
			return true
		}
	}

	return false
}