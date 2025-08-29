package models

import "time"

// OwnerType represents the type of repository owner
type OwnerType string

const (
	OwnerTypeUser         OwnerType = "user"
	OwnerTypeOrganization OwnerType = "organization"
)

// Repository represents a Git repository
type Repository struct {
	ID            int       `json:"id" db:"id"`
	Name          string    `json:"name" db:"name"`
	Description   string    `json:"description" db:"description"`
	OwnerID       int       `json:"owner_id" db:"owner_id"`
	OwnerType     OwnerType `json:"owner_type" db:"owner_type"`
	Path          string    `json:"path" db:"path"`
	IsPrivate     bool      `json:"is_private" db:"is_private"`
	Visibility    string    `json:"visibility" db:"visibility"`
	DefaultBranch string    `json:"default_branch" db:"default_branch"`
	IsArchived    bool      `json:"is_archived" db:"is_archived"`
	Size          int64     `json:"size" db:"size"`
	StarsCount    int       `json:"stars_count" db:"stars_count"`
	ForksCount    int       `json:"forks_count" db:"forks_count"`
	CreatedAt     time.Time `json:"created_at" db:"created_at"`
	UpdatedAt     time.Time `json:"updated_at" db:"updated_at"`
}

// IsPublic returns true if the repository is public
func (r *Repository) IsPublic() bool {
	return r.Visibility == "public"
}

// IsOwnedByUser returns true if the repository is owned by a user
func (r *Repository) IsOwnedByUser() bool {
	return r.OwnerType == OwnerTypeUser
}

// IsOwnedByOrganization returns true if the repository is owned by an organization
func (r *Repository) IsOwnedByOrganization() bool {
	return r.OwnerType == OwnerTypeOrganization
}

// RepositoryCollaborator represents a user's access to a repository
type RepositoryCollaborator struct {
	ID           int                        `json:"id" db:"id"`
	RepositoryID int                        `json:"repository_id" db:"repository_id"`
	UserID       int                        `json:"user_id" db:"user_id"`
	Permission   RepositoryPermissionLevel  `json:"permission" db:"permission"`
	AddedAt      time.Time                  `json:"added_at" db:"added_at"`
}

// RepositoryPermissionLevel represents permission levels for repository access
type RepositoryPermissionLevel string

const (
	PermissionRead  RepositoryPermissionLevel = "read"
	PermissionWrite RepositoryPermissionLevel = "write"
	PermissionAdmin RepositoryPermissionLevel = "admin"
)
