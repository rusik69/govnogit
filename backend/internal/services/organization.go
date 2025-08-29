package services

import (
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"fmt"
	"log"
	"strings"
	"time"

	"github.com/rusik69/govnogit/backend/internal/database"
	"github.com/rusik69/govnogit/backend/internal/models"
)

// OrganizationService handles organization management operations
type OrganizationService struct {
	db           *sql.DB
	emailService *EmailService
}

// NewOrganizationService creates a new organization service
func NewOrganizationService() *OrganizationService {
	return &OrganizationService{
		db:           database.GetDB(),
		emailService: NewEmailService(),
	}
}

// NewOrganizationServiceWithDB creates a new organization service with a specific database connection
func NewOrganizationServiceWithDB(db *sql.DB) *OrganizationService {
	return &OrganizationService{
		db:           db,
		emailService: NewEmailService(),
	}
}

// CreateOrganization creates a new organization
func (s *OrganizationService) CreateOrganization(name, displayName, description string, createdBy int) (*models.Organization, error) {
	// Verify the creator exists and is active
	var userRole string
	var isActive bool
	err := s.db.QueryRow("SELECT role, is_active FROM users WHERE id = $1", createdBy).Scan(&userRole, &isActive)
	if err != nil {
		return nil, fmt.Errorf("user not found: %w", err)
	}

	if !isActive {
		return nil, fmt.Errorf("user is not active")
	}

	// Create organization
	query := `
		INSERT INTO organizations (name, display_name, description, created_by, is_active, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		RETURNING id
	`
	now := time.Now()
	var orgID int
	err = s.db.QueryRow(query, name, displayName, description, createdBy, true, now, now).Scan(&orgID)
	if err != nil {
		return nil, fmt.Errorf("failed to create organization: %w", err)
	}

	// Add creator as owner
	memberQuery := `
		INSERT INTO organization_members (organization_id, user_id, role, joined_at)
		VALUES ($1, $2, $3, $4)
	`
	_, err = s.db.Exec(memberQuery, orgID, createdBy, models.OrgRoleOwner, now)
	if err != nil {
		return nil, fmt.Errorf("failed to add creator as owner: %w", err)
	}

	return &models.Organization{
		ID:          orgID,
		Name:        name,
		DisplayName: displayName,
		Description: description,
		CreatedBy:   createdBy,
		IsActive:    true,
		CreatedAt:   now,
		UpdatedAt:   now,
	}, nil
}

// GetOrganization retrieves an organization by ID
func (s *OrganizationService) GetOrganization(orgID int) (*models.Organization, error) {
	query := `
		SELECT id, name, display_name, description, created_by, is_active, created_at, updated_at
		FROM organizations WHERE id = $1 AND is_active = true
	`
	var org models.Organization
	err := s.db.QueryRow(query, orgID).Scan(
		&org.ID, &org.Name, &org.DisplayName, &org.Description,
		&org.CreatedBy, &org.IsActive, &org.CreatedAt, &org.UpdatedAt,
	)
	if err != nil {
		return nil, fmt.Errorf("failed to get organization: %w", err)
	}

	return &org, nil
}

// ListUserOrganizations lists organizations a user is a member of
func (s *OrganizationService) ListUserOrganizations(userID int) ([]*models.Organization, error) {
	query := `
		SELECT o.id, o.name, o.display_name, o.description, o.created_by, o.is_active, o.created_at, o.updated_at
		FROM organizations o
		INNER JOIN organization_members om ON o.id = om.organization_id
		WHERE om.user_id = $1 AND o.is_active = true
		ORDER BY o.created_at DESC
	`
	rows, err := s.db.Query(query, userID)
	if err != nil {
		return nil, fmt.Errorf("failed to list user organizations: %w", err)
	}
	defer func() {
		if err := rows.Close(); err != nil {
			log.Printf("Error closing rows: %v", err)
		}
	}()

	var organizations []*models.Organization
	for rows.Next() {
		var org models.Organization
		err := rows.Scan(
			&org.ID, &org.Name, &org.DisplayName, &org.Description,
			&org.CreatedBy, &org.IsActive, &org.CreatedAt, &org.UpdatedAt,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to scan organization: %w", err)
		}
		organizations = append(organizations, &org)
	}

	return organizations, nil
}

// AddMember adds a user to an organization
func (s *OrganizationService) AddMember(orgID, userID int, role models.OrganizationMemberRole, addedBy int) error {
	// Check if the user adding has permission
	if !s.canManageMembers(orgID, addedBy) {
		return fmt.Errorf("insufficient permissions to add member")
	}

	// Check if user exists and is active
	var isActive bool
	err := s.db.QueryRow("SELECT is_active FROM users WHERE id = $1", userID).Scan(&isActive)
	if err != nil {
		return fmt.Errorf("user not found: %w", err)
	}

	if !isActive {
		return fmt.Errorf("user is not active")
	}

	// Add member
	query := `
		INSERT INTO organization_members (organization_id, user_id, role, joined_at)
		VALUES ($1, $2, $3, $4)
		ON CONFLICT (organization_id, user_id) DO UPDATE SET role = $3
	`
	_, err = s.db.Exec(query, orgID, userID, role, time.Now())
	if err != nil {
		return fmt.Errorf("failed to add member: %w", err)
	}

	return nil
}

// RemoveMember removes a user from an organization
func (s *OrganizationService) RemoveMember(orgID, userID, removedBy int) error {
	// Check if the user removing has permission
	if !s.canManageMembers(orgID, removedBy) {
		return fmt.Errorf("insufficient permissions to remove member")
	}

	// Don't allow removing the last owner
	var ownerCount int
	err := s.db.QueryRow(
		"SELECT COUNT(*) FROM organization_members WHERE organization_id = $1 AND role = 'owner'",
		orgID,
	).Scan(&ownerCount)
	if err != nil {
		return fmt.Errorf("failed to check owner count: %w", err)
	}

	var memberRole string
	err = s.db.QueryRow(
		"SELECT role FROM organization_members WHERE organization_id = $1 AND user_id = $2",
		orgID, userID,
	).Scan(&memberRole)
	if err != nil {
		return fmt.Errorf("member not found: %w", err)
	}

	if memberRole == string(models.OrgRoleOwner) && ownerCount <= 1 {
		return fmt.Errorf("cannot remove the last owner")
	}

	// Remove member
	query := `DELETE FROM organization_members WHERE organization_id = $1 AND user_id = $2`
	_, err = s.db.Exec(query, orgID, userID)
	if err != nil {
		return fmt.Errorf("failed to remove member: %w", err)
	}

	return nil
}

// ListMembers lists all members of an organization
func (s *OrganizationService) ListMembers(orgID int) ([]*models.OrganizationMember, error) {
	query := `
		SELECT om.id, om.organization_id, om.user_id, om.role, om.joined_at
		FROM organization_members om
		WHERE om.organization_id = $1
		ORDER BY om.joined_at ASC
	`
	rows, err := s.db.Query(query, orgID)
	if err != nil {
		return nil, fmt.Errorf("failed to list members: %w", err)
	}
	defer func() {
		if err := rows.Close(); err != nil {
			log.Printf("Error closing rows: %v", err)
		}
	}()

	var members []*models.OrganizationMember
	for rows.Next() {
		var member models.OrganizationMember
		err := rows.Scan(
			&member.ID, &member.OrganizationID, &member.UserID,
			&member.Role, &member.JoinedAt,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to scan member: %w", err)
		}
		members = append(members, &member)
	}

	return members, nil
}

// canManageMembers checks if a user can manage organization members
func (s *OrganizationService) canManageMembers(orgID, userID int) bool {
	var role string
	err := s.db.QueryRow(
		"SELECT role FROM organization_members WHERE organization_id = $1 AND user_id = $2",
		orgID, userID,
	).Scan(&role)
	if err != nil {
		return false
	}

	return role == string(models.OrgRoleOwner) || role == string(models.OrgRoleAdmin)
}

// GetUserRole gets a user's role in an organization
func (s *OrganizationService) GetUserRole(orgID, userID int) (models.OrganizationMemberRole, error) {
	var role string
	err := s.db.QueryRow(
		"SELECT role FROM organization_members WHERE organization_id = $1 AND user_id = $2",
		orgID, userID,
	).Scan(&role)
	if err != nil {
		return "", fmt.Errorf("user is not a member of this organization: %w", err)
	}

	return models.OrganizationMemberRole(role), nil
}

// UpdateOrganization updates an organization's details
func (s *OrganizationService) UpdateOrganization(orgID int, name, displayName, description, avatarURL, website, location string, updatedBy int) (*models.Organization, error) {
	// Check if the user has permission to update
	if !s.canManageOrganization(orgID, updatedBy) {
		return nil, fmt.Errorf("insufficient permissions to update organization")
	}

	query := `
		UPDATE organizations 
		SET name = $1, display_name = $2, description = $3, avatar_url = $4, website = $5, location = $6, updated_at = $7
		WHERE id = $8 AND is_active = true
		RETURNING id, name, display_name, description, avatar_url, website, location, created_by, is_active, created_at, updated_at
	`
	now := time.Now()
	var org models.Organization
	err := s.db.QueryRow(query, name, displayName, description, avatarURL, website, location, now, orgID).Scan(
		&org.ID, &org.Name, &org.DisplayName, &org.Description, &org.AvatarURL,
		&org.Website, &org.Location, &org.CreatedBy, &org.IsActive, &org.CreatedAt, &org.UpdatedAt,
	)
	if err != nil {
		return nil, fmt.Errorf("failed to update organization: %w", err)
	}

	return &org, nil
}

// DeleteOrganization soft deletes an organization
func (s *OrganizationService) DeleteOrganization(orgID, deletedBy int) error {
	// Check if the user has permission to delete (only owners can delete)
	role, err := s.GetUserRole(orgID, deletedBy)
	if err != nil || role != models.OrgRoleOwner {
		return fmt.Errorf("only organization owners can delete the organization")
	}

	// Soft delete the organization
	query := `UPDATE organizations SET is_active = false, updated_at = $1 WHERE id = $2`
	_, err = s.db.Exec(query, time.Now(), orgID)
	if err != nil {
		return fmt.Errorf("failed to delete organization: %w", err)
	}

	return nil
}

// UpdateMemberRole updates a member's role in an organization
func (s *OrganizationService) UpdateMemberRole(orgID, userID int, newRole models.OrganizationMemberRole, updatedBy int) error {
	// Check if the user updating has permission
	if !s.canManageMembers(orgID, updatedBy) {
		return fmt.Errorf("insufficient permissions to update member role")
	}

	// Don't allow changing the last owner's role
	if newRole != models.OrgRoleOwner {
		var ownerCount int
		err := s.db.QueryRow(
			"SELECT COUNT(*) FROM organization_members WHERE organization_id = $1 AND role = 'owner'",
			orgID,
		).Scan(&ownerCount)
		if err != nil {
			return fmt.Errorf("failed to check owner count: %w", err)
		}

		var currentRole string
		err = s.db.QueryRow(
			"SELECT role FROM organization_members WHERE organization_id = $1 AND user_id = $2",
			orgID, userID,
		).Scan(&currentRole)
		if err != nil {
			return fmt.Errorf("member not found: %w", err)
		}

		if currentRole == string(models.OrgRoleOwner) && ownerCount <= 1 {
			return fmt.Errorf("cannot change role of the last owner")
		}
	}

	// Update member role
	query := `UPDATE organization_members SET role = $1 WHERE organization_id = $2 AND user_id = $3`
	_, err := s.db.Exec(query, newRole, orgID, userID)
	if err != nil {
		return fmt.Errorf("failed to update member role: %w", err)
	}

	return nil
}

// CreateInvitation creates an invitation to join an organization
func (s *OrganizationService) CreateInvitation(orgID int, email string, role models.OrganizationMemberRole, invitedBy int) (*models.OrganizationInvitation, error) {
	// Check if the user has permission to invite
	if !s.canManageMembers(orgID, invitedBy) {
		return nil, fmt.Errorf("insufficient permissions to invite members")
	}

	// Check if organization exists and is active
	var orgExists bool
	err := s.db.QueryRow("SELECT EXISTS(SELECT 1 FROM organizations WHERE id = $1 AND is_active = true)", orgID).Scan(&orgExists)
	if err != nil || !orgExists {
		return nil, fmt.Errorf("organization not found or inactive")
	}

	// Check if user is already a member
	var memberExists bool
	err = s.db.QueryRow(
		"SELECT EXISTS(SELECT 1 FROM organization_members om JOIN users u ON om.user_id = u.id WHERE om.organization_id = $1 AND u.email = $2)",
		orgID, email,
	).Scan(&memberExists)
	if err != nil {
		return nil, fmt.Errorf("failed to check existing membership: %w", err)
	}
	if memberExists {
		return nil, fmt.Errorf("user is already a member of this organization")
	}

	// Check if there's already a pending invitation
	var pendingExists bool
	err = s.db.QueryRow(
		"SELECT EXISTS(SELECT 1 FROM organization_invitations WHERE organization_id = $1 AND email = $2 AND accepted_at IS NULL AND expires_at > $3)",
		orgID, email, time.Now(),
	).Scan(&pendingExists)
	if err != nil {
		return nil, fmt.Errorf("failed to check pending invitations: %w", err)
	}
	if pendingExists {
		return nil, fmt.Errorf("there is already a pending invitation for this email")
	}

	// Generate secure token
	token, err := s.generateSecureToken()
	if err != nil {
		return nil, fmt.Errorf("failed to generate invitation token: %w", err)
	}

	// Create invitation
	now := time.Now()
	expiresAt := now.Add(7 * 24 * time.Hour) // 7 days expiration

	query := `
		INSERT INTO organization_invitations (organization_id, email, role, token, invited_by, created_at, expires_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		RETURNING id
	`
	var invitationID int
	err = s.db.QueryRow(query, orgID, email, role, token, invitedBy, now, expiresAt).Scan(&invitationID)
	if err != nil {
		return nil, fmt.Errorf("failed to create invitation: %w", err)
	}

	invitation := &models.OrganizationInvitation{
		ID:             invitationID,
		OrganizationID: orgID,
		Email:          email,
		Role:           role,
		Token:          token,
		InvitedBy:      invitedBy,
		CreatedAt:      now,
		ExpiresAt:      expiresAt,
	}

	// Send invitation email
	go s.sendInvitationEmail(invitation)

	return invitation, nil
}

// AcceptInvitation accepts an organization invitation
func (s *OrganizationService) AcceptInvitation(token string, userID int) error {
	// Get user email
	var userEmail string
	err := s.db.QueryRow("SELECT email FROM users WHERE id = $1 AND is_active = true", userID).Scan(&userEmail)
	if err != nil {
		return fmt.Errorf("user not found or inactive: %w", err)
	}

	// Get invitation details
	var invitation models.OrganizationInvitation
	query := `
		SELECT id, organization_id, email, role, invited_by, created_at, expires_at, accepted_at
		FROM organization_invitations 
		WHERE token = $1 AND email = $2
	`
	err = s.db.QueryRow(query, token, userEmail).Scan(
		&invitation.ID, &invitation.OrganizationID, &invitation.Email,
		&invitation.Role, &invitation.InvitedBy, &invitation.CreatedAt,
		&invitation.ExpiresAt, &invitation.AcceptedAt,
	)
	if err != nil {
		return fmt.Errorf("invitation not found or invalid: %w", err)
	}

	// Check if invitation is expired
	if invitation.IsExpired() {
		return fmt.Errorf("invitation has expired")
	}

	// Check if invitation is already accepted
	if invitation.IsAccepted() {
		return fmt.Errorf("invitation has already been accepted")
	}

	// Check if user is already a member
	var memberExists bool
	err = s.db.QueryRow(
		"SELECT EXISTS(SELECT 1 FROM organization_members WHERE organization_id = $1 AND user_id = $2)",
		invitation.OrganizationID, userID,
	).Scan(&memberExists)
	if err != nil {
		return fmt.Errorf("failed to check existing membership: %w", err)
	}
	if memberExists {
		return fmt.Errorf("user is already a member of this organization")
	}

	// Start transaction
	tx, err := s.db.Begin()
	if err != nil {
		return fmt.Errorf("failed to start transaction: %w", err)
	}
	defer func() {
		if err := tx.Rollback(); err != nil && err != sql.ErrTxDone {
			log.Printf("Error rolling back transaction: %v", err)
		}
	}()

	// Add user as member
	now := time.Now()
	memberQuery := `
		INSERT INTO organization_members (organization_id, user_id, role, invited_by, joined_at)
		VALUES ($1, $2, $3, $4, $5)
	`
	_, err = tx.Exec(memberQuery, invitation.OrganizationID, userID, invitation.Role, invitation.InvitedBy, now)
	if err != nil {
		return fmt.Errorf("failed to add member: %w", err)
	}

	// Mark invitation as accepted
	invitationQuery := `UPDATE organization_invitations SET accepted_at = $1 WHERE id = $2`
	_, err = tx.Exec(invitationQuery, now, invitation.ID)
	if err != nil {
		return fmt.Errorf("failed to mark invitation as accepted: %w", err)
	}

	// Commit transaction
	if err = tx.Commit(); err != nil {
		return fmt.Errorf("failed to commit transaction: %w", err)
	}

	// Send welcome email
	go s.sendWelcomeEmail(invitation.OrganizationID, userID, invitation.Role, invitation.InvitedBy)

	return nil
}

// ListInvitations lists pending invitations for an organization
func (s *OrganizationService) ListInvitations(orgID int, requestedBy int) ([]*models.OrganizationInvitation, error) {
	// Check if the user has permission to view invitations
	if !s.canManageMembers(orgID, requestedBy) {
		return nil, fmt.Errorf("insufficient permissions to view invitations")
	}

	query := `
		SELECT id, organization_id, email, role, token, invited_by, created_at, expires_at, accepted_at
		FROM organization_invitations 
		WHERE organization_id = $1 AND accepted_at IS NULL
		ORDER BY created_at DESC
	`
	rows, err := s.db.Query(query, orgID)
	if err != nil {
		return nil, fmt.Errorf("failed to list invitations: %w", err)
	}
	defer func() {
		if err := rows.Close(); err != nil {
			log.Printf("Error closing rows: %v", err)
		}
	}()

	var invitations []*models.OrganizationInvitation
	for rows.Next() {
		var invitation models.OrganizationInvitation
		err := rows.Scan(
			&invitation.ID, &invitation.OrganizationID, &invitation.Email,
			&invitation.Role, &invitation.Token, &invitation.InvitedBy,
			&invitation.CreatedAt, &invitation.ExpiresAt, &invitation.AcceptedAt,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to scan invitation: %w", err)
		}
		invitations = append(invitations, &invitation)
	}

	return invitations, nil
}

// CancelInvitation cancels a pending invitation
func (s *OrganizationService) CancelInvitation(invitationID, cancelledBy int) error {
	// Get invitation details to check organization
	var orgID int
	err := s.db.QueryRow(
		"SELECT organization_id FROM organization_invitations WHERE id = $1 AND accepted_at IS NULL",
		invitationID,
	).Scan(&orgID)
	if err != nil {
		return fmt.Errorf("invitation not found or already accepted: %w", err)
	}

	// Check if the user has permission to cancel invitations
	if !s.canManageMembers(orgID, cancelledBy) {
		return fmt.Errorf("insufficient permissions to cancel invitation")
	}

	// Delete the invitation
	query := `DELETE FROM organization_invitations WHERE id = $1`
	_, err = s.db.Exec(query, invitationID)
	if err != nil {
		return fmt.Errorf("failed to cancel invitation: %w", err)
	}

	return nil
}

// GetOrganizationStats returns statistics for an organization
func (s *OrganizationService) GetOrganizationStats(orgID int) (map[string]interface{}, error) {
	stats := make(map[string]interface{})

	// Member count by role
	roleQuery := `
		SELECT role, COUNT(*) 
		FROM organization_members 
		WHERE organization_id = $1 
		GROUP BY role
	`
	rows, err := s.db.Query(roleQuery, orgID)
	if err != nil {
		return nil, fmt.Errorf("failed to get member stats: %w", err)
	}
	defer func() {
		if err := rows.Close(); err != nil {
			log.Printf("Error closing rows: %v", err)
		}
	}()

	membersByRole := make(map[string]int)
	totalMembers := 0
	for rows.Next() {
		var role string
		var count int
		if err := rows.Scan(&role, &count); err != nil {
			return nil, fmt.Errorf("failed to scan role stats: %w", err)
		}
		membersByRole[role] = count
		totalMembers += count
	}

	stats["members_by_role"] = membersByRole
	stats["total_members"] = totalMembers

	// Repository count
	var repoCount int
	err = s.db.QueryRow(
		"SELECT COUNT(*) FROM repositories WHERE owner_type = 'organization' AND owner_id = $1",
		orgID,
	).Scan(&repoCount)
	if err != nil {
		log.Printf("Error getting repository count: %v", err)
		repoCount = 0
	}
	stats["repository_count"] = repoCount

	// Pending invitations count
	var pendingInvitations int
	err = s.db.QueryRow(
		"SELECT COUNT(*) FROM organization_invitations WHERE organization_id = $1 AND accepted_at IS NULL AND expires_at > $2",
		orgID, time.Now(),
	).Scan(&pendingInvitations)
	if err != nil {
		log.Printf("Error getting pending invitations count: %v", err)
		pendingInvitations = 0
	}
	stats["pending_invitations"] = pendingInvitations

	// Recent activity (members joined in last 30 days)
	var recentJoins int
	err = s.db.QueryRow(
		"SELECT COUNT(*) FROM organization_members WHERE organization_id = $1 AND joined_at > $2",
		orgID, time.Now().AddDate(0, 0, -30),
	).Scan(&recentJoins)
	if err != nil {
		log.Printf("Error getting recent joins count: %v", err)
		recentJoins = 0
	}
	stats["recent_joins"] = recentJoins

	return stats, nil
}

// GetMemberActivity returns recent activity for organization members
func (s *OrganizationService) GetMemberActivity(orgID int, limit int) ([]map[string]interface{}, error) {
	query := `
		SELECT u.id, u.username, u.full_name, u.avatar_url, om.role, om.joined_at
		FROM organization_members om
		JOIN users u ON om.user_id = u.id
		WHERE om.organization_id = $1
		ORDER BY om.joined_at DESC
		LIMIT $2
	`
	rows, err := s.db.Query(query, orgID, limit)
	if err != nil {
		return nil, fmt.Errorf("failed to get member activity: %w", err)
	}
	defer func() {
		if err := rows.Close(); err != nil {
			log.Printf("Error closing rows: %v", err)
		}
	}()

	var activities []map[string]interface{}
	for rows.Next() {
		var userID int
		var username, fullName, avatarURL, role string
		var joinedAt time.Time

		err := rows.Scan(&userID, &username, &fullName, &avatarURL, &role, &joinedAt)
		if err != nil {
			return nil, fmt.Errorf("failed to scan member activity: %w", err)
		}

		activity := map[string]interface{}{
			"user_id":    userID,
			"username":   username,
			"full_name":  fullName,
			"avatar_url": avatarURL,
			"role":       role,
			"joined_at":  joinedAt,
		}
		activities = append(activities, activity)
	}

	return activities, nil
}

// OrganizationWithStats represents an organization with additional statistics
type OrganizationWithStats struct {
	*models.Organization
	MemberCount     int `json:"member_count"`
	RepositoryCount int `json:"repository_count"`
	OwnerName       string `json:"owner_name"`
}

// OrganizationSearchResult represents search results with pagination
type OrganizationSearchResult struct {
	Organizations []*OrganizationWithStats `json:"organizations"`
	Total         int                      `json:"total"`
	Page          int                      `json:"page"`
	PageSize      int                      `json:"page_size"`
	TotalPages    int                      `json:"total_pages"`
}

// OrganizationSearchFilters represents advanced search filters for organizations
type OrganizationSearchFilters struct {
	Query         string     `json:"query"`
	Location      string     `json:"location"`
	IsActive      *bool      `json:"is_active"`
	CreatedAfter  *time.Time `json:"created_after"`
	CreatedBefore *time.Time `json:"created_before"`
	MinMembers    *int       `json:"min_members"`
	MaxMembers    *int       `json:"max_members"`
	HasRepos      *bool      `json:"has_repositories"`
	SortBy        string     `json:"sort_by"`
	SortOrder     string     `json:"sort_order"`
}

// ListAllOrganizations lists all organizations (for admin use)
func (s *OrganizationService) ListAllOrganizations(limit, offset int) ([]*models.Organization, error) {
	query := `
		SELECT id, name, display_name, description, avatar_url, website, location, created_by, is_active, created_at, updated_at
		FROM organizations
		ORDER BY created_at DESC
		LIMIT $1 OFFSET $2
	`
	rows, err := s.db.Query(query, limit, offset)
	if err != nil {
		return nil, fmt.Errorf("failed to list organizations: %w", err)
	}
	defer func() {
		if err := rows.Close(); err != nil {
			log.Printf("Error closing rows: %v", err)
		}
	}()

	var organizations []*models.Organization
	for rows.Next() {
		var org models.Organization
		err := rows.Scan(
			&org.ID, &org.Name, &org.DisplayName, &org.Description, &org.AvatarURL,
			&org.Website, &org.Location, &org.CreatedBy, &org.IsActive,
			&org.CreatedAt, &org.UpdatedAt,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to scan organization: %w", err)
		}
		organizations = append(organizations, &org)
	}

	return organizations, nil
}

// SearchOrganizations searches for organizations with advanced filtering and pagination
func (s *OrganizationService) SearchOrganizations(filters OrganizationSearchFilters, limit, offset int) (*OrganizationSearchResult, error) {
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
		whereConditions = append(whereConditions, fmt.Sprintf("(o.name %s $%d OR o.display_name %s $%d OR o.description %s $%d)", likeOperator, argIndex, likeOperator, argIndex, likeOperator, argIndex))
		args = append(args, "%"+filters.Query+"%")
		argIndex++
	}

	if filters.Location != "" {
		likeOperator := "LIKE"
		if database.GetDriverName() == "postgres" {
			likeOperator = "ILIKE"
		}
		whereConditions = append(whereConditions, fmt.Sprintf("o.location %s $%d", likeOperator, argIndex))
		args = append(args, "%"+filters.Location+"%")
		argIndex++
	}

	if filters.IsActive != nil {
		whereConditions = append(whereConditions, fmt.Sprintf("o.is_active = $%d", argIndex))
		args = append(args, *filters.IsActive)
		argIndex++
	}

	if filters.CreatedAfter != nil {
		whereConditions = append(whereConditions, fmt.Sprintf("o.created_at >= $%d", argIndex))
		args = append(args, *filters.CreatedAfter)
		argIndex++
	}

	if filters.CreatedBefore != nil {
		whereConditions = append(whereConditions, fmt.Sprintf("o.created_at <= $%d", argIndex))
		args = append(args, *filters.CreatedBefore)
		argIndex++
	}

	if filters.MinMembers != nil {
		whereConditions = append(whereConditions, fmt.Sprintf("COALESCE(member_count.count, 0) >= $%d", argIndex))
		args = append(args, *filters.MinMembers)
		argIndex++
	}

	if filters.MaxMembers != nil {
		whereConditions = append(whereConditions, fmt.Sprintf("COALESCE(member_count.count, 0) <= $%d", argIndex))
		args = append(args, *filters.MaxMembers)
		argIndex++
	}

	if filters.HasRepos != nil {
		if *filters.HasRepos {
			whereConditions = append(whereConditions, "COALESCE(repo_count.count, 0) > 0")
		} else {
			whereConditions = append(whereConditions, "COALESCE(repo_count.count, 0) = 0")
		}
	}

	whereClause := ""
	if len(whereConditions) > 0 {
		whereClause = "WHERE " + strings.Join(whereConditions, " AND ")
	}

	// Build ORDER BY clause
	orderBy := "ORDER BY o.created_at DESC"
	if filters.SortBy != "" {
		validSortFields := map[string]string{
			"name":             "o.name",
			"display_name":     "o.display_name",
			"created_at":       "o.created_at",
			"member_count":     "member_count",
			"repository_count": "repository_count",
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
		FROM organizations o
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
		%s
	`, whereClause)

	var total int
	err := s.db.QueryRow(countQuery, args...).Scan(&total)
	if err != nil {
		return nil, fmt.Errorf("failed to count organizations: %w", err)
	}

	// Get paginated results
	searchQuery := fmt.Sprintf(`
		SELECT o.id, o.name, o.display_name, o.description, o.avatar_url, o.website, o.location, 
		       o.created_by, o.is_active, o.created_at, o.updated_at,
		       COALESCE(member_count.count, 0) as member_count,
		       COALESCE(repo_count.count, 0) as repository_count,
		       COALESCE(u.full_name, u.username) as owner_name
		FROM organizations o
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
		LEFT JOIN users u ON o.created_by = u.id
		%s
		%s
		LIMIT $%d OFFSET $%d
	`, whereClause, orderBy, argIndex, argIndex+1)

	args = append(args, limit, offset)
	rows, err := s.db.Query(searchQuery, args...)
	if err != nil {
		return nil, fmt.Errorf("failed to search organizations: %w", err)
	}
	defer func() {
		if err := rows.Close(); err != nil {
			log.Printf("Error closing rows: %v", err)
		}
	}()

	var organizations []*OrganizationWithStats
	for rows.Next() {
		var org models.Organization
		var stats OrganizationWithStats
		err := rows.Scan(
			&org.ID, &org.Name, &org.DisplayName, &org.Description, &org.AvatarURL,
			&org.Website, &org.Location, &org.CreatedBy, &org.IsActive,
			&org.CreatedAt, &org.UpdatedAt,
			&stats.MemberCount, &stats.RepositoryCount, &stats.OwnerName,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to scan organization: %w", err)
		}
		stats.Organization = &org
		organizations = append(organizations, &stats)
	}

	pageSize := limit
	if pageSize <= 0 {
		pageSize = 20 // Default page size
	}
	page := (offset / pageSize) + 1
	totalPages := (total + pageSize - 1) / pageSize

	return &OrganizationSearchResult{
		Organizations: organizations,
		Total:         total,
		Page:          page,
		PageSize:      pageSize,
		TotalPages:    totalPages,
	}, nil
}

// SearchMembersInOrganization searches for members within an organization
func (s *OrganizationService) SearchMembersInOrganization(orgID int, query string, role models.OrganizationMemberRole, limit, offset int, requestedBy int) (*MemberSearchResult, error) {
	// Check if the user has permission to view members
	_, err := s.GetUserRole(orgID, requestedBy)
	if err != nil {
		// Check if user is admin/root
		var userRoleStr string
		err = s.db.QueryRow("SELECT role FROM users WHERE id = $1 AND is_active = true", requestedBy).Scan(&userRoleStr)
		if err != nil || (userRoleStr != "root" && userRoleStr != "admin") {
			return nil, fmt.Errorf("insufficient permissions to search members")
		}
	}

	// Build WHERE clause based on filters
	whereConditions := []string{"om.organization_id = $1"}
	args := []interface{}{orgID}
	argIndex := 2

	if query != "" {
		likeOperator := "LIKE"
		if database.GetDriverName() == "postgres" {
			likeOperator = "ILIKE"
		}
		whereConditions = append(whereConditions, fmt.Sprintf("(u.username %s $%d OR u.email %s $%d OR u.full_name %s $%d)", likeOperator, argIndex, likeOperator, argIndex, likeOperator, argIndex))
		args = append(args, "%"+query+"%")
		argIndex++
	}

	if role != "" {
		whereConditions = append(whereConditions, fmt.Sprintf("om.role = $%d", argIndex))
		args = append(args, role)
		argIndex++
	}

	whereClause := "WHERE " + strings.Join(whereConditions, " AND ")

	// Count total results
	countQuery := fmt.Sprintf(`
		SELECT COUNT(*) 
		FROM organization_members om
		JOIN users u ON om.user_id = u.id
		%s
	`, whereClause)

	var total int
	err = s.db.QueryRow(countQuery, args...).Scan(&total)
	if err != nil {
		return nil, fmt.Errorf("failed to count members: %w", err)
	}

	// Get paginated results
	searchQuery := fmt.Sprintf(`
		SELECT om.id, om.organization_id, om.user_id, om.role, om.joined_at,
		       u.username, u.email, u.full_name, u.avatar_url, u.is_active
		FROM organization_members om
		JOIN users u ON om.user_id = u.id
		%s
		ORDER BY om.joined_at DESC
		LIMIT $%d OFFSET $%d
	`, whereClause, argIndex, argIndex+1)

	args = append(args, limit, offset)
	rows, err := s.db.Query(searchQuery, args...)
	if err != nil {
		return nil, fmt.Errorf("failed to search members: %w", err)
	}
	defer func() {
		if err := rows.Close(); err != nil {
			log.Printf("Error closing rows: %v", err)
		}
	}()

	var members []*MemberWithUser
	for rows.Next() {
		var member models.OrganizationMember
		var user models.User
		var memberWithUser MemberWithUser
		err := rows.Scan(
			&member.ID, &member.OrganizationID, &member.UserID, &member.Role, &member.JoinedAt,
			&user.Username, &user.Email, &user.FullName, &user.AvatarURL, &user.IsActive,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to scan member: %w", err)
		}
		user.ID = member.UserID
		memberWithUser.OrganizationMember = &member
		memberWithUser.User = &user
		members = append(members, &memberWithUser)
	}

	pageSize := limit
	if pageSize <= 0 {
		pageSize = 20 // Default page size
	}
	page := (offset / pageSize) + 1
	totalPages := (total + pageSize - 1) / pageSize

	return &MemberSearchResult{
		Members:    members,
		Total:      total,
		Page:       page,
		PageSize:   pageSize,
		TotalPages: totalPages,
	}, nil
}

// MemberWithUser represents a member with user details
type MemberWithUser struct {
	*models.OrganizationMember
	User *models.User `json:"user"`
}

// MemberSearchResult represents member search results with pagination
type MemberSearchResult struct {
	Members    []*MemberWithUser `json:"members"`
	Total      int               `json:"total"`
	Page       int               `json:"page"`
	PageSize   int               `json:"page_size"`
	TotalPages int               `json:"total_pages"`
}

// generateSecureToken generates a cryptographically secure random token
func (s *OrganizationService) generateSecureToken() (string, error) {
	bytes := make([]byte, 32)
	if _, err := rand.Read(bytes); err != nil {
		return "", err
	}
	return hex.EncodeToString(bytes), nil
}

// canManageOrganization checks if a user can manage organization settings
func (s *OrganizationService) canManageOrganization(orgID, userID int) bool {
	var role string
	err := s.db.QueryRow(
		"SELECT role FROM organization_members WHERE organization_id = $1 AND user_id = $2",
		orgID, userID,
	).Scan(&role)
	if err != nil {
		return false
	}

	return role == string(models.OrgRoleOwner) || role == string(models.OrgRoleAdmin)
}

// sendInvitationEmail sends an invitation email asynchronously
func (s *OrganizationService) sendInvitationEmail(invitation *models.OrganizationInvitation) {
	// Get organization details
	org, err := s.GetOrganization(invitation.OrganizationID)
	if err != nil {
		log.Printf("Failed to get organization for invitation email: %v", err)
		return
	}

	// Get inviter details
	var inviterName string
	err = s.db.QueryRow(
		"SELECT COALESCE(full_name, username) FROM users WHERE id = $1",
		invitation.InvitedBy,
	).Scan(&inviterName)
	if err != nil {
		log.Printf("Failed to get inviter details for invitation email: %v", err)
		inviterName = "Someone"
	}

	// Prepare email data
	emailData := InvitationEmailData{
		InviteeEmail:     invitation.Email,
		InviterName:      inviterName,
		OrganizationName: org.DisplayName,
		Role:             string(invitation.Role),
		Token:            invitation.Token,
		AcceptURL:        fmt.Sprintf("%s/invitations/accept/%s", s.emailService.baseURL, invitation.Token),
		ExpiresAt:        invitation.ExpiresAt.Format("January 2, 2006 at 3:04 PM"),
		Message:          "", // Could be extended to include personal messages
	}

	// Send email
	if err := s.emailService.SendOrganizationInvitation(emailData); err != nil {
		log.Printf("Failed to send invitation email: %v", err)
	}
}

// GetInvitationByToken gets invitation details by token for the invitation acceptance page
func (s *OrganizationService) GetInvitationByToken(token string) (*models.OrganizationInvitation, *models.Organization, *models.User, error) {
	// Get invitation details
	var invitation models.OrganizationInvitation
	query := `
		SELECT id, organization_id, email, role, token, invited_by, created_at, expires_at, accepted_at
		FROM organization_invitations 
		WHERE token = $1
	`
	err := s.db.QueryRow(query, token).Scan(
		&invitation.ID, &invitation.OrganizationID, &invitation.Email,
		&invitation.Role, &invitation.Token, &invitation.InvitedBy,
		&invitation.CreatedAt, &invitation.ExpiresAt, &invitation.AcceptedAt,
	)
	if err != nil {
		return nil, nil, nil, fmt.Errorf("invitation not found or invalid: %w", err)
	}

	// Check if invitation is expired
	if invitation.IsExpired() {
		return nil, nil, nil, fmt.Errorf("invitation has expired")
	}

	// Check if invitation is already accepted
	if invitation.IsAccepted() {
		return nil, nil, nil, fmt.Errorf("invitation has already been accepted")
	}

	// Get organization details
	org, err := s.GetOrganization(invitation.OrganizationID)
	if err != nil {
		return nil, nil, nil, fmt.Errorf("failed to get organization: %w", err)
	}

	// Get inviter details
	var inviter models.User
	userQuery := `
		SELECT id, username, email, full_name, avatar_url, bio, location, website, role, is_active, created_at, updated_at
		FROM users WHERE id = $1
	`
	err = s.db.QueryRow(userQuery, invitation.InvitedBy).Scan(
		&inviter.ID, &inviter.Username, &inviter.Email, &inviter.FullName,
		&inviter.AvatarURL, &inviter.Bio, &inviter.Location, &inviter.Website,
		&inviter.Role, &inviter.IsActive, &inviter.CreatedAt, &inviter.UpdatedAt,
	)
	if err != nil {
		return nil, nil, nil, fmt.Errorf("failed to get inviter details: %w", err)
	}

	return &invitation, org, &inviter, nil
}

// sendWelcomeEmail sends a welcome email asynchronously
func (s *OrganizationService) sendWelcomeEmail(orgID, userID int, role models.OrganizationMemberRole, invitedBy int) {
	// Get organization details
	org, err := s.GetOrganization(orgID)
	if err != nil {
		log.Printf("Failed to get organization for welcome email: %v", err)
		return
	}

	// Get user details
	var userName string
	err = s.db.QueryRow(
		"SELECT COALESCE(full_name, username) FROM users WHERE id = $1",
		userID,
	).Scan(&userName)
	if err != nil {
		log.Printf("Failed to get user details for welcome email: %v", err)
		return
	}

	// Get inviter details
	var inviterName string
	err = s.db.QueryRow(
		"SELECT COALESCE(full_name, username) FROM users WHERE id = $1",
		invitedBy,
	).Scan(&inviterName)
	if err != nil {
		log.Printf("Failed to get inviter details for welcome email: %v", err)
		inviterName = "Someone"
	}

	// Prepare email data
	emailData := WelcomeEmailData{
		UserName:         userName,
		OrganizationName: org.DisplayName,
		Role:             string(role),
		OrganizationURL:  fmt.Sprintf("%s/organizations/%d", s.emailService.baseURL, orgID),
		InviterName:      inviterName,
	}

	// Send email
	if err := s.emailService.SendWelcomeEmail(emailData); err != nil {
		log.Printf("Failed to send welcome email: %v", err)
	}
}