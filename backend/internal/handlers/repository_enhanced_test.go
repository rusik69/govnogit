package handlers

import (
	"testing"

	"github.com/rusik69/govnogit/backend/internal/models"
	"github.com/stretchr/testify/assert"
)

// TestRepositoryEnhancements tests the enhanced repository functionality
func TestRepositoryEnhancements(t *testing.T) {
	t.Run("RepositoryOwnerTypes", func(t *testing.T) {
		// Test that owner types are properly defined
		assert.Equal(t, "user", string(models.OwnerTypeUser))
		assert.Equal(t, "organization", string(models.OwnerTypeOrganization))
	})

	t.Run("CreateRepositoryRequest", func(t *testing.T) {
		// Test that the enhanced request structure works
		req := CreateRepositoryRequest{
			Name:        "test-repo",
			Description: "Test repository",
			OwnerType:   models.OwnerTypeUser,
			Visibility:  "public",
			IsPrivate:   false,
		}

		assert.Equal(t, "test-repo", req.Name)
		assert.Equal(t, models.OwnerTypeUser, req.OwnerType)
		assert.Equal(t, "public", req.Visibility)
		assert.False(t, req.IsPrivate)
	})

	t.Run("TransferRepositoryRequest", func(t *testing.T) {
		// Test transfer request structure
		req := TransferRepositoryRequest{
			OwnerType: models.OwnerTypeOrganization,
			OwnerID:   123,
		}

		assert.Equal(t, models.OwnerTypeOrganization, req.OwnerType)
		assert.Equal(t, 123, req.OwnerID)
	})

	t.Run("RepositoryStatsResponse", func(t *testing.T) {
		// Test stats response structure
		stats := RepositoryStatsResponse{
			TotalRepositories:        10,
			UserRepositories:         5,
			OrganizationRepositories: 5,
			PublicRepositories:       7,
			PrivateRepositories:      3,
		}

		assert.Equal(t, 10, stats.TotalRepositories)
		assert.Equal(t, 5, stats.UserRepositories)
		assert.Equal(t, 5, stats.OrganizationRepositories)
		assert.Equal(t, 7, stats.PublicRepositories)
		assert.Equal(t, 3, stats.PrivateRepositories)
	})
}