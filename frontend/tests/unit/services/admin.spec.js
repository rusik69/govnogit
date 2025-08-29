import adminService from '@/services/admin'
import api from '@/services/api'

// Mock the API service
jest.mock('@/services/api')

describe('adminService', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('Dashboard and Statistics', () => {
    it('gets system stats', async () => {
      const mockStats = {
        totalUsers: 100,
        totalOrganizations: 20,
        totalRepositories: 200,
        systemHealth: 'Good'
      }
      api.get.mockResolvedValue({ data: mockStats })

      const result = await adminService.getSystemStats()

      expect(api.get).toHaveBeenCalledWith('/admin/stats')
      expect(result).toEqual(mockStats)
    })

    it('gets recent activity', async () => {
      const mockActivity = [
        { id: 1, type: 'user_created', description: 'User created' }
      ]
      api.get.mockResolvedValue({ data: mockActivity })

      const result = await adminService.getRecentActivity()

      expect(api.get).toHaveBeenCalledWith('/admin/activity')
      expect(result).toEqual(mockActivity)
    })

    it('gets system alerts', async () => {
      const mockAlerts = [
        { id: 1, severity: 'warning', title: 'Test Alert' }
      ]
      api.get.mockResolvedValue({ data: mockAlerts })

      const result = await adminService.getSystemAlerts()

      expect(api.get).toHaveBeenCalledWith('/admin/alerts')
      expect(result).toEqual(mockAlerts)
    })

    it('dismisses alert', async () => {
      api.delete.mockResolvedValue({ data: {} })

      await adminService.dismissAlert(1)

      expect(api.delete).toHaveBeenCalledWith('/admin/alerts/1')
    })
  })

  describe('User Management', () => {
    it('gets users with parameters', async () => {
      const mockUsers = {
        users: [{ id: 1, username: 'test' }],
        total_pages: 1,
        total_count: 1
      }
      const params = { page: 1, search: 'test' }
      api.get.mockResolvedValue({ data: mockUsers })

      const result = await adminService.getUsers(params)

      expect(api.get).toHaveBeenCalledWith('/admin/users', { params })
      expect(result).toEqual(mockUsers)
    })

    it('creates user', async () => {
      const userData = {
        username: 'newuser',
        email: 'new@example.com',
        password: 'password123'
      }
      const mockResponse = { id: 1 }
      api.post.mockResolvedValue({ data: mockResponse })

      const result = await adminService.createUser(userData)

      expect(api.post).toHaveBeenCalledWith('/admin/users', userData)
      expect(result).toEqual(mockResponse)
    })

    it('updates user', async () => {
      const userData = { email: 'updated@example.com' }
      api.put.mockResolvedValue({ data: {} })

      await adminService.updateUser(1, userData)

      expect(api.put).toHaveBeenCalledWith('/admin/users/1', userData)
    })

    it('deletes user', async () => {
      api.delete.mockResolvedValue({ data: {} })

      await adminService.deleteUser(1)

      expect(api.delete).toHaveBeenCalledWith('/admin/users/1')
    })

    it('updates user status', async () => {
      api.patch.mockResolvedValue({ data: {} })

      await adminService.updateUserStatus(1, false)

      expect(api.patch).toHaveBeenCalledWith('/admin/users/1/status', { is_active: false })
    })
  })

  describe('Organization Management', () => {
    it('gets organizations with parameters', async () => {
      const mockOrgs = {
        organizations: [{ id: 1, name: 'test-org' }],
        total_pages: 1
      }
      const params = { page: 1, search: 'test' }
      api.get.mockResolvedValue({ data: mockOrgs })

      const result = await adminService.getOrganizations(params)

      expect(api.get).toHaveBeenCalledWith('/admin/organizations', { params })
      expect(result).toEqual(mockOrgs)
    })

    it('gets organization stats', async () => {
      const mockStats = {
        totalOrganizations: 50,
        totalMembers: 200,
        growth: 10
      }
      api.get.mockResolvedValue({ data: mockStats })

      const result = await adminService.getOrganizationStats()

      expect(api.get).toHaveBeenCalledWith('/admin/organizations/stats')
      expect(result).toEqual(mockStats)
    })

    it('gets organization members', async () => {
      const mockMembers = [
        { id: 1, username: 'member1', role: 'admin' }
      ]
      api.get.mockResolvedValue({ data: mockMembers })

      const result = await adminService.getOrganizationMembers(1)

      expect(api.get).toHaveBeenCalledWith('/admin/organizations/1/members')
      expect(result).toEqual(mockMembers)
    })

    it('gets organization repositories', async () => {
      const mockRepos = [
        { id: 1, name: 'repo1', visibility: 'public' }
      ]
      api.get.mockResolvedValue({ data: mockRepos })

      const result = await adminService.getOrganizationRepositories(1)

      expect(api.get).toHaveBeenCalledWith('/admin/organizations/1/repositories')
      expect(result).toEqual(mockRepos)
    })

    it('deletes organization', async () => {
      api.delete.mockResolvedValue({ data: {} })

      await adminService.deleteOrganization(1)

      expect(api.delete).toHaveBeenCalledWith('/admin/organizations/1')
    })
  })

  describe('System Settings', () => {
    it('gets system settings', async () => {
      const mockSettings = {
        general: { site_name: 'Test Site' },
        security: { session_timeout: 60 }
      }
      api.get.mockResolvedValue({ data: mockSettings })

      const result = await adminService.getSystemSettings()

      expect(api.get).toHaveBeenCalledWith('/admin/settings')
      expect(result).toEqual(mockSettings)
    })

    it('updates system settings', async () => {
      const settings = { site_name: 'New Site Name' }
      api.put.mockResolvedValue({ data: {} })

      await adminService.updateSystemSettings('general', settings)

      expect(api.put).toHaveBeenCalledWith('/admin/settings/general', settings)
    })

    it('tests email settings', async () => {
      const emailSettings = {
        smtp_host: 'smtp.example.com',
        smtp_port: 587
      }
      api.post.mockResolvedValue({ data: {} })

      await adminService.testEmailSettings(emailSettings)

      expect(api.post).toHaveBeenCalledWith('/admin/settings/email/test', emailSettings)
    })
  })

  describe('Backup Management', () => {
    it('gets backups', async () => {
      const mockBackups = [
        { id: 1, filename: 'backup-2024-01-15.sql', size: 1024 }
      ]
      api.get.mockResolvedValue({ data: mockBackups })

      const result = await adminService.getBackups()

      expect(api.get).toHaveBeenCalledWith('/admin/backups')
      expect(result).toEqual(mockBackups)
    })

    it('creates backup', async () => {
      api.post.mockResolvedValue({ data: {} })

      await adminService.createBackup()

      expect(api.post).toHaveBeenCalledWith('/admin/backups')
    })

    it('downloads backup', async () => {
      const mockBlob = new Blob(['backup data'])
      api.get.mockResolvedValue({ data: mockBlob })

      const result = await adminService.downloadBackup(1)

      expect(api.get).toHaveBeenCalledWith('/admin/backups/1/download', {
        responseType: 'blob'
      })
      expect(result).toEqual(mockBlob)
    })

    it('deletes backup', async () => {
      api.delete.mockResolvedValue({ data: {} })

      await adminService.deleteBackup(1)

      expect(api.delete).toHaveBeenCalledWith('/admin/backups/1')
    })
  })

  describe('System Maintenance', () => {
    it('clears cache', async () => {
      api.post.mockResolvedValue({ data: {} })

      await adminService.clearCache()

      expect(api.post).toHaveBeenCalledWith('/admin/maintenance/clear-cache')
    })

    it('optimizes database', async () => {
      api.post.mockResolvedValue({ data: {} })

      await adminService.optimizeDatabase()

      expect(api.post).toHaveBeenCalledWith('/admin/maintenance/optimize-database')
    })

    it('cleans up logs', async () => {
      api.post.mockResolvedValue({ data: {} })

      await adminService.cleanupLogs()

      expect(api.post).toHaveBeenCalledWith('/admin/maintenance/cleanup-logs')
    })
  })

  describe('Audit Logs', () => {
    it('gets audit logs with parameters', async () => {
      const mockLogs = {
        logs: [{ id: 1, action: 'user_login', timestamp: '2024-01-15T10:00:00Z' }],
        total_pages: 1
      }
      const params = { page: 1, event_type: 'authentication' }
      api.get.mockResolvedValue({ data: mockLogs })

      const result = await adminService.getAuditLogs(params)

      expect(api.get).toHaveBeenCalledWith('/admin/audit-logs', { params })
      expect(result).toEqual(mockLogs)
    })

    it('exports audit logs', async () => {
      const mockBlob = new Blob(['log data'])
      const params = { event_type: 'security' }
      api.get.mockResolvedValue({ data: mockBlob })

      const result = await adminService.exportAuditLogs(params)

      expect(api.get).toHaveBeenCalledWith('/admin/audit-logs/export', {
        params,
        responseType: 'blob'
      })
      expect(result).toEqual(mockBlob)
    })
  })

  describe('Security Monitoring', () => {
    it('gets security alerts', async () => {
      const mockAlerts = [
        { id: 1, severity: 'critical', title: 'Security Alert' }
      ]
      api.get.mockResolvedValue({ data: mockAlerts })

      const result = await adminService.getSecurityAlerts()

      expect(api.get).toHaveBeenCalledWith('/admin/security/alerts')
      expect(result).toEqual(mockAlerts)
    })

    it('dismisses security alert', async () => {
      api.delete.mockResolvedValue({ data: {} })

      await adminService.dismissSecurityAlert(1)

      expect(api.delete).toHaveBeenCalledWith('/admin/security/alerts/1')
    })
  })

  describe('System Health', () => {
    it('gets system health', async () => {
      const mockHealth = {
        status: 'healthy',
        uptime: 86400,
        memory_usage: 75
      }
      api.get.mockResolvedValue({ data: mockHealth })

      const result = await adminService.getSystemHealth()

      expect(api.get).toHaveBeenCalledWith('/admin/health')
      expect(result).toEqual(mockHealth)
    })

    it('gets system metrics', async () => {
      const mockMetrics = {
        cpu_usage: 45,
        memory_usage: 60,
        disk_usage: 30
      }
      api.get.mockResolvedValue({ data: mockMetrics })

      const result = await adminService.getSystemMetrics()

      expect(api.get).toHaveBeenCalledWith('/admin/metrics')
      expect(result).toEqual(mockMetrics)
    })
  })

  describe('Error Handling', () => {
    it('handles API errors', async () => {
      const error = new Error('Network Error')
      api.get.mockRejectedValue(error)

      await expect(adminService.getSystemStats()).rejects.toThrow('Network Error')
    })

    it('handles empty parameters', async () => {
      api.get.mockResolvedValue({ data: [] })

      await adminService.getUsers()

      expect(api.get).toHaveBeenCalledWith('/admin/users', { params: {} })
    })
  })
})
