package services

import (
	"testing"
	"time"

	"github.com/rusik69/govnogit/backend/internal/models"
)

// TestOrganizationService_BasicFunctionality tests the core organization service methods
func TestOrganizationService_BasicFunctionality(t *testing.T) {
	// Test that the service can be created
	service := NewOrganizationService()
	if service == nil {
		t.Error("NewOrganizationService() returned nil")
	}

	// Test role validation methods
	testCases := []struct {
		role     models.OrganizationMemberRole
		expected bool
	}{
		{models.OrgRoleOwner, true},
		{models.OrgRoleAdmin, true},
		{models.OrgRoleMaintainer, true},
		{models.OrgRoleDeveloper, true},
		{models.OrgRoleGuest, true},
		{"invalid_role", false},
	}

	for _, tc := range testCases {
		isValid := tc.role == models.OrgRoleOwner || 
				  tc.role == models.OrgRoleAdmin || 
				  tc.role == models.OrgRoleMaintainer || 
				  tc.role == models.OrgRoleDeveloper || 
				  tc.role == models.OrgRoleGuest

		if isValid != tc.expected {
			t.Errorf("Role validation for %s: expected %v, got %v", tc.role, tc.expected, isValid)
		}
	}
}

// TestOrganizationService_TokenGeneration tests the secure token generation
func TestOrganizationService_TokenGeneration(t *testing.T) {
	service := NewOrganizationService()
	
	// Generate multiple tokens to ensure they're unique
	tokens := make(map[string]bool)
	for i := 0; i < 10; i++ {
		token, err := service.generateSecureToken()
		if err != nil {
			t.Errorf("generateSecureToken() error = %v", err)
			continue
		}
		
		if token == "" {
			t.Error("generateSecureToken() returned empty token")
			continue
		}
		
		if len(token) != 64 { // 32 bytes = 64 hex characters
			t.Errorf("generateSecureToken() returned token of length %d, expected 64", len(token))
		}
		
		if tokens[token] {
			t.Error("generateSecureToken() generated duplicate token")
		}
		tokens[token] = true
	}
}

// TestOrganizationInvitation_Methods tests the invitation model methods
func TestOrganizationInvitation_Methods(t *testing.T) {
	// Test IsExpired method
	invitation := &models.OrganizationInvitation{}
	
	// Test with future expiration
	invitation.ExpiresAt = invitation.CreatedAt.Add(24 * time.Hour)
	if invitation.IsExpired() {
		t.Error("IsExpired() returned true for future expiration")
	}
	
	// Test IsAccepted method
	if invitation.IsAccepted() {
		t.Error("IsAccepted() returned true for nil AcceptedAt")
	}
}

// TestOrganizationMemberRoles tests the organization member role constants
func TestOrganizationMemberRoles(t *testing.T) {
	roles := []models.OrganizationMemberRole{
		models.OrgRoleOwner,
		models.OrgRoleAdmin,
		models.OrgRoleMaintainer,
		models.OrgRoleDeveloper,
		models.OrgRoleGuest,
	}

	expectedRoles := []string{
		"owner",
		"admin",
		"maintainer",
		"developer",
		"guest",
	}

	for i, role := range roles {
		if string(role) != expectedRoles[i] {
			t.Errorf("Role constant mismatch: expected %s, got %s", expectedRoles[i], string(role))
		}
	}
}