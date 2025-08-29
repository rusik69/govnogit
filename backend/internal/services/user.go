package services

import (
	"crypto/rand"
	"database/sql"
	"fmt"
	"log"
	"math/big"
	"os"
	"strings"
	"time"

	"github.com/rusik69/govnogit/backend/internal/database"
	"github.com/rusik69/govnogit/backend/internal/models"
	"golang.org/x/crypto/bcrypt"
)

// UserService handles user management operations
type UserService struct {
	db *sql.DB
}

// NewUserService creates a new user service
func NewUserService() *UserService {
	return &UserService{
		db: database.GetDB(),
	}
}

// NewUserServiceWithDB creates a new user service with a specific database connection
func NewUserServiceWithDB(db *sql.DB) *UserService {
	return &UserService{
		db: db,
	}
}

// UserWithStats represents a user with additional statistics
type UserWithStats struct {
	*models.User
	RepositoryCount    int `json:"repository_count"`
	OrganizationCount  int `json:"organization_count"`
	LastActivityAt     *time.Time `json:"last_activity_at"`
}

// UserSearchResult represents search results with pagination
type UserSearchResult struct {
	Users      []*UserWithStats `json:"users"`
	Total      int              `json:"total"`
	Page       int              `json:"page"`
	PageSize   int              `json:"page_size"`
	TotalPages int              `json:"total_pages"`
}

// CreateRootUser creates the initial root user if it doesn't exist
func (s *UserService) CreateRootUser() (string, error) {
	// Check if root user already exists
	var count int
	err := s.db.QueryRow("SELECT COUNT(*) FROM users WHERE role = 'root'").Scan(&count)
	if err != nil {
		return "", fmt.Errorf("failed to check for root user: %w", err)
	}

	if count > 0 {
		return "", nil // Root user already exists
	}

	// Get password from environment or generate a secure random password
	password := GetRootPassword()
	if password == "" {
		var err error
		password, err = generateSecurePassword(16)
		if err != nil {
			return "", fmt.Errorf("failed to generate secure password: %w", err)
		}
	}

	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return "", fmt.Errorf("failed to hash password: %w", err)
	}

	// Create root user with enhanced fields
	query := `
		INSERT INTO users (username, email, password_hash, full_name, role, is_active, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
	`
	now := time.Now()
	_, err = s.db.Exec(query, "root", "root@localhost", string(hashedPassword), "System Administrator", "root", true, now, now)
	if err != nil {
		return "", fmt.Errorf("failed to create root user: %w", err)
	}

	log.Printf("Root user created successfully with username: root")
	return password, nil
}

// CreateUser creates a new user with enhanced profile fields
func (s *UserService) CreateUser(user *models.User, password string, createdBy int) (*models.User, error) {
	// Verify the creator has permission
	if !s.CanManageUsers(createdBy) {
		return nil, fmt.Errorf("insufficient permissions to create user")
	}

	// Validate user data
	if err := s.validateUserData(user); err != nil {
		return nil, fmt.Errorf("validation failed: %w", err)
	}

	// Hash password
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return nil, fmt.Errorf("failed to hash password: %w", err)
	}

	// Create user with all enhanced fields
	query := `
		INSERT INTO users (username, email, password_hash, full_name, avatar_url, bio, location, website, role, is_active, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
		RETURNING id
	`
	now := time.Now()
	var userID int
	err = s.db.QueryRow(query, 
		user.Username, user.Email, string(hashedPassword), user.FullName, 
		user.AvatarURL, user.Bio, user.Location, user.Website, 
		user.Role, user.IsActive, now, now).Scan(&userID)
	if err != nil {
		return nil, fmt.Errorf("failed to create user: %w", err)
	}

	user.ID = userID
	user.CreatedAt = now
	user.UpdatedAt = now
	user.Password = "" // Clear password from response

	return user, nil
}

// GetUser retrieves a user by ID with all profile fields
func (s *UserService) GetUser(userID int) (*models.User, error) {
	query := `
		SELECT id, username, email, full_name, avatar_url, bio, location, website, 
		       role, is_active, last_login_at, created_at, updated_at
		FROM users WHERE id = $1
	`
	var user models.User
	err := s.db.QueryRow(query, userID).Scan(
		&user.ID, &user.Username, &user.Email, &user.FullName, &user.AvatarURL,
		&user.Bio, &user.Location, &user.Website, &user.Role, &user.IsActive,
		&user.LastLoginAt, &user.CreatedAt, &user.UpdatedAt,
	)
	if err != nil {
		if err == sql.ErrNoRows {
			return nil, fmt.Errorf("user not found")
		}
		return nil, fmt.Errorf("failed to get user: %w", err)
	}

	return &user, nil
}

// GetUserByUsername retrieves a user by username
func (s *UserService) GetUserByUsername(username string) (*models.User, error) {
	query := `
		SELECT id, username, email, full_name, avatar_url, bio, location, website, 
		       role, is_active, last_login_at, created_at, updated_at
		FROM users WHERE username = $1
	`
	var user models.User
	err := s.db.QueryRow(query, username).Scan(
		&user.ID, &user.Username, &user.Email, &user.FullName, &user.AvatarURL,
		&user.Bio, &user.Location, &user.Website, &user.Role, &user.IsActive,
		&user.LastLoginAt, &user.CreatedAt, &user.UpdatedAt,
	)
	if err != nil {
		if err == sql.ErrNoRows {
			return nil, fmt.Errorf("user not found")
		}
		return nil, fmt.Errorf("failed to get user: %w", err)
	}

	return &user, nil
}

// GetUserByEmail retrieves a user by email
func (s *UserService) GetUserByEmail(email string) (*models.User, error) {
	query := `
		SELECT id, username, email, password_hash, full_name, avatar_url, bio, location, website, 
		       role, is_active, last_login_at, created_at, updated_at
		FROM users WHERE email = $1
	`
	var user models.User
	err := s.db.QueryRow(query, email).Scan(
		&user.ID, &user.Username, &user.Email, &user.Password, &user.FullName, &user.AvatarURL,
		&user.Bio, &user.Location, &user.Website, &user.Role, &user.IsActive,
		&user.LastLoginAt, &user.CreatedAt, &user.UpdatedAt,
	)
	if err != nil {
		if err == sql.ErrNoRows {
			return nil, fmt.Errorf("user not found")
		}
		return nil, fmt.Errorf("failed to get user: %w", err)
	}

	return &user, nil
}

// ListUsers lists all users with statistics and pagination
func (s *UserService) ListUsers(limit, offset int) ([]*UserWithStats, error) {
	query := `
		SELECT u.id, u.username, u.email, u.full_name, u.avatar_url, u.bio, u.location, u.website,
		       u.role, u.is_active, u.last_login_at, u.created_at, u.updated_at,
		       COALESCE(repo_count.count, 0) as repository_count,
		       COALESCE(org_count.count, 0) as organization_count
		FROM users u
		LEFT JOIN (
			SELECT owner_id, COUNT(*) as count 
			FROM repositories 
			WHERE owner_type = 'user' 
			GROUP BY owner_id
		) repo_count ON u.id = repo_count.owner_id
		LEFT JOIN (
			SELECT user_id, COUNT(*) as count 
			FROM organization_members 
			GROUP BY user_id
		) org_count ON u.id = org_count.user_id
		ORDER BY u.created_at DESC
		LIMIT $1 OFFSET $2
	`
	rows, err := s.db.Query(query, limit, offset)
	if err != nil {
		return nil, fmt.Errorf("failed to list users: %w", err)
	}
	defer func() {
		if err := rows.Close(); err != nil {
			log.Printf("Error closing rows: %v", err)
		}
	}()

	var users []*UserWithStats
	for rows.Next() {
		var user models.User
		var stats UserWithStats
		err := rows.Scan(
			&user.ID, &user.Username, &user.Email, &user.FullName, &user.AvatarURL,
			&user.Bio, &user.Location, &user.Website, &user.Role, &user.IsActive,
			&user.LastLoginAt, &user.CreatedAt, &user.UpdatedAt,
			&stats.RepositoryCount, &stats.OrganizationCount,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to scan user: %w", err)
		}
		stats.User = &user
		users = append(users, &stats)
	}

	return users, nil
}

// UpdateUser updates user profile information
func (s *UserService) UpdateUser(user *models.User, updatedBy int) error {
	// Verify permission to update user
	if !s.CanManageUser(updatedBy, user.ID) {
		return fmt.Errorf("insufficient permissions to update user")
	}

	// Validate user data
	if err := s.validateUserData(user); err != nil {
		return fmt.Errorf("validation failed: %w", err)
	}

	query := `
		UPDATE users 
		SET username = $1, email = $2, full_name = $3, avatar_url = $4, bio = $5, 
		    location = $6, website = $7, role = $8, is_active = $9, updated_at = $10
		WHERE id = $11
	`
	now := time.Now()
	_, err := s.db.Exec(query, 
		user.Username, user.Email, user.FullName, user.AvatarURL, user.Bio,
		user.Location, user.Website, user.Role, user.IsActive, now, user.ID)
	if err != nil {
		return fmt.Errorf("failed to update user: %w", err)
	}

	user.UpdatedAt = now
	return nil
}

// UpdateUserProfile updates only profile fields (for self-updates)
func (s *UserService) UpdateUserProfile(userID int, fullName, avatarURL, bio, location, website string) error {
	query := `
		UPDATE users 
		SET full_name = $1, avatar_url = $2, bio = $3, location = $4, website = $5, updated_at = $6
		WHERE id = $7
	`
	_, err := s.db.Exec(query, fullName, avatarURL, bio, location, website, time.Now(), userID)
	if err != nil {
		return fmt.Errorf("failed to update user profile: %w", err)
	}

	return nil
}

// UpdatePassword updates a user's password
func (s *UserService) UpdatePassword(userID int, newPassword string, updatedBy int) error {
	// Verify permission to update password
	if !s.CanManageUser(updatedBy, userID) {
		return fmt.Errorf("insufficient permissions to update password")
	}

	// Hash new password
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(newPassword), bcrypt.DefaultCost)
	if err != nil {
		return fmt.Errorf("failed to hash password: %w", err)
	}

	query := `UPDATE users SET password_hash = $1, updated_at = $2 WHERE id = $3`
	_, err = s.db.Exec(query, string(hashedPassword), time.Now(), userID)
	if err != nil {
		return fmt.Errorf("failed to update password: %w", err)
	}

	return nil
}

// UpdateUserStatus updates a user's active status
func (s *UserService) UpdateUserStatus(userID int, isActive bool, updatedBy int) error {
	// Verify the updater has permission
	if !s.CanManageUser(updatedBy, userID) {
		return fmt.Errorf("insufficient permissions to update user")
	}

	query := `UPDATE users SET is_active = $1, updated_at = $2 WHERE id = $3`
	_, err := s.db.Exec(query, isActive, time.Now(), userID)
	if err != nil {
		return fmt.Errorf("failed to update user status: %w", err)
	}

	return nil
}

// UpdateLastLogin updates the user's last login timestamp
func (s *UserService) UpdateLastLogin(userID int) error {
	query := `UPDATE users SET last_login_at = $1 WHERE id = $2`
	_, err := s.db.Exec(query, time.Now(), userID)
	if err != nil {
		return fmt.Errorf("failed to update last login: %w", err)
	}

	return nil
}

// DeleteUser soft deletes a user (deactivates)
func (s *UserService) DeleteUser(userID int, deletedBy int) error {
	// Verify permission to delete user
	if !s.CanManageUser(deletedBy, userID) {
		return fmt.Errorf("insufficient permissions to delete user")
	}

	// Prevent deletion of root users
	user, err := s.GetUser(userID)
	if err != nil {
		return fmt.Errorf("failed to get user: %w", err)
	}

	if user.Role == models.RoleRoot {
		return fmt.Errorf("cannot delete root user")
	}

	// Soft delete by deactivating
	return s.UpdateUserStatus(userID, false, deletedBy)
}

// UserSearchFilters represents advanced search filters for users
type UserSearchFilters struct {
	Query              string          `json:"query"`
	Role               models.UserRole `json:"role"`
	IsActive           *bool           `json:"is_active"`
	Location           string          `json:"location"`
	HasRepositories    *bool           `json:"has_repositories"`
	HasOrganizations   *bool           `json:"has_organizations"`
	CreatedAfter       *time.Time      `json:"created_after"`
	CreatedBefore      *time.Time      `json:"created_before"`
	LastLoginAfter     *time.Time      `json:"last_login_after"`
	LastLoginBefore    *time.Time      `json:"last_login_before"`
	SortBy             string          `json:"sort_by"`
	SortOrder          string          `json:"sort_order"`
}

// SearchUsers searches for users with advanced filtering and pagination
func (s *UserService) SearchUsers(query string, role models.UserRole, isActive *bool, limit, offset int) (*UserSearchResult, error) {
	filters := UserSearchFilters{
		Query:     query,
		Role:      role,
		IsActive:  isActive,
		SortBy:    "created_at",
		SortOrder: "DESC",
	}
	return s.SearchUsersAdvanced(filters, limit, offset)
}

// SearchUsersAdvanced searches for users with advanced filtering and pagination
func (s *UserService) SearchUsersAdvanced(filters UserSearchFilters, limit, offset int) (*UserSearchResult, error) {
	// Build WHERE clause based on filters
	whereConditions := []string{}
	args := []interface{}{}
	argIndex := 1

	if filters.Query != "" {
		// Use LIKE for SQLite compatibility, ILIKE for PostgreSQL
		likeOperator := "LIKE"
		if database.GetDriverName() == "postgres" {
			likeOperator = "ILIKE"
		}
		whereConditions = append(whereConditions, fmt.Sprintf("(u.username %s $%d OR u.email %s $%d OR u.full_name %s $%d OR u.bio %s $%d)", likeOperator, argIndex, likeOperator, argIndex, likeOperator, argIndex, likeOperator, argIndex))
		args = append(args, "%"+filters.Query+"%")
		argIndex++
	}

	if filters.Role != "" {
		whereConditions = append(whereConditions, fmt.Sprintf("u.role = $%d", argIndex))
		args = append(args, filters.Role)
		argIndex++
	}

	if filters.IsActive != nil {
		whereConditions = append(whereConditions, fmt.Sprintf("u.is_active = $%d", argIndex))
		args = append(args, *filters.IsActive)
		argIndex++
	}

	if filters.Location != "" {
		likeOperator := "LIKE"
		if database.GetDriverName() == "postgres" {
			likeOperator = "ILIKE"
		}
		whereConditions = append(whereConditions, fmt.Sprintf("u.location %s $%d", likeOperator, argIndex))
		args = append(args, "%"+filters.Location+"%")
		argIndex++
	}

	if filters.CreatedAfter != nil {
		whereConditions = append(whereConditions, fmt.Sprintf("u.created_at >= $%d", argIndex))
		args = append(args, *filters.CreatedAfter)
		argIndex++
	}

	if filters.CreatedBefore != nil {
		whereConditions = append(whereConditions, fmt.Sprintf("u.created_at <= $%d", argIndex))
		args = append(args, *filters.CreatedBefore)
		argIndex++
	}

	if filters.LastLoginAfter != nil {
		whereConditions = append(whereConditions, fmt.Sprintf("u.last_login_at >= $%d", argIndex))
		args = append(args, *filters.LastLoginAfter)
		argIndex++
	}

	if filters.LastLoginBefore != nil {
		whereConditions = append(whereConditions, fmt.Sprintf("u.last_login_at <= $%d", argIndex))
		args = append(args, *filters.LastLoginBefore)
		argIndex++
	}

	// Handle repository and organization filters with subqueries
	if filters.HasRepositories != nil {
		if *filters.HasRepositories {
			whereConditions = append(whereConditions, "EXISTS (SELECT 1 FROM repositories WHERE owner_type = 'user' AND owner_id = u.id)")
		} else {
			whereConditions = append(whereConditions, "NOT EXISTS (SELECT 1 FROM repositories WHERE owner_type = 'user' AND owner_id = u.id)")
		}
	}

	if filters.HasOrganizations != nil {
		if *filters.HasOrganizations {
			whereConditions = append(whereConditions, "EXISTS (SELECT 1 FROM organization_members WHERE user_id = u.id)")
		} else {
			whereConditions = append(whereConditions, "NOT EXISTS (SELECT 1 FROM organization_members WHERE user_id = u.id)")
		}
	}

	whereClause := ""
	if len(whereConditions) > 0 {
		whereClause = "WHERE " + strings.Join(whereConditions, " AND ")
	}

	// Build ORDER BY clause
	orderBy := "ORDER BY u.created_at DESC"
	if filters.SortBy != "" {
		validSortFields := map[string]string{
			"username":           "u.username",
			"email":              "u.email",
			"full_name":          "u.full_name",
			"role":               "u.role",
			"created_at":         "u.created_at",
			"last_login_at":      "u.last_login_at",
			"repository_count":   "repository_count",
			"organization_count": "organization_count",
		}
		
		if sortField, valid := validSortFields[filters.SortBy]; valid {
			sortOrder := "ASC"
			if filters.SortOrder == "DESC" || filters.SortOrder == "desc" {
				sortOrder = "DESC"
			}
			orderBy = fmt.Sprintf("ORDER BY %s %s", sortField, sortOrder)
		}
	}

	// Count total results
	countQuery := fmt.Sprintf(`
		SELECT COUNT(*) 
		FROM users u 
		%s
	`, whereClause)

	var total int
	err := s.db.QueryRow(countQuery, args...).Scan(&total)
	if err != nil {
		return nil, fmt.Errorf("failed to count users: %w", err)
	}

	// Get paginated results
	searchQuery := fmt.Sprintf(`
		SELECT u.id, u.username, u.email, u.full_name, u.avatar_url, u.bio, u.location, u.website,
		       u.role, u.is_active, u.last_login_at, u.created_at, u.updated_at,
		       COALESCE(repo_count.count, 0) as repository_count,
		       COALESCE(org_count.count, 0) as organization_count
		FROM users u
		LEFT JOIN (
			SELECT owner_id, COUNT(*) as count 
			FROM repositories 
			WHERE owner_type = 'user' 
			GROUP BY owner_id
		) repo_count ON u.id = repo_count.owner_id
		LEFT JOIN (
			SELECT user_id, COUNT(*) as count 
			FROM organization_members 
			GROUP BY user_id
		) org_count ON u.id = org_count.user_id
		%s
		%s
		LIMIT $%d OFFSET $%d
	`, whereClause, orderBy, argIndex, argIndex+1)

	args = append(args, limit, offset)
	rows, err := s.db.Query(searchQuery, args...)
	if err != nil {
		return nil, fmt.Errorf("failed to search users: %w", err)
	}
	defer func() {
		if err := rows.Close(); err != nil {
			log.Printf("Error closing rows: %v", err)
		}
	}()

	var users []*UserWithStats
	for rows.Next() {
		var user models.User
		var stats UserWithStats
		err := rows.Scan(
			&user.ID, &user.Username, &user.Email, &user.FullName, &user.AvatarURL,
			&user.Bio, &user.Location, &user.Website, &user.Role, &user.IsActive,
			&user.LastLoginAt, &user.CreatedAt, &user.UpdatedAt,
			&stats.RepositoryCount, &stats.OrganizationCount,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to scan user: %w", err)
		}
		stats.User = &user
		users = append(users, &stats)
	}

	pageSize := limit
	if pageSize <= 0 {
		pageSize = 20 // Default page size
	}
	page := (offset / pageSize) + 1
	totalPages := (total + pageSize - 1) / pageSize

	return &UserSearchResult{
		Users:      users,
		Total:      total,
		Page:       page,
		PageSize:   pageSize,
		TotalPages: totalPages,
	}, nil
}

// GetUserCount returns the total number of users
func (s *UserService) GetUserCount() (int, error) {
	var count int
	err := s.db.QueryRow("SELECT COUNT(*) FROM users").Scan(&count)
	if err != nil {
		return 0, fmt.Errorf("failed to get user count: %w", err)
	}
	return count, nil
}

// GetActiveUserCount returns the number of active users
func (s *UserService) GetActiveUserCount() (int, error) {
	var count int
	err := s.db.QueryRow("SELECT COUNT(*) FROM users WHERE is_active = true").Scan(&count)
	if err != nil {
		return 0, fmt.Errorf("failed to get active user count: %w", err)
	}
	return count, nil
}

// GetUsersByRole returns users with a specific role
func (s *UserService) GetUsersByRole(role models.UserRole) ([]*models.User, error) {
	query := `
		SELECT id, username, email, full_name, avatar_url, bio, location, website,
		       role, is_active, last_login_at, created_at, updated_at
		FROM users 
		WHERE role = $1 AND is_active = true
		ORDER BY created_at DESC
	`
	rows, err := s.db.Query(query, role)
	if err != nil {
		return nil, fmt.Errorf("failed to get users by role: %w", err)
	}
	defer func() {
		if err := rows.Close(); err != nil {
			log.Printf("Error closing rows: %v", err)
		}
	}()

	var users []*models.User
	for rows.Next() {
		var user models.User
		err := rows.Scan(
			&user.ID, &user.Username, &user.Email, &user.FullName, &user.AvatarURL,
			&user.Bio, &user.Location, &user.Website, &user.Role, &user.IsActive,
			&user.LastLoginAt, &user.CreatedAt, &user.UpdatedAt,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to scan user: %w", err)
		}
		users = append(users, &user)
	}

	return users, nil
}

// GetUserStatistics returns comprehensive user statistics
func (s *UserService) GetUserStatistics() (map[string]interface{}, error) {
	stats := make(map[string]interface{})

	// Total users
	totalUsers, err := s.GetUserCount()
	if err != nil {
		return nil, err
	}
	stats["total_users"] = totalUsers

	// Active users
	activeUsers, err := s.GetActiveUserCount()
	if err != nil {
		return nil, err
	}
	stats["active_users"] = activeUsers

	// Users by role
	var rootCount, adminCount, userCount int
	err = s.db.QueryRow("SELECT COUNT(*) FROM users WHERE role = 'root' AND is_active = true").Scan(&rootCount)
	if err != nil {
		return nil, fmt.Errorf("failed to get root user count: %w", err)
	}
	
	err = s.db.QueryRow("SELECT COUNT(*) FROM users WHERE role = 'admin' AND is_active = true").Scan(&adminCount)
	if err != nil {
		return nil, fmt.Errorf("failed to get admin user count: %w", err)
	}
	
	err = s.db.QueryRow("SELECT COUNT(*) FROM users WHERE role = 'user' AND is_active = true").Scan(&userCount)
	if err != nil {
		return nil, fmt.Errorf("failed to get regular user count: %w", err)
	}

	stats["users_by_role"] = map[string]int{
		"root":  rootCount,
		"admin": adminCount,
		"user":  userCount,
	}

	// Recent registrations (last 30 days)
	var recentRegistrations int
	thirtyDaysAgo := time.Now().AddDate(0, 0, -30)
	
	if database.GetDriverName() == "postgres" {
		err = s.db.QueryRow("SELECT COUNT(*) FROM users WHERE created_at >= $1", thirtyDaysAgo).Scan(&recentRegistrations)
	} else {
		err = s.db.QueryRow("SELECT COUNT(*) FROM users WHERE created_at >= ?", thirtyDaysAgo).Scan(&recentRegistrations)
	}
	if err != nil {
		return nil, fmt.Errorf("failed to get recent registrations: %w", err)
	}
	stats["recent_registrations"] = recentRegistrations

	// Recent logins (last 30 days)
	var recentLogins int
	if database.GetDriverName() == "postgres" {
		err = s.db.QueryRow("SELECT COUNT(*) FROM users WHERE last_login_at >= $1", thirtyDaysAgo).Scan(&recentLogins)
	} else {
		err = s.db.QueryRow("SELECT COUNT(*) FROM users WHERE last_login_at >= ?", thirtyDaysAgo).Scan(&recentLogins)
	}
	if err != nil {
		return nil, fmt.Errorf("failed to get recent logins: %w", err)
	}
	stats["recent_logins"] = recentLogins

	return stats, nil
}

// Permission checking methods

// CanManageUsers checks if a user can manage other users
func (s *UserService) CanManageUsers(userID int) bool {
	var role string
	err := s.db.QueryRow("SELECT role FROM users WHERE id = $1 AND is_active = true", userID).Scan(&role)
	if err != nil {
		return false
	}

	return role == "root" || role == "admin"
}

// CanManageUser checks if a user can manage another specific user
func (s *UserService) CanManageUser(managerID, targetID int) bool {
	if managerID == targetID {
		return true // Users can manage themselves
	}

	var managerRole, targetRole string
	err := s.db.QueryRow("SELECT role FROM users WHERE id = $1 AND is_active = true", managerID).Scan(&managerRole)
	if err != nil {
		return false
	}

	err = s.db.QueryRow("SELECT role FROM users WHERE id = $1", targetID).Scan(&targetRole)
	if err != nil {
		return false
	}

	// Root can manage anyone, admin can manage users but not other admins/root
	switch managerRole {
	case "root":
		return true
	case "admin":
		return targetRole == "user"
	default:
		return false
	}
}

// CanManageSystem checks if a user can manage system settings
func (s *UserService) CanManageSystem(userID int) bool {
	var role string
	err := s.db.QueryRow("SELECT role FROM users WHERE id = $1 AND is_active = true", userID).Scan(&role)
	if err != nil {
		return false
	}

	return role == "root"
}

// Validation and utility functions

// validateUserData validates user input data
func (s *UserService) validateUserData(user *models.User) error {
	if user.Username == "" {
		return fmt.Errorf("username is required")
	}
	if len(user.Username) < 3 || len(user.Username) > 50 {
		return fmt.Errorf("username must be between 3 and 50 characters")
	}
	if user.Email == "" {
		return fmt.Errorf("email is required")
	}
	if len(user.Email) > 255 {
		return fmt.Errorf("email must be less than 255 characters")
	}
	if user.FullName != "" && len(user.FullName) > 255 {
		return fmt.Errorf("full name must be less than 255 characters")
	}
	if user.Bio != "" && len(user.Bio) > 1000 {
		return fmt.Errorf("bio must be less than 1000 characters")
	}
	if user.Location != "" && len(user.Location) > 255 {
		return fmt.Errorf("location must be less than 255 characters")
	}
	if user.Website != "" && len(user.Website) > 500 {
		return fmt.Errorf("website must be less than 500 characters")
	}
	if user.AvatarURL != "" && len(user.AvatarURL) > 500 {
		return fmt.Errorf("avatar URL must be less than 500 characters")
	}

	// Validate role
	validRoles := []models.UserRole{models.RoleRoot, models.RoleAdmin, models.RoleUser}
	roleValid := false
	for _, validRole := range validRoles {
		if user.Role == validRole {
			roleValid = true
			break
		}
	}
	if !roleValid {
		return fmt.Errorf("invalid role: %s", user.Role)
	}

	return nil
}

// generateSecurePassword generates a cryptographically secure random password
func generateSecurePassword(length int) (string, error) {
	const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*"
	password := make([]byte, length)
	
	for i := range password {
		num, err := rand.Int(rand.Reader, big.NewInt(int64(len(charset))))
		if err != nil {
			return "", err
		}
		password[i] = charset[num.Int64()]
	}
	
	return string(password), nil
}

// GetRootPassword retrieves the root password from environment or generates one
func GetRootPassword() string {
	if password := os.Getenv("ROOT_PASSWORD"); password != "" {
		return password
	}
	// Generate a secure password if not provided
	password, err := generateSecurePassword(16)
	if err != nil {
		// Fallback to timestamp-based password
		return fmt.Sprintf("root_%d", time.Now().Unix())
	}
	return password
}

// VerifyPassword verifies a user's password
func (s *UserService) VerifyPassword(user *models.User, password string) error {
	return bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(password))
}

// IsUsernameAvailable checks if a username is available
func (s *UserService) IsUsernameAvailable(username string, excludeUserID int) (bool, error) {
	query := "SELECT COUNT(*) FROM users WHERE username = $1"
	args := []interface{}{username}
	
	if excludeUserID > 0 {
		query += " AND id != $2"
		args = append(args, excludeUserID)
	}
	
	var count int
	err := s.db.QueryRow(query, args...).Scan(&count)
	if err != nil {
		return false, fmt.Errorf("failed to check username availability: %w", err)
	}
	
	return count == 0, nil
}

// IsEmailAvailable checks if an email is available
func (s *UserService) IsEmailAvailable(email string, excludeUserID int) (bool, error) {
	query := "SELECT COUNT(*) FROM users WHERE email = $1"
	args := []interface{}{email}
	
	if excludeUserID > 0 {
		query += " AND id != $2"
		args = append(args, excludeUserID)
	}
	
	var count int
	err := s.db.QueryRow(query, args...).Scan(&count)
	if err != nil {
		return false, fmt.Errorf("failed to check email availability: %w", err)
	}
	
	return count == 0, nil
}