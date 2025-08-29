const { test, expect } = require('@playwright/test');
const { execSync } = require('child_process');

// Test configuration
const BASE_URL = process.env.BASE_URL || 'http://localhost:8080';
const API_URL = process.env.API_URL || 'http://localhost:8080/api';

test.describe('Admin Dashboard Functionality Tests', () => {
  let rootToken = null;
  let adminToken = null;
  let testData = {
    users: [],
    organizations: [],
    repositories: []
  };

  test.beforeAll(async ({ request }) => {
    // Setup test environment
    try {
      execSync('make test-db-reset', { stdio: 'inherit' });
      await new Promise(resolve => setTimeout(resolve, 2000));
    } catch (error) {
      console.warn('Could not reset test database:', error.message);
    }

    // Login as root
    const rootLogin = await request.post(`${API_URL}/auth/login`, {
      data: {
        username: 'root',
        password: 'admin123'
      }
    });

    if (rootLogin.ok()) {
      const rootData = await rootLogin.json();
      rootToken = rootData.token;

      // Create admin user
      const adminResponse = await request.post(`${API_URL}/admin/users`, {
        headers: {
          'Authorization': `Bearer ${rootToken}`
        },
        data: {
          username: 'admin',
          email: 'admin@example.com',
          password: 'admin123',
          role: 'admin'
        }
      });

      if (adminResponse.ok()) {
        const adminLogin = await request.post(`${API_URL}/auth/login`, {
          data: {
            username: 'admin',
            password: 'admin123'
          }
        });

        if (adminLogin.ok()) {
          const adminData = await adminLogin.json();
          adminToken = adminData.token;
        }
      }

      // Create test data
      await createTestData(request);
    }
  });

  async function createTestData(request) {
    if (!rootToken) return;

    // Create test users with various roles and activity
    const users = [
      {
        username: 'developer1',
        email: 'dev1@example.com',
        password: 'dev123',
        full_name: 'Lead Developer',
        role: 'user'
      },
      {
        username: 'developer2',
        email: 'dev2@example.com',
        password: 'dev123',
        full_name: 'Senior Developer',
        role: 'user'
      },
      {
        username: 'manager1',
        email: 'mgr1@example.com',
        password: 'mgr123',
        full_name: 'Engineering Manager',
        role: 'user'
      },
      {
        username: 'external1',
        email: 'ext1@example.com',
        password: 'ext123',
        full_name: 'External Contractor',
        role: 'user'
      }
    ];

    for (const userData of users) {
      const response = await request.post(`${API_URL}/admin/users`, {
        headers: {
          'Authorization': `Bearer ${rootToken}`
        },
        data: userData
      });

      if (response.ok()) {
        const user = await response.json();
        testData.users.push(user);
      }
    }

    // Create test organizations
    const organizations = [
      {
        name: 'engineering',
        display_name: 'Engineering Team',
        description: 'Main engineering organization'
      },
      {
        name: 'research',
        display_name: 'Research Division',
        description: 'R&D organization'
      }
    ];

    for (const orgData of organizations) {
      const response = await request.post(`${API_URL}/organizations`, {
        headers: {
          'Authorization': `Bearer ${rootToken}`
        },
        data: orgData
      });

      if (response.ok()) {
        const org = await response.json();
        testData.organizations.push(org);
      }
    }

    // Create test repositories
    const repositories = [
      {
        name: 'backend-service',
        description: 'Main backend service',
        owner_type: 'organization',
        owner_id: testData.organizations[0]?.id,
        visibility: 'private'
      },
      {
        name: 'frontend-app',
        description: 'Frontend application',
        owner_type: 'user',
        owner_id: testData.users[0]?.id,
        visibility: 'public'
      }
    ];

    for (const repoData of repositories) {
      if (repoData.owner_id) {
        const response = await request.post(`${API_URL}/repositories`, {
          headers: {
            'Authorization': `Bearer ${rootToken}`
          },
          data: repoData
        });

        if (response.ok()) {
          const repo = await response.json();
          testData.repositories.push(repo);
        }
      }
    }
  }

  test.describe('Dashboard Overview and Statistics', () => {
    test('should provide comprehensive system statistics', async ({ request }) => {
      if (!adminToken) {
        test.skip('Admin token not available');
      }

      const response = await request.get(`${API_URL}/admin/statistics`, {
        headers: {
          'Authorization': `Bearer ${adminToken}`
        }
      });

      expect(response.ok()).toBeTruthy();
      const stats = await response.json();

      // Verify structure and data
      expect(stats).toHaveProperty('users');
      expect(stats).toHaveProperty('organizations');
      expect(stats).toHaveProperty('repositories');
      expect(stats).toHaveProperty('storage');
      expect(stats).toHaveProperty('activity');

      // User statistics
      expect(stats.users).toHaveProperty('total');
      expect(stats.users).toHaveProperty('active');
      expect(stats.users).toHaveProperty('by_role');
      expect(stats.users.total).toBeGreaterThan(0);

      // Organization statistics
      expect(stats.organizations).toHaveProperty('total');
      expect(stats.organizations).toHaveProperty('active');
      expect(stats.organizations.total).toBeGreaterThanOrEqual(0);

      // Repository statistics
      expect(stats.repositories).toHaveProperty('total');
      expect(stats.repositories).toHaveProperty('by_visibility');
      expect(stats.repositories).toHaveProperty('by_language');
      expect(stats.repositories.total).toBeGreaterThanOrEqual(0);

      // Storage statistics
      expect(stats.storage).toHaveProperty('used');
      expect(stats.storage).toHaveProperty('available');
      expect(typeof stats.storage.used).toBe('number');

      // Activity statistics
      expect(stats.activity).toHaveProperty('last_24h');
      expect(stats.activity).toHaveProperty('last_7d');
      expect(stats.activity).toHaveProperty('last_30d');
    });

    test('should provide dashboard summary data', async ({ request }) => {
      if (!adminToken) {
        test.skip('Admin token not available');
      }

      const response = await request.get(`${API_URL}/admin/dashboard`, {
        headers: {
          'Authorization': `Bearer ${adminToken}`
        }
      });

      expect(response.ok()).toBeTruthy();
      const dashboard = await response.json();

      // Recent activity
      expect(dashboard).toHaveProperty('recent_users');
      expect(dashboard).toHaveProperty('recent_organizations');
      expect(dashboard).toHaveProperty('recent_repositories');
      expect(dashboard).toHaveProperty('system_alerts');
      expect(dashboard).toHaveProperty('quick_stats');

      // Verify data structure
      expect(Array.isArray(dashboard.recent_users)).toBe(true);
      expect(Array.isArray(dashboard.recent_organizations)).toBe(true);
      expect(Array.isArray(dashboard.recent_repositories)).toBe(true);
      expect(Array.isArray(dashboard.system_alerts)).toBe(true);
    });

    test('should provide system health metrics', async ({ request }) => {
      if (!adminToken) {
        test.skip('Admin token not available');
      }

      const response = await request.get(`${API_URL}/admin/health`, {
        headers: {
          'Authorization': `Bearer ${adminToken}`
        }
      });

      expect(response.ok()).toBeTruthy();
      const health = await response.json();

      // Database health
      expect(health).toHaveProperty('database');
      expect(health.database).toHaveProperty('status');
      expect(health.database).toHaveProperty('connections');
      expect(health.database).toHaveProperty('response_time');

      // System resources
      expect(health).toHaveProperty('memory');
      expect(health.memory).toHaveProperty('used');
      expect(health.memory).toHaveProperty('total');
      expect(health.memory).toHaveProperty('percentage');

      expect(health).toHaveProperty('disk');
      expect(health.disk).toHaveProperty('used');
      expect(health.disk).toHaveProperty('available');
      expect(health.disk).toHaveProperty('percentage');

      // Service status
      expect(health).toHaveProperty('services');
      expect(health.services).toHaveProperty('git');
      expect(health.services).toHaveProperty('auth');
      expect(health.services).toHaveProperty('storage');

      // Performance metrics
      expect(health).toHaveProperty('performance');
      expect(health.performance).toHaveProperty('avg_response_time');
      expect(health.performance).toHaveProperty('requests_per_second');
      expect(health.performance).toHaveProperty('error_rate');
    });
  });

  test.describe('User Management Dashboard', () => {
    test('should list users with filtering and pagination', async ({ request }) => {
      if (!adminToken) {
        test.skip('Admin token not available');
      }

      // Test basic listing
      const listResponse = await request.get(`${API_URL}/admin/users?limit=10&offset=0`, {
        headers: {
          'Authorization': `Bearer ${adminToken}`
        }
      });

      expect(listResponse.ok()).toBeTruthy();
      const userList = await listResponse.json();

      expect(userList).toHaveProperty('users');
      expect(userList).toHaveProperty('total');
      expect(userList).toHaveProperty('pagination');
      expect(Array.isArray(userList.users)).toBe(true);

      // Test role filtering
      const roleFilterResponse = await request.get(`${API_URL}/admin/users?role=user&limit=5`, {
        headers: {
          'Authorization': `Bearer ${adminToken}`
        }
      });

      expect(roleFilterResponse.ok()).toBeTruthy();
      const filteredUsers = await roleFilterResponse.json();
      expect(filteredUsers.users.every(u => u.role === 'user')).toBe(true);

      // Test status filtering
      const statusFilterResponse = await request.get(`${API_URL}/admin/users?status=active`, {
        headers: {
          'Authorization': `Bearer ${adminToken}`
        }
      });

      expect(statusFilterResponse.ok()).toBeTruthy();
      const activeUsers = await statusFilterResponse.json();
      expect(activeUsers.users.every(u => u.status === 'active')).toBe(true);
    });

    test('should provide user activity analytics', async ({ request }) => {
      if (!adminToken) {
        test.skip('Admin token not available');
      }

      const response = await request.get(`${API_URL}/admin/activity/users?period=7d`, {
        headers: {
          'Authorization': `Bearer ${adminToken}`
        }
      });

      expect(response.ok()).toBeTruthy();
      const activity = await response.json();

      expect(activity).toHaveProperty('login_activity');
      expect(activity).toHaveProperty('user_registrations');
      expect(activity).toHaveProperty('active_users_by_day');
      expect(activity).toHaveProperty('top_active_users');

      // Verify data structure
      expect(Array.isArray(activity.login_activity)).toBe(true);
      expect(Array.isArray(activity.user_registrations)).toBe(true);
      expect(Array.isArray(activity.active_users_by_day)).toBe(true);
      expect(Array.isArray(activity.top_active_users)).toBe(true);
    });

    test('should handle bulk user operations', async ({ request }) => {
      if (!adminToken || testData.users.length < 2) {
        test.skip('Prerequisites not met');
      }

      const userIds = testData.users.slice(0, 2).map(u => u.id);

      // Test bulk status update
      const bulkUpdateResponse = await request.post(`${API_URL}/admin/users/bulk`, {
        headers: {
          'Authorization': `Bearer ${adminToken}`
        },
        data: {
          action: 'update_status',
          user_ids: userIds,
          status: 'inactive'
        }
      });

      expect(bulkUpdateResponse.ok()).toBeTruthy();
      const bulkResult = await bulkUpdateResponse.json();
      expect(bulkResult).toHaveProperty('updated_count');
      expect(bulkResult.updated_count).toBe(userIds.length);

      // Verify users are inactive
      for (const userId of userIds) {
        const userResponse = await request.get(`${API_URL}/admin/users/${userId}`, {
          headers: {
            'Authorization': `Bearer ${adminToken}`
          }
        });

        if (userResponse.ok()) {
          const user = await userResponse.json();
          expect(user.status).toBe('inactive');
        }
      }

      // Reactivate users
      await request.post(`${API_URL}/admin/users/bulk`, {
        headers: {
          'Authorization': `Bearer ${adminToken}`
        },
        data: {
          action: 'update_status',
          user_ids: userIds,
          status: 'active'
        }
      });
    });
  });

  test.describe('Organization Oversight Dashboard', () => {
    test('should provide organization overview and metrics', async ({ request }) => {
      if (!adminToken) {
        test.skip('Admin token not available');
      }

      const response = await request.get(`${API_URL}/admin/organizations`, {
        headers: {
          'Authorization': `Bearer ${adminToken}`
        }
      });

      expect(response.ok()).toBeTruthy();
      const orgOverview = await response.json();

      expect(orgOverview).toHaveProperty('organizations');
      expect(orgOverview).toHaveProperty('metrics');
      expect(Array.isArray(orgOverview.organizations)).toBe(true);

      // Organization metrics
      expect(orgOverview.metrics).toHaveProperty('total_organizations');
      expect(orgOverview.metrics).toHaveProperty('total_members');
      expect(orgOverview.metrics).toHaveProperty('avg_members_per_org');
      expect(orgOverview.metrics).toHaveProperty('most_active_orgs');

      // Individual organization data
      if (orgOverview.organizations.length > 0) {
        const org = orgOverview.organizations[0];
        expect(org).toHaveProperty('id');
        expect(org).toHaveProperty('name');
        expect(org).toHaveProperty('member_count');
        expect(org).toHaveProperty('repository_count');
        expect(org).toHaveProperty('created_at');
      }
    });

    test('should track organization activity and growth', async ({ request }) => {
      if (!adminToken) {
        test.skip('Admin token not available');
      }

      const response = await request.get(`${API_URL}/admin/organizations/analytics?period=30d`, {
        headers: {
          'Authorization': `Bearer ${adminToken}`
        }
      });

      expect(response.ok()).toBeTruthy();
      const analytics = await response.json();

      expect(analytics).toHaveProperty('growth_metrics');
      expect(analytics).toHaveProperty('activity_metrics');
      expect(analytics).toHaveProperty('member_distribution');

      // Growth metrics
      expect(analytics.growth_metrics).toHaveProperty('new_organizations');
      expect(analytics.growth_metrics).toHaveProperty('new_members');
      expect(analytics.growth_metrics).toHaveProperty('growth_rate');

      // Activity metrics
      expect(analytics.activity_metrics).toHaveProperty('active_organizations');
      expect(analytics.activity_metrics).toHaveProperty('repository_creation');
      expect(analytics.activity_metrics).toHaveProperty('collaboration_activity');
    });
  });

  test.describe('System Configuration Dashboard', () => {
    test('should display current system configuration', async ({ request }) => {
      if (!rootToken) {
        test.skip('Root token not available');
      }

      const response = await request.get(`${API_URL}/admin/configuration`, {
        headers: {
          'Authorization': `Bearer ${rootToken}`
        }
      });

      expect(response.ok()).toBeTruthy();
      const config = await response.json();

      expect(config).toHaveProperty('system');
      expect(config).toHaveProperty('security');
      expect(config).toHaveProperty('features');
      expect(config).toHaveProperty('limits');

      // System configuration
      expect(config.system).toHaveProperty('version');
      expect(config.system).toHaveProperty('environment');
      expect(config.system).toHaveProperty('database_type');

      // Security configuration
      expect(config.security).toHaveProperty('password_policy');
      expect(config.security).toHaveProperty('session_timeout');
      expect(config.security).toHaveProperty('two_factor_required');

      // Feature flags
      expect(config.features).toHaveProperty('user_registration');
      expect(config.features).toHaveProperty('organization_creation');
      expect(config.features).toHaveProperty('public_repositories');

      // System limits
      expect(config.limits).toHaveProperty('max_users');
      expect(config.limits).toHaveProperty('max_organizations');
      expect(config.limits).toHaveProperty('max_repository_size');
    });

    test('should allow system configuration updates', async ({ request }) => {
      if (!rootToken) {
        test.skip('Root token not available');
      }

      const updateData = {
        features: {
          user_registration: true,
          organization_creation: true
        },
        limits: {
          max_repository_size: 1073741824 // 1GB
        }
      };

      const response = await request.put(`${API_URL}/admin/configuration`, {
        headers: {
          'Authorization': `Bearer ${rootToken}`
        },
        data: updateData
      });

      expect(response.ok()).toBeTruthy();
      const updatedConfig = await response.json();

      expect(updatedConfig.features.user_registration).toBe(true);
      expect(updatedConfig.features.organization_creation).toBe(true);
      expect(updatedConfig.limits.max_repository_size).toBe(1073741824);
    });
  });

  test.describe('Audit and Compliance Dashboard', () => {
    test('should provide comprehensive audit logs', async ({ request }) => {
      if (!adminToken) {
        test.skip('Admin token not available');
      }

      const response = await request.get(`${API_URL}/admin/audit?limit=50&period=7d`, {
        headers: {
          'Authorization': `Bearer ${adminToken}`
        }
      });

      expect(response.ok()).toBeTruthy();
      const auditData = await response.json();

      expect(auditData).toHaveProperty('logs');
      expect(auditData).toHaveProperty('summary');
      expect(auditData).toHaveProperty('filters');
      expect(Array.isArray(auditData.logs)).toBe(true);

      // Audit log structure
      if (auditData.logs.length > 0) {
        const log = auditData.logs[0];
        expect(log).toHaveProperty('id');
        expect(log).toHaveProperty('action');
        expect(log).toHaveProperty('user_id');
        expect(log).toHaveProperty('resource_type');
        expect(log).toHaveProperty('resource_id');
        expect(log).toHaveProperty('timestamp');
        expect(log).toHaveProperty('ip_address');
        expect(log).toHaveProperty('user_agent');
      }

      // Summary statistics
      expect(auditData.summary).toHaveProperty('total_events');
      expect(auditData.summary).toHaveProperty('unique_users');
      expect(auditData.summary).toHaveProperty('event_types');
    });

    test('should filter audit logs by various criteria', async ({ request }) => {
      if (!adminToken) {
        test.skip('Admin token not available');
      }

      // Filter by action type
      const actionResponse = await request.get(`${API_URL}/admin/audit?action=user_created&limit=10`, {
        headers: {
          'Authorization': `Bearer ${adminToken}`
        }
      });

      expect(actionResponse.ok()).toBeTruthy();
      const actionData = await actionResponse.json();
      expect(actionData.logs.every(log => log.action === 'user_created')).toBe(true);

      // Filter by user
      if (testData.users.length > 0) {
        const userResponse = await request.get(`${API_URL}/admin/audit?user_id=${testData.users[0].id}`, {
          headers: {
            'Authorization': `Bearer ${adminToken}`
          }
        });

        expect(userResponse.ok()).toBeTruthy();
        const userData = await userResponse.json();
        expect(userData.logs.every(log => log.user_id === testData.users[0].id)).toBe(true);
      }

      // Filter by date range
      const dateFrom = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const dateTo = new Date().toISOString();
      
      const dateResponse = await request.get(`${API_URL}/admin/audit?from=${dateFrom}&to=${dateTo}`, {
        headers: {
          'Authorization': `Bearer ${adminToken}`
        }
      });

      expect(dateResponse.ok()).toBeTruthy();
    });

    test('should export audit logs for compliance', async ({ request }) => {
      if (!adminToken) {
        test.skip('Admin token not available');
      }

      const response = await request.get(`${API_URL}/admin/audit/export?format=json&period=7d`, {
        headers: {
          'Authorization': `Bearer ${adminToken}`
        }
      });

      expect(response.ok()).toBeTruthy();
      const exportData = await response.json();

      expect(exportData).toHaveProperty('export_info');
      expect(exportData).toHaveProperty('audit_logs');
      expect(Array.isArray(exportData.audit_logs)).toBe(true);

      // Export metadata
      expect(exportData.export_info).toHaveProperty('generated_at');
      expect(exportData.export_info).toHaveProperty('period');
      expect(exportData.export_info).toHaveProperty('total_records');
      expect(exportData.export_info).toHaveProperty('exported_by');
    });
  });

  test.describe('Security Monitoring Dashboard', () => {
    test('should display security alerts and incidents', async ({ request }) => {
      if (!adminToken) {
        test.skip('Admin token not available');
      }

      const response = await request.get(`${API_URL}/admin/security/alerts`, {
        headers: {
          'Authorization': `Bearer ${adminToken}`
        }
      });

      expect(response.ok()).toBeTruthy();
      const securityData = await response.json();

      expect(securityData).toHaveProperty('active_alerts');
      expect(securityData).toHaveProperty('recent_incidents');
      expect(securityData).toHaveProperty('security_metrics');
      expect(Array.isArray(securityData.active_alerts)).toBe(true);
      expect(Array.isArray(securityData.recent_incidents)).toBe(true);

      // Security metrics
      expect(securityData.security_metrics).toHaveProperty('failed_login_attempts');
      expect(securityData.security_metrics).toHaveProperty('suspicious_activities');
      expect(securityData.security_metrics).toHaveProperty('blocked_ips');
    });

    test('should track authentication and authorization events', async ({ request }) => {
      if (!adminToken) {
        test.skip('Admin token not available');
      }

      const response = await request.get(`${API_URL}/admin/security/auth-events?period=24h`, {
        headers: {
          'Authorization': `Bearer ${adminToken}`
        }
      });

      expect(response.ok()).toBeTruthy();
      const authEvents = await response.json();

      expect(authEvents).toHaveProperty('login_attempts');
      expect(authEvents).toHaveProperty('failed_logins');
      expect(authEvents).toHaveProperty('password_changes');
      expect(authEvents).toHaveProperty('permission_changes');

      // Event structure validation
      expect(authEvents.login_attempts).toHaveProperty('successful');
      expect(authEvents.login_attempts).toHaveProperty('failed');
      expect(authEvents.login_attempts).toHaveProperty('by_hour');
    });
  });

  test.describe('Performance Monitoring Dashboard', () => {
    test('should provide system performance metrics', async ({ request }) => {
      if (!adminToken) {
        test.skip('Admin token not available');
      }

      const response = await request.get(`${API_URL}/admin/performance?period=1h`, {
        headers: {
          'Authorization': `Bearer ${adminToken}`
        }
      });

      expect(response.ok()).toBeTruthy();
      const performance = await response.json();

      expect(performance).toHaveProperty('response_times');
      expect(performance).toHaveProperty('throughput');
      expect(performance).toHaveProperty('error_rates');
      expect(performance).toHaveProperty('resource_usage');

      // Response time metrics
      expect(performance.response_times).toHaveProperty('avg');
      expect(performance.response_times).toHaveProperty('p50');
      expect(performance.response_times).toHaveProperty('p95');
      expect(performance.response_times).toHaveProperty('p99');

      // Throughput metrics
      expect(performance.throughput).toHaveProperty('requests_per_second');
      expect(performance.throughput).toHaveProperty('concurrent_users');

      // Error rate metrics
      expect(performance.error_rates).toHaveProperty('total_errors');
      expect(performance.error_rates).toHaveProperty('error_percentage');
      expect(performance.error_rates).toHaveProperty('by_endpoint');
    });
  });

  test.afterAll(async ({ request }) => {
    // Cleanup test data
    console.log('Cleaning up test data...');
    
    if (rootToken) {
      // Clean up test users, organizations, and repositories
      // This is handled by the test database reset
      console.log(`Cleanup completed for:`);
      console.log(`- ${testData.users.length} test users`);
      console.log(`- ${testData.organizations.length} test organizations`);
      console.log(`- ${testData.repositories.length} test repositories`);
    }
  });
});