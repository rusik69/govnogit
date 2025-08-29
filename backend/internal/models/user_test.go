package models

import (
	"testing"
	"time"
)

func TestUserRoleMethods(t *testing.T) {
	tests := []struct {
		name     string
		role     UserRole
		isRoot   bool
		isAdmin  bool
		canManage bool
		canSystem bool
	}{
		{
			name:      "root user",
			role:      RoleRoot,
			isRoot:    true,
			isAdmin:   true,
			canManage: true,
			canSystem: true,
		},
		{
			name:      "admin user",
			role:      RoleAdmin,
			isRoot:    false,
			isAdmin:   true,
			canManage: true,
			canSystem: false,
		},
		{
			name:      "regular user",
			role:      RoleUser,
			isRoot:    false,
			isAdmin:   false,
			canManage: false,
			canSystem: false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			user := &User{
				ID:       1,
				Username: "testuser",
				Email:    "test@example.com",
				Role:     tt.role,
				IsActive: true,
			}

			if got := user.IsRoot(); got != tt.isRoot {
				t.Errorf("IsRoot() = %v, want %v", got, tt.isRoot)
			}

			if got := user.IsAdmin(); got != tt.isAdmin {
				t.Errorf("IsAdmin() = %v, want %v", got, tt.isAdmin)
			}

			if got := user.CanManageUsers(); got != tt.canManage {
				t.Errorf("CanManageUsers() = %v, want %v", got, tt.canManage)
			}

			if got := user.CanManageSystem(); got != tt.canSystem {
				t.Errorf("CanManageSystem() = %v, want %v", got, tt.canSystem)
			}
		})
	}
}

func TestOrganizationInvitationMethods(t *testing.T) {
	now := time.Now()
	
	tests := []struct {
		name       string
		expiresAt  time.Time
		acceptedAt *time.Time
		isExpired  bool
		isAccepted bool
	}{
		{
			name:       "valid invitation",
			expiresAt:  now.Add(24 * time.Hour),
			acceptedAt: nil,
			isExpired:  false,
			isAccepted: false,
		},
		{
			name:       "expired invitation",
			expiresAt:  now.Add(-24 * time.Hour),
			acceptedAt: nil,
			isExpired:  true,
			isAccepted: false,
		},
		{
			name:       "accepted invitation",
			expiresAt:  now.Add(24 * time.Hour),
			acceptedAt: &now,
			isExpired:  false,
			isAccepted: true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			invitation := &OrganizationInvitation{
				ID:             1,
				OrganizationID: 1,
				Email:          "test@example.com",
				Role:           OrgRoleDeveloper,
				Token:          "test-token",
				InvitedBy:      1,
				CreatedAt:      now,
				ExpiresAt:      tt.expiresAt,
				AcceptedAt:     tt.acceptedAt,
			}

			if got := invitation.IsExpired(); got != tt.isExpired {
				t.Errorf("IsExpired() = %v, want %v", got, tt.isExpired)
			}

			if got := invitation.IsAccepted(); got != tt.isAccepted {
				t.Errorf("IsAccepted() = %v, want %v", got, tt.isAccepted)
			}
		})
	}
}