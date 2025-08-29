package services

import (
	"database/sql"
	"fmt"
	"log"
	"runtime"
	"time"

	"github.com/rusik69/govnogit/backend/internal/database"
	"github.com/rusik69/govnogit/backend/internal/models"
)

// AdminService handles administrative operations and system monitoring
type AdminService struct {
	db              *sql.DB
	userService     *UserService
	orgService      *OrganizationService
}

// NewAdminService creates a new admin service
func NewAdminService() *AdminService {
	return &AdminService{
		db:              database.GetDB(),
		userService:     NewUserService(),
		orgService:      NewOrganizationService(),
	}
}

// SystemStatistics represents comprehensive system statistics
type SystemStatistics struct {
	Users         map[string]interface{} `json:"users"`
	Organizations map[string]interface{} `json:"organizations"`
	Repositories  map[string]interface{} `json:"repositories"`
	System        map[string]interface{} `json:"system"`
	Activity      map[string]interface{} `json:"activity"`
}

// UserActivityLog represents a user activity log entry
type UserActivityLog struct {
	ID        int       `json:"id"`
	UserID    int       `json:"user_id"`
	Username  string    `json:"username"`
	Action    string    `json:"action"`
	Resource  string    `json:"resource"`
	Details   string    `json:"details"`
	IPAddress string    `json:"ip_address"`
	UserAgent string    `json:"user_agent"`
	CreatedAt time.Time `json:"created_at"`
}

// AdminAuditLog represents an audit log entry for security monitoring
type AdminAuditLog struct {
	ID          int       `json:"id"`
	UserID      *int      `json:"user_id"`
	Username    *string   `json:"username"`
	Action      string    `json:"action"`
	Resource    string    `json:"resource"`
	ResourceID  *int      `json:"resource_id"`
	Details     string    `json:"details"`
	IPAddress   string    `json:"ip_address"`
	UserAgent   string    `json:"user_agent"`
	Success     bool      `json:"success"`
	ErrorMsg    *string   `json:"error_message"`
	CreatedAt   time.Time `json:"created_at"`
}

// OrganizationOversight represents organization data for admin oversight
type OrganizationOversight struct {
	*models.Organization
	MemberCount     int       `json:"member_count"`
	RepositoryCount int       `json:"repository_count"`
	OwnerUsername   string    `json:"owner_username"`
	LastActivity    *time.Time `json:"last_activity"`
}

// SystemHealthMetrics represents system health and performance metrics
type SystemHealthMetrics struct {
	Database    map[string]interface{} `json:"database"`
	Memory      map[string]interface{} `json:"memory"`
	Storage     map[string]interface{} `json:"storage"`
	Performance map[string]interface{} `json:"performance"`
	Uptime      map[string]interface{} `json:"uptime"`
}

// BulkActionResult represents the result of a bulk action
type BulkActionResult struct {
	UserID  int    `json:"user_id"`
	Success bool   `json:"success"`
	Error   string `json:"error,omitempty"`
}

// GetSystemStatistics returns comprehensive system statistics
func (s *AdminService) GetSystemStatistics() (*SystemStatistics, error) {
	stats := &SystemStatistics{}

	// Get user statistics
	userStats, err := s.userService.GetUserStatistics()
	if err != nil {
		return nil, fmt.Errorf("failed to get user statistics: %w", err)
	}
	stats.Users = userStats

	// Get organization statistics
	orgStats, err := s.getOrganizationStatistics()
	if err != nil {
		return nil, fmt.Errorf("failed to get organization statistics: %w", err)
	}
	stats.Organizations = orgStats

	// Get repository statistics
	repoStats, err := s.getRepositoryStatistics()
	if err != nil {
		return nil, fmt.Errorf("failed to get repository statistics: %w", err)
	}
	stats.Repositories = repoStats

	// Get system statistics
	systemStats, err := s.getSystemStatistics()
	if err != nil {
		return nil, fmt.Errorf("failed to get system statistics: %w", err)
	}
	stats.System = systemStats

	// Get activity statistics
	activityStats, err := s.getActivityStatistics()
	if err != nil {
		return nil, fmt.Errorf("failed to get activity statistics: %w", err)
	}
	stats.Activity = activityStats

	return stats, nil
}

// getOrganizationStatistics returns organization-related statistics
func (s *AdminService) getOrganizationStatistics() (map[string]interface{}, error) {
	stats := make(map[string]interface{})

	// Total organizations
	var totalOrgs int
	err := s.db.QueryRow("SELECT COUNT(*) FROM organizations WHERE is_active = true").Scan(&totalOrgs)
	if err != nil {
		return nil, fmt.Errorf("failed to get total organizations: %w", err)
	}
	stats["total_organizations"] = totalOrgs

	// Organizations created in last 30 days
	var recentOrgs int
	thirtyDaysAgo := time.Now().AddDate(0, 0, -30)
	err = s.db.QueryRow("SELECT COUNT(*) FROM organizations WHERE is_active = true AND created_at >= $1", thirtyDaysAgo).Scan(&recentOrgs)
	if err != nil {
		return nil, fmt.Errorf("failed to get recent organizations: %w", err)
	}
	stats["recent_organizations"] = recentOrgs

	// Average members per organization
	var avgMembers float64
	err = s.db.QueryRow(`
		SELECT COALESCE(AVG(member_count), 0) 
		FROM (
			SELECT COUNT(*) as member_count 
			FROM organization_members om 
			JOIN organizations o ON om.organization_id = o.id 
			WHERE o.is_active = true 
			GROUP BY om.organization_id
		) as org_members
	`).Scan(&avgMembers)
	if err != nil {
		return nil, fmt.Errorf("failed to get average members: %w", err)
	}
	stats["average_members_per_organization"] = avgMembers

	// Organizations by size
	orgSizes := make(map[string]int)
	rows, err := s.db.Query(`
		SELECT 
			CASE 
				WHEN member_count = 1 THEN 'single_member'
				WHEN member_count BETWEEN 2 AND 5 THEN 'small'
				WHEN member_count BETWEEN 6 AND 20 THEN 'medium'
				ELSE 'large'
			END as size_category,
			COUNT(*) as count
		FROM (
			SELECT om.organization_id, COUNT(*) as member_count
			FROM organization_members om
			JOIN organizations o ON om.organization_id = o.id
			WHERE o.is_active = true
			GROUP BY om.organization_id
		) as org_sizes
		GROUP BY size_category
	`)
	if err != nil {
		return nil, fmt.Errorf("failed to get organization sizes: %w", err)
	}
	defer func() {
		if err := rows.Close(); err != nil {
			log.Printf("Error closing rows: %v", err)
		}
	}()

	for rows.Next() {
		var category string
		var count int
		if err := rows.Scan(&category, &count); err != nil {
			return nil, fmt.Errorf("failed to scan organization size: %w", err)
		}
		orgSizes[category] = count
	}
	stats["organizations_by_size"] = orgSizes

	return stats, nil
}

// getRepositoryStatistics returns repository-related statistics
func (s *AdminService) getRepositoryStatistics() (map[string]interface{}, error) {
	stats := make(map[string]interface{})

	// Total repositories
	var totalRepos int
	err := s.db.QueryRow("SELECT COUNT(*) FROM repositories").Scan(&totalRepos)
	if err != nil {
		return nil, fmt.Errorf("failed to get total repositories: %w", err)
	}
	stats["total_repositories"] = totalRepos

	// Repositories by owner type
	var userRepos, orgRepos int
	err = s.db.QueryRow("SELECT COUNT(*) FROM repositories WHERE owner_type = 'user'").Scan(&userRepos)
	if err != nil {
		return nil, fmt.Errorf("failed to get user repositories: %w", err)
	}
	err = s.db.QueryRow("SELECT COUNT(*) FROM repositories WHERE owner_type = 'organization'").Scan(&orgRepos)
	if err != nil {
		return nil, fmt.Errorf("failed to get organization repositories: %w", err)
	}
	stats["repositories_by_owner"] = map[string]int{
		"user":         userRepos,
		"organization": orgRepos,
	}

	// Recent repositories (last 30 days)
	var recentRepos int
	thirtyDaysAgo := time.Now().AddDate(0, 0, -30)
	err = s.db.QueryRow("SELECT COUNT(*) FROM repositories WHERE created_at >= $1", thirtyDaysAgo).Scan(&recentRepos)
	if err != nil {
		return nil, fmt.Errorf("failed to get recent repositories: %w", err)
	}
	stats["recent_repositories"] = recentRepos

	// Repository visibility distribution
	visibilityStats := make(map[string]int)
	rows, err := s.db.Query("SELECT visibility, COUNT(*) FROM repositories GROUP BY visibility")
	if err != nil {
		return nil, fmt.Errorf("failed to get repository visibility stats: %w", err)
	}
	defer func() {
		if err := rows.Close(); err != nil {
			log.Printf("Error closing rows: %v", err)
		}
	}()

	for rows.Next() {
		var visibility string
		var count int
		if err := rows.Scan(&visibility, &count); err != nil {
			return nil, fmt.Errorf("failed to scan visibility stats: %w", err)
		}
		visibilityStats[visibility] = count
	}
	stats["repositories_by_visibility"] = visibilityStats

	return stats, nil
}

// getSystemStatistics returns system-level statistics
func (s *AdminService) getSystemStatistics() (map[string]interface{}, error) {
	stats := make(map[string]interface{})

	// Database connection count
	var dbConnections int
	err := s.db.QueryRow("SELECT COUNT(*) FROM pg_stat_activity WHERE state = 'active'").Scan(&dbConnections)
	if err != nil {
		// Fallback for non-PostgreSQL databases
		dbConnections = 1
	}
	stats["database_connections"] = dbConnections

	// Memory usage
	var m runtime.MemStats
	runtime.ReadMemStats(&m)
	stats["memory_usage"] = map[string]interface{}{
		"allocated_mb":     m.Alloc / 1024 / 1024,
		"total_allocated":  m.TotalAlloc / 1024 / 1024,
		"system_mb":        m.Sys / 1024 / 1024,
		"gc_cycles":        m.NumGC,
	}

	// Goroutine count
	stats["goroutines"] = runtime.NumGoroutine()

	// System uptime (approximate based on first user creation)
	var firstUserCreated time.Time
	err = s.db.QueryRow("SELECT MIN(created_at) FROM users").Scan(&firstUserCreated)
	if err == nil {
		uptime := time.Since(firstUserCreated)
		stats["system_uptime_hours"] = int(uptime.Hours())
	}

	return stats, nil
}

// getActivityStatistics returns activity-related statistics
func (s *AdminService) getActivityStatistics() (map[string]interface{}, error) {
	stats := make(map[string]interface{})

	// Recent logins (last 24 hours)
	var recentLogins int
	twentyFourHoursAgo := time.Now().Add(-24 * time.Hour)
	err := s.db.QueryRow("SELECT COUNT(*) FROM users WHERE last_login_at >= $1", twentyFourHoursAgo).Scan(&recentLogins)
	if err != nil {
		return nil, fmt.Errorf("failed to get recent logins: %w", err)
	}
	stats["recent_logins_24h"] = recentLogins

	// Active users (logged in within last 7 days)
	var activeUsers int
	sevenDaysAgo := time.Now().AddDate(0, 0, -7)
	err = s.db.QueryRow("SELECT COUNT(*) FROM users WHERE last_login_at >= $1", sevenDaysAgo).Scan(&activeUsers)
	if err != nil {
		return nil, fmt.Errorf("failed to get active users: %w", err)
	}
	stats["active_users_7d"] = activeUsers

	// Recent organization invitations
	var recentInvitations int
	err = s.db.QueryRow("SELECT COUNT(*) FROM organization_invitations WHERE created_at >= $1", sevenDaysAgo).Scan(&recentInvitations)
	if err != nil {
		return nil, fmt.Errorf("failed to get recent invitations: %w", err)
	}
	stats["recent_invitations_7d"] = recentInvitations

	return stats, nil
}

// GetUserActivityLogs returns user activity logs with pagination and filtering
func (s *AdminService) GetUserActivityLogs(limit, offset int, startTime, endTime *time.Time) ([]*UserActivityLog, int, error) {
	// Build WHERE clause for time filtering
	whereClause := "WHERE 1=1"
	args := []interface{}{}
	argIndex := 1

	if startTime != nil {
		whereClause += fmt.Sprintf(" AND ual.created_at >= $%d", argIndex)
		args = append(args, *startTime)
		argIndex++
	}

	if endTime != nil {
		whereClause += fmt.Sprintf(" AND ual.created_at <= $%d", argIndex)
		args = append(args, *endTime)
		argIndex++
	}

	// Get total count
	countQuery := fmt.Sprintf(`
		SELECT COUNT(*) 
		FROM user_activity_logs ual 
		JOIN users u ON ual.user_id = u.id 
		%s
	`, whereClause)

	var total int
	err := s.db.QueryRow(countQuery, args...).Scan(&total)
	if err != nil {
		return nil, 0, fmt.Errorf("failed to count activity logs: %w", err)
	}

	// Get paginated results
	query := fmt.Sprintf(`
		SELECT ual.id, ual.user_id, u.username, ual.action, ual.resource, 
		       ual.details, ual.ip_address, ual.user_agent, ual.created_at
		FROM user_activity_logs ual
		JOIN users u ON ual.user_id = u.id
		%s
		ORDER BY ual.created_at DESC
		LIMIT $%d OFFSET $%d
	`, whereClause, argIndex, argIndex+1)

	args = append(args, limit, offset)
	rows, err := s.db.Query(query, args...)
	if err != nil {
		return nil, 0, fmt.Errorf("failed to get activity logs: %w", err)
	}
	defer func() {
		if err := rows.Close(); err != nil {
			log.Printf("Error closing rows: %v", err)
		}
	}()

	var logs []*UserActivityLog
	for rows.Next() {
		var log UserActivityLog
		err := rows.Scan(
			&log.ID, &log.UserID, &log.Username, &log.Action, &log.Resource,
			&log.Details, &log.IPAddress, &log.UserAgent, &log.CreatedAt,
		)
		if err != nil {
			return nil, 0, fmt.Errorf("failed to scan activity log: %w", err)
		}
		logs = append(logs, &log)
	}

	return logs, total, nil
}

// GetAuditLogs returns audit logs with pagination and filtering
func (s *AdminService) GetAuditLogs(limit, offset int, action string, userID *int, startTime, endTime *time.Time) ([]*AdminAuditLog, int, error) {
	// Build WHERE clause for filtering
	whereClause := "WHERE 1=1"
	args := []interface{}{}
	argIndex := 1

	if action != "" {
		whereClause += fmt.Sprintf(" AND al.action = $%d", argIndex)
		args = append(args, action)
		argIndex++
	}

	if userID != nil {
		whereClause += fmt.Sprintf(" AND al.user_id = $%d", argIndex)
		args = append(args, *userID)
		argIndex++
	}

	if startTime != nil {
		whereClause += fmt.Sprintf(" AND al.created_at >= $%d", argIndex)
		args = append(args, *startTime)
		argIndex++
	}

	if endTime != nil {
		whereClause += fmt.Sprintf(" AND al.created_at <= $%d", argIndex)
		args = append(args, *endTime)
		argIndex++
	}

	// Get total count
	countQuery := fmt.Sprintf(`
		SELECT COUNT(*) 
		FROM audit_logs al 
		%s
	`, whereClause)

	var total int
	err := s.db.QueryRow(countQuery, args...).Scan(&total)
	if err != nil {
		return nil, 0, fmt.Errorf("failed to count audit logs: %w", err)
	}

	// Get paginated results
	query := fmt.Sprintf(`
		SELECT al.id, al.user_id, u.username, al.action, al.resource, al.resource_id,
		       al.details, al.ip_address, al.user_agent, al.success, al.error_message, al.created_at
		FROM audit_logs al
		LEFT JOIN users u ON al.user_id = u.id
		%s
		ORDER BY al.created_at DESC
		LIMIT $%d OFFSET $%d
	`, whereClause, argIndex, argIndex+1)

	args = append(args, limit, offset)
	rows, err := s.db.Query(query, args...)
	if err != nil {
		return nil, 0, fmt.Errorf("failed to get audit logs: %w", err)
	}
	defer func() {
		if err := rows.Close(); err != nil {
			log.Printf("Error closing rows: %v", err)
		}
	}()

	var logs []*AdminAuditLog
	for rows.Next() {
		var log AdminAuditLog
		err := rows.Scan(
			&log.ID, &log.UserID, &log.Username, &log.Action, &log.Resource, &log.ResourceID,
			&log.Details, &log.IPAddress, &log.UserAgent, &log.Success, &log.ErrorMsg, &log.CreatedAt,
		)
		if err != nil {
			return nil, 0, fmt.Errorf("failed to scan audit log: %w", err)
		}
		logs = append(logs, &log)
	}

	return logs, total, nil
}

// GetOrganizationOversight returns organization oversight data for admin management
func (s *AdminService) GetOrganizationOversight(limit, offset int) ([]*OrganizationOversight, int, error) {
	// Get total count
	var total int
	err := s.db.QueryRow("SELECT COUNT(*) FROM organizations WHERE is_active = true").Scan(&total)
	if err != nil {
		return nil, 0, fmt.Errorf("failed to count organizations: %w", err)
	}

	// Get paginated results with additional data
	query := `
		SELECT o.id, o.name, o.display_name, o.description, o.avatar_url, o.website, o.location,
		       o.created_by, o.is_active, o.created_at, o.updated_at,
		       COALESCE(member_count.count, 0) as member_count,
		       COALESCE(repo_count.count, 0) as repository_count,
		       u.username as owner_username,
		       latest_activity.last_activity
		FROM organizations o
		JOIN users u ON o.created_by = u.id
		LEFT JOIN (
			SELECT organization_id, COUNT(*) as count 
			FROM organization_members 
			GROUP BY organization_id
		) member_count ON o.id = member_count.organization_id
		LEFT JOIN (
			SELECT owner_id, COUNT(*) as count 
			FROM repositories 
			WHERE owner_type = 'organization' 
			GROUP BY owner_id
		) repo_count ON o.id = repo_count.owner_id
		LEFT JOIN (
			SELECT om.organization_id, MAX(om.joined_at) as last_activity
			FROM organization_members om
			GROUP BY om.organization_id
		) latest_activity ON o.id = latest_activity.organization_id
		WHERE o.is_active = true
		ORDER BY o.created_at DESC
		LIMIT $1 OFFSET $2
	`

	rows, err := s.db.Query(query, limit, offset)
	if err != nil {
		return nil, 0, fmt.Errorf("failed to get organization oversight: %w", err)
	}
	defer func() {
		if err := rows.Close(); err != nil {
			log.Printf("Error closing rows: %v", err)
		}
	}()

	var oversight []*OrganizationOversight
	for rows.Next() {
		var org models.Organization
		var data OrganizationOversight
		err := rows.Scan(
			&org.ID, &org.Name, &org.DisplayName, &org.Description, &org.AvatarURL,
			&org.Website, &org.Location, &org.CreatedBy, &org.IsActive,
			&org.CreatedAt, &org.UpdatedAt, &data.MemberCount, &data.RepositoryCount,
			&data.OwnerUsername, &data.LastActivity,
		)
		if err != nil {
			return nil, 0, fmt.Errorf("failed to scan organization oversight: %w", err)
		}
		data.Organization = &org
		oversight = append(oversight, &data)
	}

	return oversight, total, nil
}

// GetSystemHealthMetrics returns system health and performance metrics
func (s *AdminService) GetSystemHealthMetrics() (*SystemHealthMetrics, error) {
	metrics := &SystemHealthMetrics{}

	// Database metrics
	dbMetrics := make(map[string]interface{})
	
	// Test database connectivity
	if err := s.db.Ping(); err != nil {
		dbMetrics["status"] = "unhealthy"
		dbMetrics["error"] = err.Error()
	} else {
		dbMetrics["status"] = "healthy"
	}

	// Database size (PostgreSQL specific, fallback for others)
	var dbSize int64
	err := s.db.QueryRow("SELECT pg_database_size(current_database())").Scan(&dbSize)
	if err != nil {
		// Fallback: estimate based on table counts
		var tableCount int
		s.db.QueryRow("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public'").Scan(&tableCount)
		dbMetrics["table_count"] = tableCount
	} else {
		dbMetrics["size_mb"] = dbSize / 1024 / 1024
	}

	metrics.Database = dbMetrics

	// Memory metrics
	var m runtime.MemStats
	runtime.ReadMemStats(&m)
	metrics.Memory = map[string]interface{}{
		"allocated_mb":    m.Alloc / 1024 / 1024,
		"total_alloc_mb":  m.TotalAlloc / 1024 / 1024,
		"system_mb":       m.Sys / 1024 / 1024,
		"gc_cycles":       m.NumGC,
		"goroutines":      runtime.NumGoroutine(),
	}

	// Storage metrics (basic implementation)
	metrics.Storage = map[string]interface{}{
		"status": "healthy", // Placeholder - would need OS-specific implementation
	}

	// Performance metrics
	metrics.Performance = map[string]interface{}{
		"cpu_cores":    runtime.NumCPU(),
		"go_version":   runtime.Version(),
	}

	// Uptime metrics
	var firstUserCreated time.Time
	err = s.db.QueryRow("SELECT MIN(created_at) FROM users").Scan(&firstUserCreated)
	if err == nil {
		uptime := time.Since(firstUserCreated)
		metrics.Uptime = map[string]interface{}{
			"hours":   int(uptime.Hours()),
			"days":    int(uptime.Hours() / 24),
			"started": firstUserCreated,
		}
	}

	return metrics, nil
}

// BulkUserActions performs bulk actions on multiple users
func (s *AdminService) BulkUserActions(userIDs []int, action string, performedBy int) ([]*BulkActionResult, error) {
	var results []*BulkActionResult

	for _, userID := range userIDs {
		result := &BulkActionResult{UserID: userID, Success: false}

		switch action {
		case "activate":
			err := s.userService.UpdateUserStatus(userID, true, performedBy)
			if err != nil {
				result.Error = err.Error()
			} else {
				result.Success = true
			}
		case "deactivate":
			err := s.userService.UpdateUserStatus(userID, false, performedBy)
			if err != nil {
				result.Error = err.Error()
			} else {
				result.Success = true
			}
		case "delete":
			err := s.userService.DeleteUser(userID, performedBy)
			if err != nil {
				result.Error = err.Error()
			} else {
				result.Success = true
			}
		default:
			result.Error = "unknown action: " + action
		}

		results = append(results, result)
	}

	return results, nil
}

// BulkOrganizationActions performs bulk actions on multiple organizations
func (s *AdminService) BulkOrganizationActions(orgIDs []int, action string, performedBy int) ([]*BulkActionResult, error) {
	var results []*BulkActionResult

	for _, orgID := range orgIDs {
		result := &BulkActionResult{UserID: orgID, Success: false} // Reusing UserID field for OrgID

		switch action {
		case "deactivate":
			err := s.deactivateOrganization(orgID, performedBy)
			if err != nil {
				result.Error = err.Error()
			} else {
				result.Success = true
			}
		case "delete":
			err := s.orgService.DeleteOrganization(orgID, performedBy)
			if err != nil {
				result.Error = err.Error()
			} else {
				result.Success = true
			}
		default:
			result.Error = "unknown action: " + action
		}

		results = append(results, result)
	}

	return results, nil
}

// deactivateOrganization deactivates an organization (admin function)
func (s *AdminService) deactivateOrganization(orgID, performedBy int) error {
	// Check if performer has admin privileges
	if !s.userService.CanManageSystem(performedBy) {
		return fmt.Errorf("insufficient permissions to deactivate organization")
	}

	query := `UPDATE organizations SET is_active = false, updated_at = $1 WHERE id = $2`
	_, err := s.db.Exec(query, time.Now(), orgID)
	if err != nil {
		return fmt.Errorf("failed to deactivate organization: %w", err)
	}

	return nil
}

// GetSystemConfiguration returns current system configuration
func (s *AdminService) GetSystemConfiguration() (map[string]interface{}, error) {
	config := make(map[string]interface{})

	// Database configuration
	config["database"] = map[string]interface{}{
		"driver": database.GetDriverName(),
		"status": "connected",
	}

	// System limits and settings
	config["limits"] = map[string]interface{}{
		"max_users_per_organization": 1000, // Configurable limit
		"max_repositories_per_user":  100,  // Configurable limit
		"max_file_size_mb":           100,  // Configurable limit
	}

	// Feature flags
	config["features"] = map[string]interface{}{
		"user_registration_enabled":    true,
		"organization_creation_enabled": true,
		"public_repositories_enabled":   true,
	}

	return config, nil
}

// GetDashboardSummary returns a summary of key metrics for the admin dashboard
func (s *AdminService) GetDashboardSummary() (map[string]interface{}, error) {
	summary := make(map[string]interface{})

	// Quick stats
	var totalUsers, activeUsers, totalOrgs, totalRepos int

	err := s.db.QueryRow("SELECT COUNT(*) FROM users WHERE is_active = true").Scan(&totalUsers)
	if err != nil {
		return nil, fmt.Errorf("failed to get total users: %w", err)
	}

	sevenDaysAgo := time.Now().AddDate(0, 0, -7)
	err = s.db.QueryRow("SELECT COUNT(*) FROM users WHERE last_login_at >= $1", sevenDaysAgo).Scan(&activeUsers)
	if err != nil {
		return nil, fmt.Errorf("failed to get active users: %w", err)
	}

	err = s.db.QueryRow("SELECT COUNT(*) FROM organizations WHERE is_active = true").Scan(&totalOrgs)
	if err != nil {
		return nil, fmt.Errorf("failed to get total organizations: %w", err)
	}

	err = s.db.QueryRow("SELECT COUNT(*) FROM repositories").Scan(&totalRepos)
	if err != nil {
		return nil, fmt.Errorf("failed to get total repositories: %w", err)
	}

	summary["quick_stats"] = map[string]interface{}{
		"total_users":        totalUsers,
		"active_users_7d":    activeUsers,
		"total_organizations": totalOrgs,
		"total_repositories": totalRepos,
	}

	// Recent activity
	var recentRegistrations, recentLogins int
	twentyFourHoursAgo := time.Now().Add(-24 * time.Hour)

	err = s.db.QueryRow("SELECT COUNT(*) FROM users WHERE created_at >= $1", twentyFourHoursAgo).Scan(&recentRegistrations)
	if err != nil {
		return nil, fmt.Errorf("failed to get recent registrations: %w", err)
	}

	err = s.db.QueryRow("SELECT COUNT(*) FROM users WHERE last_login_at >= $1", twentyFourHoursAgo).Scan(&recentLogins)
	if err != nil {
		return nil, fmt.Errorf("failed to get recent logins: %w", err)
	}

	summary["recent_activity"] = map[string]interface{}{
		"registrations_24h": recentRegistrations,
		"logins_24h":        recentLogins,
	}

	// System health
	dbHealthy := true
	if err := s.db.Ping(); err != nil {
		dbHealthy = false
	}

	summary["system_health"] = map[string]interface{}{
		"database_healthy": dbHealthy,
		"uptime_hours":     0, // Would need application start time tracking
	}

	return summary, nil
}