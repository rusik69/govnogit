package handlers

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/rusik69/govnogit/backend/internal/database"
	"github.com/rusik69/govnogit/backend/internal/models"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func setupOrganizationTest(t *testing.T) (*gin.Engine, func()) {
	gin.SetMode(gin.TestMode)
	
	// Create temporary database
	tempDir := t.TempDir()
	dbPath := filepath.Join(tempDir, "test_org.db")

	err := database.InitDB(database.DatabaseConfig{Driver: "sqlite3", DBName: dbPath})
	require.NoError(t, err)

	err = database.RunMigrations()
	require.NoError(t, err)

	// Initialize services
	InitUserService()
	InitOrganizationService()

	r := gin.New()
	
	// Add test routes
	api := r.Group("/api")
	{
		// Organization routes
		organizations := api.Group("/organizations")
		{
			organizations.POST("", CreateOrganization)
			organizations.GET("", ListUserOrganizations)
			organizations.GET("/all", ListAllOrganizations)
			organizations.GET("/:id", GetOrganization)
			organizations.PUT("/:id", UpdateOrganization)
			organizations.DELETE("/:id", DeleteOrganization)
			organizations.GET("/:id/members", ListMembers)
			organizations.POST("/:id/members", AddMember)
			organizations.DELETE("/:id/members/:user_id", RemoveMember)
			organizations.PUT("/:id/members/:user_id/role", UpdateMemberRole)
			organizations.POST("/:id/invitations", CreateInvitation)
			organizations.GET("/:id/invitations", ListInvitations)
			organizations.DELETE("/invitations/:invitation_id", CancelInvitation)
			organizations.GET("/:id/statistics", GetOrganizationStatistics)
			organizations.GET("/:id/activity", GetMemberActivity)
		}
		
		// Invitation acceptance
		api.POST("/invitations/:token/accept", AcceptInvitation)
	}

	cleanup := func() {
		_ = database.CloseDB()
		_ = os.RemoveAll(tempDir)
	}

	return r, cleanup
}

func createTestUserForOrg(t *testing.T, username, email string, role models.UserRole) *models.User {
	user := &models.User{
		Username: username,
		Email:    email,
		FullName: "Test User",
		Role:     role,
		IsActive: true,
	}
	
	// Create root user first if needed
	db := database.GetDB()
	var rootUserID int
	err := db.QueryRow("SELECT id FROM users WHERE role = 'root' LIMIT 1").Scan(&rootUserID)
	if err != nil {
		// Create root user
		_, err = db.Exec(`
			INSERT INTO users (username, email, password_hash, full_name, role, is_active, created_at, updated_at)
			VALUES ('root', 'root@localhost', 'hashedpassword', 'Root User', 'root', true, ?, ?)
		`, time.Now(), time.Now())
		require.NoError(t, err)
		rootUserID = 1
	}
	
	createdUser, err := userService.CreateUser(user, "password123", rootUserID)
	require.NoError(t, err)
	return createdUser
}

func createTestOrganization(t *testing.T, name, displayName string, createdBy int) *models.Organization {
	org, err := organizationService.CreateOrganization(name, displayName, "Test organization", createdBy)
	require.NoError(t, err)
	return org
}

func TestCreateOrganization(t *testing.T) {
	_, cleanup := setupOrganizationTest(t)
	defer cleanup()

	// Create test user
	user := createTestUserForOrg(t, "testuser", "test@example.com", models.RoleUser)

	tests := []struct {
		name           string
		userID         int
		requestBody    CreateOrganizationRequest
		expectedStatus int
		expectedError  string
	}{
		{
			name:   "successful organization creation",
			userID: user.ID,
			requestBody: CreateOrganizationRequest{
				Name:        "testorg",
				DisplayName: "Test Organization",
				Description: "A test organization",
				Website:     "https://example.com",
				Location:    "Test City",
			},
			expectedStatus: http.StatusCreated,
		},
		{
			name:   "missing required fields",
			userID: user.ID,
			requestBody: CreateOrganizationRequest{
				Name: "testorg2",
				// Missing DisplayName
			},
			expectedStatus: http.StatusBadRequest,
			expectedError:  "invalid_request",
		},
		{
			name:   "unauthorized user",
			userID: 0,
			requestBody: CreateOrganizationRequest{
				Name:        "testorg3",
				DisplayName: "Test Organization 3",
			},
			expectedStatus: http.StatusUnauthorized,
			expectedError:  "unauthorized",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			gin.SetMode(gin.TestMode)
			router := gin.New()
			
			if tt.userID > 0 {
				router.Use(func(c *gin.Context) {
					c.Set("user_id", tt.userID)
					c.Set("username", "testuser")
					c.Next()
				})
			}
			
			router.POST("/organizations", CreateOrganization)

			body, _ := json.Marshal(tt.requestBody)
			req := httptest.NewRequest("POST", "/organizations", bytes.NewBuffer(body))
			req.Header.Set("Content-Type", "application/json")
			
			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)

			assert.Equal(t, tt.expectedStatus, w.Code)

			var response map[string]interface{}
			err := json.Unmarshal(w.Body.Bytes(), &response)
			require.NoError(t, err)

			if tt.expectedError != "" {
				assert.Equal(t, tt.expectedError, response["error"])
			} else {
				assert.Equal(t, "Organization created successfully", response["message"])
				assert.NotNil(t, response["organization"])
			}
		})
	}
}

func TestGetOrganization(t *testing.T) {
	_, cleanup := setupOrganizationTest(t)
	defer cleanup()

	// Create test users
	owner := createTestUserForOrg(t, "owner", "owner@example.com", models.RoleUser)
	member := createTestUserForOrg(t, "member", "member@example.com", models.RoleUser)
	nonMember := createTestUserForOrg(t, "nonmember", "nonmember@example.com", models.RoleUser)
	admin := createTestUserForOrg(t, "admin", "admin@example.com", models.RoleAdmin)

	// Create test organization
	org := createTestOrganization(t, "testorg", "Test Organization", owner.ID)

	// Add member to organization
	err := organizationService.AddMember(org.ID, member.ID, models.OrgRoleDeveloper, owner.ID)
	require.NoError(t, err)

	tests := []struct {
		name           string
		userID         int
		orgID          int
		expectedStatus int
		expectedError  string
		shouldHaveRole bool
	}{
		{
			name:           "owner can view organization",
			userID:         owner.ID,
			orgID:          org.ID,
			expectedStatus: http.StatusOK,
			shouldHaveRole: true,
		},
		{
			name:           "member can view organization",
			userID:         member.ID,
			orgID:          org.ID,
			expectedStatus: http.StatusOK,
			shouldHaveRole: true,
		},
		{
			name:           "admin can view organization",
			userID:         admin.ID,
			orgID:          org.ID,
			expectedStatus: http.StatusOK,
			shouldHaveRole: false,
		},
		{
			name:           "non-member cannot view organization",
			userID:         nonMember.ID,
			orgID:          org.ID,
			expectedStatus: http.StatusForbidden,
			expectedError:  "forbidden",
		},
		{
			name:           "invalid organization ID",
			userID:         owner.ID,
			orgID:          99999,
			expectedStatus: http.StatusNotFound,
			expectedError:  "organization_not_found",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			gin.SetMode(gin.TestMode)
			router := gin.New()
			router.Use(func(c *gin.Context) {
				c.Set("user_id", tt.userID)
				c.Next()
			})
			router.GET("/organizations/:id", GetOrganization)

			req := httptest.NewRequest("GET", fmt.Sprintf("/organizations/%d", tt.orgID), nil)
			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)

			assert.Equal(t, tt.expectedStatus, w.Code)

			var response map[string]interface{}
			err := json.Unmarshal(w.Body.Bytes(), &response)
			require.NoError(t, err)

			if tt.expectedError != "" {
				assert.Equal(t, tt.expectedError, response["error"])
			} else {
				assert.NotNil(t, response["organization"])
				if tt.shouldHaveRole {
					assert.NotNil(t, response["user_role"])
				}
			}
		})
	}
}

func TestUpdateOrganization(t *testing.T) {
	_, cleanup := setupOrganizationTest(t)
	defer cleanup()

	// Create test users
	owner := createTestUserForOrg(t, "owner", "owner@example.com", models.RoleUser)
	member := createTestUserForOrg(t, "member", "member@example.com", models.RoleUser)

	// Create test organization
	org := createTestOrganization(t, "testorg", "Test Organization", owner.ID)

	// Add member to organization
	err := organizationService.AddMember(org.ID, member.ID, models.OrgRoleDeveloper, owner.ID)
	require.NoError(t, err)

	tests := []struct {
		name           string
		userID         int
		orgID          int
		requestBody    UpdateOrganizationRequest
		expectedStatus int
		expectedError  string
	}{
		{
			name:   "owner can update organization",
			userID: owner.ID,
			orgID:  org.ID,
			requestBody: UpdateOrganizationRequest{
				Name:        "updatedorg",
				DisplayName: "Updated Organization",
				Description: "Updated description",
				Website:     "https://updated.com",
			},
			expectedStatus: http.StatusOK,
		},
		{
			name:   "member cannot update organization",
			userID: member.ID,
			orgID:  org.ID,
			requestBody: UpdateOrganizationRequest{
				Name:        "testorg",
				DisplayName: "Test Organization",
			},
			expectedStatus: http.StatusForbidden,
			expectedError:  "forbidden",
		},
		{
			name:   "invalid organization ID",
			userID: owner.ID,
			orgID:  99999,
			requestBody: UpdateOrganizationRequest{
				Name:        "testorg",
				DisplayName: "Test Organization",
			},
			expectedStatus: http.StatusForbidden,
			expectedError:  "forbidden",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			gin.SetMode(gin.TestMode)
			router := gin.New()
			router.Use(func(c *gin.Context) {
				c.Set("user_id", tt.userID)
				c.Next()
			})
			router.PUT("/organizations/:id", UpdateOrganization)

			body, _ := json.Marshal(tt.requestBody)
			req := httptest.NewRequest("PUT", fmt.Sprintf("/organizations/%d", tt.orgID), bytes.NewBuffer(body))
			req.Header.Set("Content-Type", "application/json")
			
			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)

			assert.Equal(t, tt.expectedStatus, w.Code)

			var response map[string]interface{}
			err := json.Unmarshal(w.Body.Bytes(), &response)
			require.NoError(t, err)

			if tt.expectedError != "" {
				assert.Equal(t, tt.expectedError, response["error"])
			} else {
				assert.Equal(t, "Organization updated successfully", response["message"])
			}
		})
	}
}

func TestListUserOrganizations(t *testing.T) {
	_, cleanup := setupOrganizationTest(t)
	defer cleanup()

	// Create test user
	user := createTestUserForOrg(t, "testuser", "test@example.com", models.RoleUser)

	// Create test organizations
	org1 := createTestOrganization(t, "org1", "Organization 1", user.ID)
	org2 := createTestOrganization(t, "org2", "Organization 2", user.ID)

	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.Use(func(c *gin.Context) {
		c.Set("user_id", user.ID)
		c.Next()
	})
	router.GET("/organizations", ListUserOrganizations)

	req := httptest.NewRequest("GET", "/organizations", nil)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)

	var response map[string]interface{}
	err := json.Unmarshal(w.Body.Bytes(), &response)
	require.NoError(t, err)

	organizations := response["organizations"].([]interface{})
	assert.Len(t, organizations, 2)

	// Verify organization IDs are present
	orgIDs := make([]float64, 0)
	for _, org := range organizations {
		orgMap := org.(map[string]interface{})
		orgIDs = append(orgIDs, orgMap["id"].(float64))
	}
	assert.Contains(t, orgIDs, float64(org1.ID))
	assert.Contains(t, orgIDs, float64(org2.ID))
}

func TestAddMember(t *testing.T) {
	_, cleanup := setupOrganizationTest(t)
	defer cleanup()

	// Create test users
	owner := createTestUserForOrg(t, "owner", "owner@example.com", models.RoleUser)
	newMember := createTestUserForOrg(t, "newmember", "newmember@example.com", models.RoleUser)
	nonOwner := createTestUserForOrg(t, "nonowner", "nonowner@example.com", models.RoleUser)

	// Create test organization
	org := createTestOrganization(t, "testorg", "Test Organization", owner.ID)

	tests := []struct {
		name           string
		userID         int
		orgID          int
		requestBody    AddMemberRequest
		expectedStatus int
		expectedError  string
	}{
		{
			name:   "owner can add member",
			userID: owner.ID,
			orgID:  org.ID,
			requestBody: AddMemberRequest{
				UserID: newMember.ID,
				Role:   models.OrgRoleDeveloper,
			},
			expectedStatus: http.StatusOK,
		},
		{
			name:   "non-owner cannot add member",
			userID: nonOwner.ID,
			orgID:  org.ID,
			requestBody: AddMemberRequest{
				UserID: newMember.ID,
				Role:   models.OrgRoleDeveloper,
			},
			expectedStatus: http.StatusForbidden,
			expectedError:  "forbidden",
		},
		{
			name:   "invalid user ID",
			userID: owner.ID,
			orgID:  org.ID,
			requestBody: AddMemberRequest{
				UserID: 99999,
				Role:   models.OrgRoleDeveloper,
			},
			expectedStatus: http.StatusBadRequest,
			expectedError:  "invalid_user",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			gin.SetMode(gin.TestMode)
			router := gin.New()
			router.Use(func(c *gin.Context) {
				c.Set("user_id", tt.userID)
				c.Next()
			})
			router.POST("/organizations/:id/members", AddMember)

			body, _ := json.Marshal(tt.requestBody)
			req := httptest.NewRequest("POST", fmt.Sprintf("/organizations/%d/members", tt.orgID), bytes.NewBuffer(body))
			req.Header.Set("Content-Type", "application/json")
			
			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)

			assert.Equal(t, tt.expectedStatus, w.Code)

			var response map[string]interface{}
			err := json.Unmarshal(w.Body.Bytes(), &response)
			require.NoError(t, err)

			if tt.expectedError != "" {
				assert.Equal(t, tt.expectedError, response["error"])
			} else {
				assert.Equal(t, "Member added successfully", response["message"])
			}
		})
	}
}

func TestCreateInvitation(t *testing.T) {
	_, cleanup := setupOrganizationTest(t)
	defer cleanup()

	// Create test users
	owner := createTestUserForOrg(t, "owner", "owner@example.com", models.RoleUser)
	member := createTestUserForOrg(t, "member", "member@example.com", models.RoleUser)

	// Create test organization
	org := createTestOrganization(t, "testorg", "Test Organization", owner.ID)

	// Add member to organization
	err := organizationService.AddMember(org.ID, member.ID, models.OrgRoleDeveloper, owner.ID)
	require.NoError(t, err)

	tests := []struct {
		name           string
		userID         int
		orgID          int
		requestBody    CreateInvitationRequest
		expectedStatus int
		expectedError  string
	}{
		{
			name:   "owner can create invitation",
			userID: owner.ID,
			orgID:  org.ID,
			requestBody: CreateInvitationRequest{
				Email: "newuser@example.com",
				Role:  models.OrgRoleDeveloper,
			},
			expectedStatus: http.StatusCreated,
		},
		{
			name:   "member cannot create invitation",
			userID: member.ID,
			orgID:  org.ID,
			requestBody: CreateInvitationRequest{
				Email: "another@example.com",
				Role:  models.OrgRoleDeveloper,
			},
			expectedStatus: http.StatusForbidden,
			expectedError:  "forbidden",
		},
		{
			name:   "invalid email format",
			userID: owner.ID,
			orgID:  org.ID,
			requestBody: CreateInvitationRequest{
				Email: "invalid-email",
				Role:  models.OrgRoleDeveloper,
			},
			expectedStatus: http.StatusBadRequest,
			expectedError:  "invalid_request",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			gin.SetMode(gin.TestMode)
			router := gin.New()
			router.Use(func(c *gin.Context) {
				c.Set("user_id", tt.userID)
				c.Next()
			})
			router.POST("/organizations/:id/invitations", CreateInvitation)

			body, _ := json.Marshal(tt.requestBody)
			req := httptest.NewRequest("POST", fmt.Sprintf("/organizations/%d/invitations", tt.orgID), bytes.NewBuffer(body))
			req.Header.Set("Content-Type", "application/json")
			
			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)

			assert.Equal(t, tt.expectedStatus, w.Code)

			var response map[string]interface{}
			err := json.Unmarshal(w.Body.Bytes(), &response)
			require.NoError(t, err)

			if tt.expectedError != "" {
				assert.Equal(t, tt.expectedError, response["error"])
			} else {
				assert.Equal(t, "Invitation created successfully", response["message"])
				assert.NotNil(t, response["invitation"])
			}
		})
	}
}

func TestAcceptInvitation(t *testing.T) {
	_, cleanup := setupOrganizationTest(t)
	defer cleanup()

	// Create test users
	owner := createTestUserForOrg(t, "owner", "owner@example.com", models.RoleUser)
	invitee := createTestUserForOrg(t, "invitee", "invitee@example.com", models.RoleUser)

	// Create test organization
	org := createTestOrganization(t, "testorg", "Test Organization", owner.ID)

	// Create invitation
	invitation, err := organizationService.CreateInvitation(org.ID, invitee.Email, models.OrgRoleDeveloper, owner.ID)
	require.NoError(t, err)

	tests := []struct {
		name           string
		userID         int
		token          string
		expectedStatus int
		expectedError  string
	}{
		{
			name:           "valid invitation acceptance",
			userID:         invitee.ID,
			token:          invitation.Token,
			expectedStatus: http.StatusOK,
		},
		{
			name:           "invalid token",
			userID:         invitee.ID,
			token:          "invalid-token",
			expectedStatus: http.StatusNotFound,
			expectedError:  "invitation_not_found",
		},
		{
			name:           "empty token",
			userID:         invitee.ID,
			token:          "",
			expectedStatus: http.StatusBadRequest,
			expectedError:  "missing_token",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			gin.SetMode(gin.TestMode)
			router := gin.New()
			router.Use(func(c *gin.Context) {
				c.Set("user_id", tt.userID)
				c.Next()
			})
			router.POST("/invitations/:token/accept", AcceptInvitation)

			req := httptest.NewRequest("POST", fmt.Sprintf("/invitations/%s/accept", tt.token), nil)
			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)

			assert.Equal(t, tt.expectedStatus, w.Code)

			var response map[string]interface{}
			err := json.Unmarshal(w.Body.Bytes(), &response)
			require.NoError(t, err)

			if tt.expectedError != "" {
				assert.Equal(t, tt.expectedError, response["error"])
			} else {
				assert.Equal(t, "Invitation accepted successfully", response["message"])
			}
		})
	}
}

func TestGetOrganizationStatistics(t *testing.T) {
	_, cleanup := setupOrganizationTest(t)
	defer cleanup()

	// Create test users
	owner := createTestUserForOrg(t, "owner", "owner@example.com", models.RoleUser)
	member := createTestUserForOrg(t, "member", "member@example.com", models.RoleUser)
	nonMember := createTestUserForOrg(t, "nonmember", "nonmember@example.com", models.RoleUser)

	// Create test organization
	org := createTestOrganization(t, "testorg", "Test Organization", owner.ID)

	// Add member to organization
	err := organizationService.AddMember(org.ID, member.ID, models.OrgRoleDeveloper, owner.ID)
	require.NoError(t, err)

	tests := []struct {
		name           string
		userID         int
		orgID          int
		expectedStatus int
		expectedError  string
	}{
		{
			name:           "owner can view statistics",
			userID:         owner.ID,
			orgID:          org.ID,
			expectedStatus: http.StatusOK,
		},
		{
			name:           "member can view statistics",
			userID:         member.ID,
			orgID:          org.ID,
			expectedStatus: http.StatusOK,
		},
		{
			name:           "non-member cannot view statistics",
			userID:         nonMember.ID,
			orgID:          org.ID,
			expectedStatus: http.StatusForbidden,
			expectedError:  "forbidden",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			gin.SetMode(gin.TestMode)
			router := gin.New()
			router.Use(func(c *gin.Context) {
				c.Set("user_id", tt.userID)
				c.Next()
			})
			router.GET("/organizations/:id/statistics", GetOrganizationStatistics)

			req := httptest.NewRequest("GET", fmt.Sprintf("/organizations/%d/statistics", tt.orgID), nil)
			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)

			assert.Equal(t, tt.expectedStatus, w.Code)

			var response map[string]interface{}
			err := json.Unmarshal(w.Body.Bytes(), &response)
			require.NoError(t, err)

			if tt.expectedError != "" {
				assert.Equal(t, tt.expectedError, response["error"])
			} else {
				assert.NotNil(t, response["statistics"])
				stats := response["statistics"].(map[string]interface{})
				assert.Contains(t, stats, "total_members")
				assert.Contains(t, stats, "members_by_role")
			}
		})
	}
}

func TestListMembers(t *testing.T) {
	_, cleanup := setupOrganizationTest(t)
	defer cleanup()

	// Create test users
	owner := createTestUserForOrg(t, "owner", "owner@example.com", models.RoleUser)
	member := createTestUserForOrg(t, "member", "member@example.com", models.RoleUser)
	nonMember := createTestUserForOrg(t, "nonmember", "nonmember@example.com", models.RoleUser)

	// Create test organization
	org := createTestOrganization(t, "testorg", "Test Organization", owner.ID)

	// Add member to organization
	err := organizationService.AddMember(org.ID, member.ID, models.OrgRoleDeveloper, owner.ID)
	require.NoError(t, err)

	tests := []struct {
		name           string
		userID         int
		orgID          int
		expectedStatus int
		expectedError  string
		expectedCount  int
	}{
		{
			name:           "owner can list members",
			userID:         owner.ID,
			orgID:          org.ID,
			expectedStatus: http.StatusOK,
			expectedCount:  2, // owner + member
		},
		{
			name:           "member can list members",
			userID:         member.ID,
			orgID:          org.ID,
			expectedStatus: http.StatusOK,
			expectedCount:  2,
		},
		{
			name:           "non-member cannot list members",
			userID:         nonMember.ID,
			orgID:          org.ID,
			expectedStatus: http.StatusForbidden,
			expectedError:  "forbidden",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			gin.SetMode(gin.TestMode)
			router := gin.New()
			router.Use(func(c *gin.Context) {
				c.Set("user_id", tt.userID)
				c.Next()
			})
			router.GET("/organizations/:id/members", ListMembers)

			req := httptest.NewRequest("GET", fmt.Sprintf("/organizations/%d/members", tt.orgID), nil)
			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)

			assert.Equal(t, tt.expectedStatus, w.Code)

			var response map[string]interface{}
			err := json.Unmarshal(w.Body.Bytes(), &response)
			require.NoError(t, err)

			if tt.expectedError != "" {
				assert.Equal(t, tt.expectedError, response["error"])
			} else {
				members := response["members"].([]interface{})
				assert.Len(t, members, tt.expectedCount)
			}
		})
	}
}

func TestRemoveMember(t *testing.T) {
	_, cleanup := setupOrganizationTest(t)
	defer cleanup()

	// Create test users
	owner := createTestUserForOrg(t, "owner", "owner@example.com", models.RoleUser)
	member := createTestUserForOrg(t, "member", "member@example.com", models.RoleUser)
	nonOwner := createTestUserForOrg(t, "nonowner", "nonowner@example.com", models.RoleUser)

	// Create test organization
	org := createTestOrganization(t, "testorg", "Test Organization", owner.ID)

	// Add member to organization
	err := organizationService.AddMember(org.ID, member.ID, models.OrgRoleDeveloper, owner.ID)
	require.NoError(t, err)

	tests := []struct {
		name           string
		userID         int
		orgID          int
		memberID       int
		expectedStatus int
		expectedError  string
	}{
		{
			name:           "owner can remove member",
			userID:         owner.ID,
			orgID:          org.ID,
			memberID:       member.ID,
			expectedStatus: http.StatusOK,
		},
		{
			name:           "non-owner cannot remove member",
			userID:         nonOwner.ID,
			orgID:          org.ID,
			memberID:       member.ID,
			expectedStatus: http.StatusForbidden,
			expectedError:  "forbidden",
		},
		{
			name:           "cannot remove non-existent member",
			userID:         owner.ID,
			orgID:          org.ID,
			memberID:       99999,
			expectedStatus: http.StatusNotFound,
			expectedError:  "member_not_found",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			gin.SetMode(gin.TestMode)
			router := gin.New()
			router.Use(func(c *gin.Context) {
				c.Set("user_id", tt.userID)
				c.Next()
			})
			router.DELETE("/organizations/:id/members/:user_id", RemoveMember)

			req := httptest.NewRequest("DELETE", fmt.Sprintf("/organizations/%d/members/%d", tt.orgID, tt.memberID), nil)
			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)

			assert.Equal(t, tt.expectedStatus, w.Code)

			var response map[string]interface{}
			err := json.Unmarshal(w.Body.Bytes(), &response)
			require.NoError(t, err)

			if tt.expectedError != "" {
				assert.Equal(t, tt.expectedError, response["error"])
			} else {
				assert.Equal(t, "Member removed successfully", response["message"])
			}
		})
	}
}

func TestUpdateMemberRole(t *testing.T) {
	_, cleanup := setupOrganizationTest(t)
	defer cleanup()

	// Create test users
	owner := createTestUserForOrg(t, "owner", "owner@example.com", models.RoleUser)
	member := createTestUserForOrg(t, "member", "member@example.com", models.RoleUser)

	// Create test organization
	org := createTestOrganization(t, "testorg", "Test Organization", owner.ID)

	// Add member to organization
	err := organizationService.AddMember(org.ID, member.ID, models.OrgRoleDeveloper, owner.ID)
	require.NoError(t, err)

	tests := []struct {
		name           string
		userID         int
		orgID          int
		memberID       int
		requestBody    UpdateMemberRoleRequest
		expectedStatus int
		expectedError  string
	}{
		{
			name:     "owner can update member role",
			userID:   owner.ID,
			orgID:    org.ID,
			memberID: member.ID,
			requestBody: UpdateMemberRoleRequest{
				Role: models.OrgRoleMaintainer,
			},
			expectedStatus: http.StatusOK,
		},
		{
			name:     "member cannot update roles",
			userID:   member.ID,
			orgID:    org.ID,
			memberID: owner.ID,
			requestBody: UpdateMemberRoleRequest{
				Role: models.OrgRoleDeveloper,
			},
			expectedStatus: http.StatusForbidden,
			expectedError:  "forbidden",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			gin.SetMode(gin.TestMode)
			router := gin.New()
			router.Use(func(c *gin.Context) {
				c.Set("user_id", tt.userID)
				c.Next()
			})
			router.PUT("/organizations/:id/members/:user_id/role", UpdateMemberRole)

			body, _ := json.Marshal(tt.requestBody)
			req := httptest.NewRequest("PUT", fmt.Sprintf("/organizations/%d/members/%d/role", tt.orgID, tt.memberID), bytes.NewBuffer(body))
			req.Header.Set("Content-Type", "application/json")
			
			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)

			assert.Equal(t, tt.expectedStatus, w.Code)

			var response map[string]interface{}
			err := json.Unmarshal(w.Body.Bytes(), &response)
			require.NoError(t, err)

			if tt.expectedError != "" {
				assert.Equal(t, tt.expectedError, response["error"])
			} else {
				assert.Equal(t, "Member role updated successfully", response["message"])
			}
		})
	}
}

func TestDeleteOrganization(t *testing.T) {
	_, cleanup := setupOrganizationTest(t)
	defer cleanup()

	// Create test users
	owner := createTestUserForOrg(t, "owner", "owner@example.com", models.RoleUser)
	member := createTestUserForOrg(t, "member", "member@example.com", models.RoleUser)

	// Create test organization
	org := createTestOrganization(t, "testorg", "Test Organization", owner.ID)

	// Add member to organization
	err := organizationService.AddMember(org.ID, member.ID, models.OrgRoleDeveloper, owner.ID)
	require.NoError(t, err)

	tests := []struct {
		name           string
		userID         int
		orgID          int
		expectedStatus int
		expectedError  string
	}{
		{
			name:           "owner can delete organization",
			userID:         owner.ID,
			orgID:          org.ID,
			expectedStatus: http.StatusOK,
		},
		{
			name:           "member cannot delete organization",
			userID:         member.ID,
			orgID:          org.ID,
			expectedStatus: http.StatusForbidden,
			expectedError:  "forbidden",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			gin.SetMode(gin.TestMode)
			router := gin.New()
			router.Use(func(c *gin.Context) {
				c.Set("user_id", tt.userID)
				c.Next()
			})
			router.DELETE("/organizations/:id", DeleteOrganization)

			req := httptest.NewRequest("DELETE", fmt.Sprintf("/organizations/%d", tt.orgID), nil)
			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)

			assert.Equal(t, tt.expectedStatus, w.Code)

			var response map[string]interface{}
			err := json.Unmarshal(w.Body.Bytes(), &response)
			require.NoError(t, err)

			if tt.expectedError != "" {
				assert.Equal(t, tt.expectedError, response["error"])
			} else {
				assert.Equal(t, "Organization deleted successfully", response["message"])
			}
		})
	}
}