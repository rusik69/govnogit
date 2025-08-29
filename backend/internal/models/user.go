package models

import "time"

// UserRole represents user roles in the system
type UserRole string

const (
	RoleRoot  UserRole = "root"
	RoleAdmin UserRole = "admin"
	RoleUser  UserRole = "user"
)

// User represents a user in the system
type User struct {
	ID          int        `json:"id" db:"id"`
	Username    string     `json:"username" db:"username"`
	Email       string     `json:"email" db:"email"`
	Password    string     `json:"-" db:"password_hash"`
	FullName    string     `json:"full_name" db:"full_name"`
	AvatarURL   string     `json:"avatar_url" db:"avatar_url"`
	Bio         string     `json:"bio" db:"bio"`
	Location    string     `json:"location" db:"location"`
	Website     string     `json:"website" db:"website"`
	Role        UserRole   `json:"role" db:"role"`
	IsActive    bool       `json:"is_active" db:"is_active"`
	LastLoginAt *time.Time `json:"last_login_at" db:"last_login_at"`
	CreatedAt   time.Time  `json:"created_at" db:"created_at"`
	UpdatedAt   time.Time  `json:"updated_at" db:"updated_at"`
}

// IsRoot returns true if the user has root privileges
func (u *User) IsRoot() bool {
	return u.Role == RoleRoot
}

// IsAdmin returns true if the user has admin privileges or higher
func (u *User) IsAdmin() bool {
	return u.Role == RoleRoot || u.Role == RoleAdmin
}

// CanManageUsers returns true if the user can manage other users
func (u *User) CanManageUsers() bool {
	return u.IsAdmin()
}

// CanManageSystem returns true if the user can manage system settings
func (u *User) CanManageSystem() bool {
	return u.IsRoot()
}

// Organization represents an organization that can own repositories
type Organization struct {
	ID          int       `json:"id" db:"id"`
	Name        string    `json:"name" db:"name"`
	DisplayName string    `json:"display_name" db:"display_name"`
	Description string    `json:"description" db:"description"`
	AvatarURL   string    `json:"avatar_url" db:"avatar_url"`
	Website     string    `json:"website" db:"website"`
	Location    string    `json:"location" db:"location"`
	OwnerID     *int      `json:"owner_id" db:"owner_id"`
	CreatedBy   int       `json:"created_by" db:"created_by"`
	IsActive    bool      `json:"is_active" db:"is_active"`
	CreatedAt   time.Time `json:"created_at" db:"created_at"`
	UpdatedAt   time.Time `json:"updated_at" db:"updated_at"`
}

// OrganizationMember represents membership in an organization
type OrganizationMember struct {
	ID             int                    `json:"id" db:"id"`
	OrganizationID int                    `json:"organization_id" db:"organization_id"`
	UserID         int                    `json:"user_id" db:"user_id"`
	Role           OrganizationMemberRole `json:"role" db:"role"`
	InvitedBy      *int                   `json:"invited_by" db:"invited_by"`
	JoinedAt       time.Time              `json:"joined_at" db:"joined_at"`
}

// OrganizationMemberRole represents roles within an organization
type OrganizationMemberRole string

const (
	OrgRoleOwner      OrganizationMemberRole = "owner"
	OrgRoleAdmin      OrganizationMemberRole = "admin"
	OrgRoleMaintainer OrganizationMemberRole = "maintainer"
	OrgRoleDeveloper  OrganizationMemberRole = "developer"
	OrgRoleGuest      OrganizationMemberRole = "guest"
)

// OrganizationInvitation represents an invitation to join an organization
type OrganizationInvitation struct {
	ID             int                    `json:"id" db:"id"`
	OrganizationID int                    `json:"organization_id" db:"organization_id"`
	Email          string                 `json:"email" db:"email"`
	Role           OrganizationMemberRole `json:"role" db:"role"`
	Token          string                 `json:"token" db:"token"`
	InvitedBy      int                    `json:"invited_by" db:"invited_by"`
	CreatedAt      time.Time              `json:"created_at" db:"created_at"`
	ExpiresAt      time.Time              `json:"expires_at" db:"expires_at"`
	AcceptedAt     *time.Time             `json:"accepted_at" db:"accepted_at"`
}

// IsExpired returns true if the invitation has expired
func (oi *OrganizationInvitation) IsExpired() bool {
	return time.Now().After(oi.ExpiresAt)
}

// IsAccepted returns true if the invitation has been accepted
func (oi *OrganizationInvitation) IsAccepted() bool {
	return oi.AcceptedAt != nil
}
