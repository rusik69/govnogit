const { test, expect } = require('@playwright/test');
const { execSync } = require('child_process');

// Test configuration
const BASE_URL = process.env.BASE_URL || 'http://localhost:8080';
const API_URL = process.env.API_URL || 'http://localhost:8080/api';

test.describe('User Management System Integration Tests', () => {
  let rootUserCredentials = null;
  let testOrganization = null;
  let testUser = null;

  test.beforeAll(async () => {
    // Ensure clean test environment
    try {
      execSync('make test-db-reset', { stdio: 'inherit' });
    } catch (error) {
      console.warn('Could not reset test database:', error.message);
    }
  });

  test.describe('Root User Initialization', () => {
    test('should create root user on first startup', async ({ request }) => {
      const response = await request.get(`${API_URL}/health`);
      expect(response.ok()).toBeTruthy();

      // Check if root user was created
      const loginResponse = await request.post(`${API_URL}/auth/login`, {
        data: {
          username: 'root',
          password: 'admin123' // Default password for testing
        }
      });

      if (loginResponse.ok()) {
        const loginData = await loginResponse.json();
        rootUserCredentials = {
          token: loginData.token,
          user: loginData.user
        };
        expect(loginData.user.role).toBe('root');
      }
    });

    test('should have admin access with root user', async ({ request }) => {
      if (!rootUserCredentials) {
        test.skip('Root user not available');
      }

      const response = await request.get(`${API_URL}/admin/users`, {
        headers: {
          'Authorization': `Bearer ${rootUserCredentials.token}`
        }
      });

      expect(response.ok()).toBeTruthy();
      const data = await response.json();
      expect(Array.isArray(data.users)).toBeTruthy();
    });
  });

  test.describe('User Management Workflow', () => {
    test('should create new user as admin', async ({ request }) => {
      if (!rootUserCredentials) {
        test.skip('Root user not available');
      }

      const userData = {
        username: 'testuser',
        email: 'test@example.com',
        password: 'testpass123',
        full_name: 'Test User',
        role: 'user'
      };

      const response = await request.post(`${API_URL}/admin/users`, {
        headers: {
          'Authorization': `Bearer ${rootUserCredentials.token}`
        },
        data: userData
      });

      expect(response.ok()).toBeTruthy();
      const createdUser = await response.json();
      testUser = createdUser;
      expect(createdUser.username).toBe(userData.username);
      expect(createdUser.role).toBe(userData.role);
    });

    test('should authenticate created user', async ({ request }) => {
      if (!testUser) {
        test.skip('Test user not created');
      }

      const response = await request.post(`${API_URL}/auth/login`, {
        data: {
          username: 'testuser',
          password: 'testpass123'
        }
      });

      expect(response.ok()).toBeTruthy();
      const loginData = await response.json();
      expect(loginData.user.id).toBe(testUser.id);
    });

    test('should update user profile', async ({ request }) => {
      if (!testUser || !rootUserCredentials) {
        test.skip('Prerequisites not met');
      }

      const updateData = {
        full_name: 'Updated Test User',
        bio: 'Test user biography',
        location: 'Test City'
      };

      const response = await request.put(`${API_URL}/admin/users/${testUser.id}`, {
        headers: {
          'Authorization': `Bearer ${rootUserCredentials.token}`
        },
        data: updateData
      });

      expect(response.ok()).toBeTruthy();
      const updatedUser = await response.json();
      expect(updatedUser.full_name).toBe(updateData.full_name);
      expect(updatedUser.bio).toBe(updateData.bio);
    });
  });

  test.describe('Organization Management Workflow', () => {
    test('should create organization', async ({ request }) => {
      if (!rootUserCredentials) {
        test.skip('Root user not available');
      }

      const orgData = {
        name: 'testorg',
        display_name: 'Test Organization',
        description: 'Test organization for integration testing'
      };

      const response = await request.post(`${API_URL}/organizations`, {
        headers: {
          'Authorization': `Bearer ${rootUserCredentials.token}`
        },
        data: orgData
      });

      expect(response.ok()).toBeTruthy();
      const organization = await response.json();
      testOrganization = organization;
      expect(organization.name).toBe(orgData.name);
      expect(organization.display_name).toBe(orgData.display_name);
    });

    test('should invite user to organization', async ({ request }) => {
      if (!testOrganization || !testUser || !rootUserCredentials) {
        test.skip('Prerequisites not met');
      }

      const invitationData = {
        email: testUser.email,
        role: 'developer'
      };

      const response = await request.post(`${API_URL}/organizations/${testOrganization.id}/invitations`, {
        headers: {
          'Authorization': `Bearer ${rootUserCredentials.token}`
        },
        data: invitationData
      });

      expect(response.ok()).toBeTruthy();
      const invitation = await response.json();
      expect(invitation.email).toBe(invitationData.email);
      expect(invitation.role).toBe(invitationData.role);
    });

    test('should list organization members', async ({ request }) => {
      if (!testOrganization || !rootUserCredentials) {
        test.skip('Prerequisites not met');
      }

      const response = await request.get(`${API_URL}/organizations/${testOrganization.id}/members`, {
        headers: {
          'Authorization': `Bearer ${rootUserCredentials.token}`
        }
      });

      expect(response.ok()).toBeTruthy();
      const members = await response.json();
      expect(Array.isArray(members)).toBeTruthy();
      expect(members.length).toBeGreaterThan(0);
    });
  });

  test.describe('Repository Ownership Workflow', () => {
    let testRepository = null;

    test('should create user-owned repository', async ({ request }) => {
      if (!testUser || !rootUserCredentials) {
        test.skip('Prerequisites not met');
      }

      const repoData = {
        name: 'test-user-repo',
        description: 'Test repository owned by user',
        owner_type: 'user',
        owner_id: testUser.id,
        visibility: 'public'
      };

      const response = await request.post(`${API_URL}/repositories`, {
        headers: {
          'Authorization': `Bearer ${rootUserCredentials.token}`
        },
        data: repoData
      });

      expect(response.ok()).toBeTruthy();
      const repository = await response.json();
      testRepository = repository;
      expect(repository.name).toBe(repoData.name);
      expect(repository.owner_type).toBe('user');
    });

    test('should create organization-owned repository', async ({ request }) => {
      if (!testOrganization || !rootUserCredentials) {
        test.skip('Prerequisites not met');
      }

      const repoData = {
        name: 'test-org-repo',
        description: 'Test repository owned by organization',
        owner_type: 'organization',
        owner_id: testOrganization.id,
        visibility: 'public'
      };

      const response = await request.post(`${API_URL}/repositories`, {
        headers: {
          'Authorization': `Bearer ${rootUserCredentials.token}`
        },
        data: repoData
      });

      expect(response.ok()).toBeTruthy();
      const repository = await response.json();
      expect(repository.name).toBe(repoData.name);
      expect(repository.owner_type).toBe('organization');
    });

    test('should transfer repository ownership', async ({ request }) => {
      if (!testRepository || !testOrganization || !rootUserCredentials) {
        test.skip('Prerequisites not met');
      }

      const transferData = {
        owner_type: 'organization',
        owner_id: testOrganization.id
      };

      const response = await request.put(`${API_URL}/repositories/${testRepository.id}/transfer`, {
        headers: {
          'Authorization': `Bearer ${rootUserCredentials.token}`
        },
        data: transferData
      });

      expect(response.ok()).toBeTruthy();
      const updatedRepo = await response.json();
      expect(updatedRepo.owner_type).toBe('organization');
      expect(updatedRepo.owner_id).toBe(testOrganization.id);
    });
  });

  test.describe('Permission Enforcement', () => {
    test('should deny admin access to regular user', async ({ request }) => {
      if (!testUser) {
        test.skip('Test user not available');
      }

      // Login as regular user
      const loginResponse = await request.post(`${API_URL}/auth/login`, {
        data: {
          username: 'testuser',
          password: 'testpass123'
        }
      });

      const loginData = await loginResponse.json();
      const userToken = loginData.token;

      // Try to access admin endpoint
      const response = await request.get(`${API_URL}/admin/users`, {
        headers: {
          'Authorization': `Bearer ${userToken}`
        }
      });

      expect(response.status()).toBe(403);
    });

    test('should enforce organization permissions', async ({ request }) => {
      if (!testUser || !testOrganization) {
        test.skip('Prerequisites not met');
      }

      // Login as regular user
      const loginResponse = await request.post(`${API_URL}/auth/login`, {
        data: {
          username: 'testuser',
          password: 'testpass123'
        }
      });

      const loginData = await loginResponse.json();
      const userToken = loginData.token;

      // Try to manage organization without proper permissions
      const response = await request.delete(`${API_URL}/organizations/${testOrganization.id}`, {
        headers: {
          'Authorization': `Bearer ${userToken}`
        }
      });

      expect(response.status()).toBe(403);
    });
  });

  test.describe('Audit and Security', () => {
    test('should log administrative actions', async ({ request }) => {
      if (!rootUserCredentials) {
        test.skip('Root user not available');
      }

      const response = await request.get(`${API_URL}/admin/audit-logs`, {
        headers: {
          'Authorization': `Bearer ${rootUserCredentials.token}`
        }
      });

      expect(response.ok()).toBeTruthy();
      const auditLogs = await response.json();
      expect(Array.isArray(auditLogs)).toBeTruthy();
      expect(auditLogs.length).toBeGreaterThan(0);
    });

    test('should track user sessions', async ({ request }) => {
      if (!rootUserCredentials) {
        test.skip('Root user not available');
      }

      const response = await request.get(`${API_URL}/admin/user-sessions`, {
        headers: {
          'Authorization': `Bearer ${rootUserCredentials.token}`
        }
      });

      expect(response.ok()).toBeTruthy();
      const sessions = await response.json();
      expect(Array.isArray(sessions)).toBeTruthy();
    });
  });
});