import api from './api'

const adminService = {
  // Dashboard and Statistics
  async getSystemStats() {
    const response = await api.get('/admin/stats')
    return response.data
  },

  async getRecentActivity() {
    const response = await api.get('/admin/activity')
    return response.data
  },

  async getSystemAlerts() {
    const response = await api.get('/admin/alerts')
    return response.data
  },

  async dismissAlert(alertId) {
    const response = await api.delete(`/admin/alerts/${alertId}`)
    return response.data
  },

  // User Management
  async getUsers(params = {}) {
    const response = await api.get('/admin/users', { params })
    return response.data
  },

  async searchUsers(params = {}) {
    const response = await api.get('/admin/users/search', { params })
    return response.data
  },

  async createUser(userData) {
    const response = await api.post('/admin/users', userData)
    return response.data
  },

  async updateUser(userId, userData) {
    const response = await api.put(`/admin/users/${userId}`, userData)
    return response.data
  },

  async deleteUser(userId) {
    const response = await api.delete(`/admin/users/${userId}`)
    return response.data
  },

  async updateUserStatus(userId, isActive) {
    const response = await api.patch(`/admin/users/${userId}/status`, { is_active: isActive })
    return response.data
  },

  // Organization Management
  async getOrganizations(params = {}) {
    const response = await api.get('/admin/organizations', { params })
    return response.data
  },

  async searchOrganizations(params = {}) {
    const response = await api.get('/admin/organizations/search', { params })
    return response.data
  },

  async getOrganizationStats() {
    const response = await api.get('/admin/organizations/stats')
    return response.data
  },

  async getOrganizationMembers(orgId) {
    const response = await api.get(`/admin/organizations/${orgId}/members`)
    return response.data
  },

  async searchOrganizationMembers(orgId, params = {}) {
    const response = await api.get(`/admin/organizations/${orgId}/members/search`, { params })
    return response.data
  },

  async getOrganizationRepositories(orgId) {
    const response = await api.get(`/admin/organizations/${orgId}/repositories`)
    return response.data
  },

  async deleteOrganization(orgId) {
    const response = await api.delete(`/admin/organizations/${orgId}`)
    return response.data
  },

  // System Settings
  async getSystemSettings() {
    const response = await api.get('/admin/settings')
    return response.data
  },

  async updateSystemSettings(category, settings) {
    const response = await api.put(`/admin/settings/${category}`, settings)
    return response.data
  },

  async testEmailSettings(emailSettings) {
    const response = await api.post('/admin/settings/email/test', emailSettings)
    return response.data
  },

  // Backup Management
  async getBackups() {
    const response = await api.get('/admin/backups')
    return response.data
  },

  async createBackup() {
    const response = await api.post('/admin/backups')
    return response.data
  },

  async downloadBackup(backupId) {
    const response = await api.get(`/admin/backups/${backupId}/download`, {
      responseType: 'blob'
    })
    return response.data
  },

  async deleteBackup(backupId) {
    const response = await api.delete(`/admin/backups/${backupId}`)
    return response.data
  },

  // System Maintenance
  async clearCache() {
    const response = await api.post('/admin/maintenance/clear-cache')
    return response.data
  },

  async optimizeDatabase() {
    const response = await api.post('/admin/maintenance/optimize-database')
    return response.data
  },

  async cleanupLogs() {
    const response = await api.post('/admin/maintenance/cleanup-logs')
    return response.data
  },

  // Audit Logs
  async getAuditLogs(params = {}) {
    const response = await api.get('/admin/audit-logs', { params })
    return response.data
  },

  async exportAuditLogs(params = {}) {
    const response = await api.get('/admin/audit-logs/export', {
      params,
      responseType: 'blob'
    })
    return response.data
  },

  // Security Monitoring
  async getSecurityAlerts() {
    const response = await api.get('/admin/security/alerts')
    return response.data
  },

  async dismissSecurityAlert(alertId) {
    const response = await api.delete(`/admin/security/alerts/${alertId}`)
    return response.data
  },

  async getSecurityDashboard() {
    const response = await api.get('/admin/security/dashboard')
    return response.data
  },

  async getSecurityStatistics(days = 7) {
    const response = await api.get(`/admin/security/statistics?days=${days}`)
    return response.data
  },

  async getUserActivityLogs(userId, params = {}) {
    const response = await api.get(`/admin/users/${userId}/activity`, { params })
    return response.data
  },

  async cleanupOldLogs(retentionDays) {
    const response = await api.post('/admin/audit-logs/cleanup', {
      retention_days: retentionDays
    })
    return response.data
  },

  // System Health
  async getSystemHealth() {
    const response = await api.get('/admin/health')
    return response.data
  },

  async getSystemMetrics() {
    const response = await api.get('/admin/metrics')
    return response.data
  }
}

export { adminService }
export default adminService
