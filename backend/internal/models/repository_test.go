package models

import "testing"

func TestRepositoryMethods(t *testing.T) {
	tests := []struct {
		name               string
		visibility         string
		ownerType          OwnerType
		isPublic           bool
		isOwnedByUser      bool
		isOwnedByOrg       bool
	}{
		{
			name:         "public user repository",
			visibility:   "public",
			ownerType:    OwnerTypeUser,
			isPublic:     true,
			isOwnedByUser: true,
			isOwnedByOrg: false,
		},
		{
			name:         "private user repository",
			visibility:   "private",
			ownerType:    OwnerTypeUser,
			isPublic:     false,
			isOwnedByUser: true,
			isOwnedByOrg: false,
		},
		{
			name:         "public organization repository",
			visibility:   "public",
			ownerType:    OwnerTypeOrganization,
			isPublic:     true,
			isOwnedByUser: false,
			isOwnedByOrg: true,
		},
		{
			name:         "private organization repository",
			visibility:   "private",
			ownerType:    OwnerTypeOrganization,
			isPublic:     false,
			isOwnedByUser: false,
			isOwnedByOrg: true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			repo := &Repository{
				ID:          1,
				Name:        "test-repo",
				Description: "Test repository",
				OwnerID:     1,
				OwnerType:   tt.ownerType,
				Visibility:  tt.visibility,
				IsPrivate:   tt.visibility == "private",
			}

			if got := repo.IsPublic(); got != tt.isPublic {
				t.Errorf("IsPublic() = %v, want %v", got, tt.isPublic)
			}

			if got := repo.IsOwnedByUser(); got != tt.isOwnedByUser {
				t.Errorf("IsOwnedByUser() = %v, want %v", got, tt.isOwnedByUser)
			}

			if got := repo.IsOwnedByOrganization(); got != tt.isOwnedByOrg {
				t.Errorf("IsOwnedByOrganization() = %v, want %v", got, tt.isOwnedByOrg)
			}
		})
	}
}