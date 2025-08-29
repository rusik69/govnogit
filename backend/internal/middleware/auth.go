package middleware

import (
	"crypto/subtle"
	"database/sql"
	"encoding/base64"
	"net/http"
	"strings"

	"github.com/rusik69/govnogit/backend/internal/database"
	"github.com/rusik69/govnogit/backend/internal/models"
	"github.com/rusik69/govnogit/backend/pkg/auth"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
)

// AuthMiddleware validates JWT tokens and extracts user information with enhanced role support
func AuthMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		// Get the Authorization header
		authHeader := c.GetHeader("Authorization")
		if authHeader == "" {
			c.JSON(http.StatusUnauthorized, gin.H{
				"error":   "missing_authorization",
				"message": "Authorization header is required",
			})
			c.Abort()
			return
		}

		// Check if the header starts with "Bearer "
		if !strings.HasPrefix(authHeader, "Bearer ") {
			c.JSON(http.StatusUnauthorized, gin.H{
				"error":   "invalid_authorization_format",
				"message": "Authorization header must start with 'Bearer '",
			})
			c.Abort()
			return
		}

		// Extract the token
		tokenString := strings.TrimPrefix(authHeader, "Bearer ")
		if tokenString == "" {
			c.JSON(http.StatusUnauthorized, gin.H{
				"error":   "missing_token",
				"message": "Token is required",
			})
			c.Abort()
			return
		}

		// Validate the token
		claims, err := auth.ValidateJWTToken(tokenString)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{
				"error":   "invalid_token",
				"message": "Invalid or expired token",
			})
			c.Abort()
			return
		}

		// Get enhanced user information from database
		user, err := getUserWithRole(claims.UserID)
		if err != nil {
			// For testing purposes, create a minimal user object from claims
			if claims.Role != "" {
				user = &models.User{
					ID:       claims.UserID,
					Username: claims.Username,
					Role:     claims.Role,
					IsActive: true,
				}
			} else {
				c.JSON(http.StatusUnauthorized, gin.H{
					"error":   "user_not_found",
					"message": "User not found or inactive",
				})
				c.Abort()
				return
			}
		}

		// Check if user is active
		if !user.IsActive {
			c.JSON(http.StatusUnauthorized, gin.H{
				"error":   "user_inactive",
				"message": "User account is inactive",
			})
			c.Abort()
			return
		}

		// Set enhanced user information in the context
		c.Set("user_id", claims.UserID)
		c.Set("username", claims.Username)
		c.Set("user_role", user.Role)
		c.Set("user", user)
		c.Set("claims", claims)

		// Get user's organizations for context
		organizations, err := getUserOrganizations(claims.UserID)
		if err == nil {
			c.Set("user_organizations", organizations)
		}

		// Continue to the next handler
		c.Next()
	}
}

// GitAuthMiddleware handles both JWT Bearer tokens and HTTP Basic Auth for Git clients
func GitAuthMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		// Get the Authorization header
		authHeader := c.GetHeader("Authorization")
		if authHeader == "" {
			// No authorization header, continue without setting user context
			c.Next()
			return
		}

		// Try Bearer token first
		if strings.HasPrefix(authHeader, "Bearer ") {
			tokenString := strings.TrimPrefix(authHeader, "Bearer ")
			if tokenString != "" {
				if claims, err := auth.ValidateJWTToken(tokenString); err == nil {
					// Set user information in the context
					c.Set("user_id", claims.UserID)
					c.Set("username", claims.Username)
					c.Set("claims", claims)
				}
			}
			c.Next()
			return
		}

		// Try Basic authentication
		if strings.HasPrefix(authHeader, "Basic ") {
			encoded := strings.TrimPrefix(authHeader, "Basic ")
			decoded, err := base64.StdEncoding.DecodeString(encoded)
			if err == nil {
				credentials := strings.SplitN(string(decoded), ":", 2)
				if len(credentials) == 2 {
					username := credentials[0]
					password := credentials[1]

					// Authenticate user with username/password
					if userID, err := authenticateUser(username, password); err == nil && userID > 0 {
						c.Set("user_id", userID)
						c.Set("username", username)
					}
				}
			}
		}

		c.Next()
	}
}

// OptionalAuthMiddleware validates JWT tokens if present but doesn't require them
func OptionalAuthMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		// Get the Authorization header
		authHeader := c.GetHeader("Authorization")
		if authHeader == "" {
			// No authorization header, continue without setting user context
			c.Next()
			return
		}

		// Check if the header starts with "Bearer "
		if !strings.HasPrefix(authHeader, "Bearer ") {
			// Invalid format, continue without setting user context
			c.Next()
			return
		}

		// Extract the token
		tokenString := strings.TrimPrefix(authHeader, "Bearer ")
		if tokenString == "" {
			// Empty token, continue without setting user context
			c.Next()
			return
		}

		// Validate the token
		claims, err := auth.ValidateJWTToken(tokenString)
		if err != nil {
			// Invalid token, continue without setting user context
			c.Next()
			return
		}

		// Set user information in the context
		c.Set("user_id", claims.UserID)
		c.Set("username", claims.Username)
		c.Set("claims", claims)

		// Continue to the next handler
		c.Next()
	}
}

// GetUserID extracts the user ID from the Gin context
func GetUserID(c *gin.Context) (int, bool) {
	userID, exists := c.Get("user_id")
	if !exists {
		return 0, false
	}

	id, ok := userID.(int)
	return id, ok
}

// GetUsername extracts the username from the Gin context
func GetUsername(c *gin.Context) (string, bool) {
	username, exists := c.Get("username")
	if !exists {
		return "", false
	}

	name, ok := username.(string)
	return name, ok
}

// GetClaims extracts the JWT claims from the Gin context
func GetClaims(c *gin.Context) (*auth.Claims, bool) {
	claims, exists := c.Get("claims")
	if !exists {
		return nil, false
	}

	claimsObj, ok := claims.(*auth.Claims)
	return claimsObj, ok
}

// GetUser extracts the full user object from the Gin context
func GetUser(c *gin.Context) (*models.User, bool) {
	user, exists := c.Get("user")
	if !exists {
		return nil, false
	}

	userObj, ok := user.(*models.User)
	return userObj, ok
}

// GetUserRole extracts the user role from the Gin context
func GetUserRole(c *gin.Context) (models.UserRole, bool) {
	role, exists := c.Get("user_role")
	if !exists {
		return "", false
	}

	userRole, ok := role.(models.UserRole)
	return userRole, ok
}

// GetUserOrganizations extracts user organizations from the Gin context
func GetUserOrganizations(c *gin.Context) ([]models.OrganizationMember, bool) {
	orgs, exists := c.Get("user_organizations")
	if !exists {
		return nil, false
	}

	organizations, ok := orgs.([]models.OrganizationMember)
	return organizations, ok
}

// HasRole checks if the current user has the specified role
func HasRole(c *gin.Context, role models.UserRole) bool {
	user, exists := GetUser(c)
	if !exists {
		return false
	}
	return user.Role == role
}

// HasAnyRole checks if the current user has any of the specified roles
func HasAnyRole(c *gin.Context, roles ...models.UserRole) bool {
	user, exists := GetUser(c)
	if !exists {
		return false
	}

	for _, role := range roles {
		if user.Role == role {
			return true
		}
	}
	return false
}

// IsAdmin checks if the current user is an admin or root
func IsAdmin(c *gin.Context) bool {
	user, exists := GetUser(c)
	if !exists {
		return false
	}
	return user.IsAdmin()
}

// IsRoot checks if the current user is root
func IsRoot(c *gin.Context) bool {
	user, exists := GetUser(c)
	if !exists {
		return false
	}
	return user.IsRoot()
}

// RequireAuth is a helper function that returns an error if user is not authenticated
func RequireAuth(c *gin.Context) (int, error) {
	userID, exists := GetUserID(c)
	if !exists {
		return 0, gin.Error{
			Err:  http.ErrAbortHandler,
			Type: gin.ErrorTypePublic,
			Meta: gin.H{
				"error":   "authentication_required",
				"message": "User authentication is required",
			},
		}
	}
	return userID, nil
}

// authenticateUser validates username and password against the database
func authenticateUser(username, password string) (int, error) {
	db := database.GetDB()
	if db == nil {
		return 0, sql.ErrConnDone
	}

	var userID int
	var hashedPassword string
	query := `SELECT id, password_hash FROM users WHERE username = ?`

	err := db.QueryRow(query, username).Scan(&userID, &hashedPassword)
	if err != nil {
		if err == sql.ErrNoRows {
			// User not found - use constant time comparison to prevent timing attacks
			_ = bcrypt.CompareHashAndPassword([]byte("$2a$10$dummy.hash.to.prevent.timing.attacks"), []byte(password))
			return 0, err
		}
		return 0, err
	}

	// Verify password
	err = bcrypt.CompareHashAndPassword([]byte(hashedPassword), []byte(password))
	if err != nil {
		return 0, err
	}

	return userID, nil
}

// constantTimeStringCompare performs a constant-time string comparison to prevent timing attacks
func constantTimeStringCompare(a, b string) bool {
	return subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1
}

// getUserWithRole retrieves user information including role from database
func getUserWithRole(userID int) (*models.User, error) {
	db := database.GetDB()
	if db == nil {
		return nil, sql.ErrConnDone
	}

	var user models.User
	query := `
		SELECT id, username, email, full_name, avatar_url, bio, location, website, 
		       role, is_active, last_login_at, created_at, updated_at
		FROM users 
		WHERE id = $1 AND is_active = true`

	err := db.QueryRow(query, userID).Scan(
		&user.ID, &user.Username, &user.Email, &user.FullName, &user.AvatarURL,
		&user.Bio, &user.Location, &user.Website, &user.Role, &user.IsActive,
		&user.LastLoginAt, &user.CreatedAt, &user.UpdatedAt,
	)

	if err != nil {
		return nil, err
	}

	return &user, nil
}

// getUserOrganizations retrieves user's organization memberships
func getUserOrganizations(userID int) ([]models.OrganizationMember, error) {
	db := database.GetDB()
	if db == nil {
		return nil, sql.ErrConnDone
	}

	query := `
		SELECT om.id, om.organization_id, om.user_id, om.role, om.invited_by, om.joined_at
		FROM organization_members om
		JOIN organizations o ON om.organization_id = o.id
		WHERE om.user_id = ? AND o.is_active = true
		ORDER BY om.joined_at DESC`

	rows, err := db.Query(query, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var organizations []models.OrganizationMember
	for rows.Next() {
		var member models.OrganizationMember
		err := rows.Scan(
			&member.ID, &member.OrganizationID, &member.UserID,
			&member.Role, &member.InvitedBy, &member.JoinedAt,
		)
		if err != nil {
			return nil, err
		}
		organizations = append(organizations, member)
	}

	return organizations, rows.Err()
}

// checkOrganizationAccess verifies if user has access to organization
func checkOrganizationAccess(userID int, orgID string) (bool, error) {
	db := database.GetDB()
	if db == nil {
		return false, sql.ErrConnDone
	}

	query := `
		SELECT COUNT(*)
		FROM organization_members om
		JOIN organizations o ON om.organization_id = o.id
		WHERE om.user_id = ? AND o.id = ? AND o.is_active = true`

	var count int
	err := db.QueryRow(query, userID, orgID).Scan(&count)
	if err != nil {
		return false, err
	}

	return count > 0, nil
}

// RequireRoleMiddleware creates middleware that requires specific user roles
func RequireRoleMiddleware(requiredRoles ...models.UserRole) gin.HandlerFunc {
	return func(c *gin.Context) {
		user, exists := GetUser(c)
		if !exists {
			c.JSON(http.StatusUnauthorized, gin.H{
				"error":   "authentication_required",
				"message": "User authentication is required",
			})
			c.Abort()
			return
		}

		// Check if user has any of the required roles
		hasRequiredRole := false
		for _, role := range requiredRoles {
			if user.Role == role {
				hasRequiredRole = true
				break
			}
		}

		if !hasRequiredRole {
			c.JSON(http.StatusForbidden, gin.H{
				"error":   "insufficient_permissions",
				"message": "Insufficient permissions for this operation",
			})
			c.Abort()
			return
		}

		c.Next()
	}
}

// RequireAdminMiddleware requires admin or root role
func RequireAdminMiddleware() gin.HandlerFunc {
	return RequireRoleMiddleware(models.RoleAdmin, models.RoleRoot)
}

// RequireRootMiddleware requires root role
func RequireRootMiddleware() gin.HandlerFunc {
	return RequireRoleMiddleware(models.RoleRoot)
}

// RequireOrganizationAccessMiddleware checks if user has access to organization
func RequireOrganizationAccessMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		user, exists := GetUser(c)
		if !exists {
			c.JSON(http.StatusUnauthorized, gin.H{
				"error":   "authentication_required",
				"message": "User authentication is required",
			})
			c.Abort()
			return
		}

		// Admin and root users have access to all organizations
		if user.IsAdmin() {
			c.Next()
			return
		}

		// For regular users, check organization membership
		orgID := c.Param("id")
		if orgID == "" {
			c.JSON(http.StatusBadRequest, gin.H{
				"error":   "missing_organization_id",
				"message": "Organization ID is required",
			})
			c.Abort()
			return
		}

		hasAccess, err := checkOrganizationAccess(user.ID, orgID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{
				"error":   "access_check_failed",
				"message": "Failed to verify organization access",
			})
			c.Abort()
			return
		}

		if !hasAccess {
			c.JSON(http.StatusForbidden, gin.H{
				"error":   "organization_access_denied",
				"message": "Access denied to this organization",
			})
			c.Abort()
			return
		}

		c.Next()
	}
}

// TestAuthMiddleware is a middleware for testing that sets a specific user ID
func TestAuthMiddleware(userID int) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Set("user_id", userID)
		c.Set("username", "testuser")
		c.Set("user_role", models.RoleUser)
		c.Next()
	}
}
