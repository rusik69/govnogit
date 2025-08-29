<template>
  <div class="audit-log-container">
    <div class="audit-header">
      <h1>Audit Logs</h1>
      <div class="audit-actions">
        <button
          @click="exportLogs"
          :disabled="loading"
          class="btn btn-secondary"
        >
          <i class="icon-download"></i>
          Export CSV
        </button>
        <button
          @click="refreshLogs"
          :disabled="loading"
          class="btn btn-primary"
        >
          <i class="icon-refresh"></i>
          Refresh
        </button>
      </div>
    </div>

    <!-- Filters -->
    <div class="audit-filters">
      <div class="filter-row">
        <div class="filter-group">
          <label for="user-filter">User ID:</label>
          <input
            id="user-filter"
            v-model="filters.userId"
            type="number"
            placeholder="Filter by user ID"
            @input="debouncedFilter"
          />
        </div>

        <div class="filter-group">
          <label for="action-filter">Action:</label>
          <select id="action-filter" v-model="filters.action" @change="applyFilters">
            <option value="">All Actions</option>
            <optgroup label="User Actions">
              <option value="user.login">User Login</option>
              <option value="user.logout">User Logout</option>
              <option value="user.create">User Create</option>
              <option value="user.update">User Update</option>
              <option value="user.delete">User Delete</option>
              <option value="user.role_change">Role Change</option>
            </optgroup>
            <optgroup label="Organization Actions">
              <option value="organization.create">Org Create</option>
              <option value="organization.update">Org Update</option>
              <option value="organization.delete">Org Delete</option>
              <option value="organization.member.add">Member Add</option>
              <option value="organization.member.remove">Member Remove</option>
            </optgroup>
            <optgroup label="Security Events">
              <option value="security.login_failed">Login Failed</option>
              <option value="security.brute_force">Brute Force</option>
              <option value="security.suspicious_ip">Suspicious IP</option>
              <option value="security.unauthorized_access">Unauthorized Access</option>
            </optgroup>
            <optgroup label="System Actions">
              <option value="system.config_update">Config Update</option>
              <option value="system.maintenance">Maintenance</option>
              <option value="system.backup">Backup</option>
            </optgroup>
          </select>
        </div>

        <div class="filter-group">
          <label for="success-filter">Status:</label>
          <select id="success-filter" v-model="filters.success" @change="applyFilters">
            <option value="">All</option>
            <option value="true">Success</option>
            <option value="false">Failed</option>
          </select>
        </div>

        <div class="filter-group">
          <label for="ip-filter">IP Address:</label>
          <input
            id="ip-filter"
            v-model="filters.ipAddress"
            type="text"
            placeholder="Filter by IP"
            @input="debouncedFilter"
          />
        </div>
      </div>

      <div class="filter-row">
        <div class="filter-group">
          <label for="start-date">Start Date:</label>
          <input
            id="start-date"
            v-model="filters.startDate"
            type="datetime-local"
            @change="applyFilters"
          />
        </div>

        <div class="filter-group">
          <label for="end-date">End Date:</label>
          <input
            id="end-date"
            v-model="filters.endDate"
            type="datetime-local"
            @change="applyFilters"
          />
        </div>

        <div class="filter-group">
          <button @click="clearFilters" class="btn btn-outline">
            Clear Filters
          </button>
        </div>
      </div>
    </div>

    <!-- Loading State -->
    <div v-if="loading" class="loading-container">
      <div class="loading-spinner"></div>
      <p>Loading audit logs...</p>
    </div>

    <!-- Error State -->
    <div v-else-if="error" class="error-container">
      <div class="error-message">
        <i class="icon-alert-circle"></i>
        <p>{{ error }}</p>
        <button @click="refreshLogs" class="btn btn-primary">
          Try Again
        </button>
      </div>
    </div>

    <!-- Audit Logs Table -->
    <div v-else class="audit-table-container">
      <table class="audit-table">
        <thead>
          <tr>
            <th>Timestamp</th>
            <th>User</th>
            <th>Action</th>
            <th>Resource</th>
            <th>Status</th>
            <th>IP Address</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="log in auditLogs"
            :key="log.id"
            :class="getLogRowClass(log)"
          >
            <td class="timestamp">
              {{ formatTimestamp(log.created_at) }}
            </td>
            <td class="user">
              <span v-if="log.user_id" class="user-id">
                User {{ log.user_id }}
              </span>
              <span v-else class="system-user">
                System
              </span>
            </td>
            <td class="action">
              <span :class="getActionClass(log.action)">
                {{ formatAction(log.action) }}
              </span>
            </td>
            <td class="resource">
              {{ log.resource }}
              <span v-if="log.resource_id" class="resource-id">
                #{{ log.resource_id }}
              </span>
            </td>
            <td class="status">
              <span :class="getStatusClass(log.success)">
                <i :class="getStatusIcon(log.success)"></i>
                {{ log.success ? 'Success' : 'Failed' }}
              </span>
            </td>
            <td class="ip-address">
              {{ log.ip_address }}
            </td>
            <td class="details">
              <button
                @click="showDetails(log)"
                class="btn btn-sm btn-outline"
                :disabled="!log.details || Object.keys(log.details).length === 0"
              >
                <i class="icon-info"></i>
                Details
              </button>
            </td>
          </tr>
        </tbody>
      </table>

      <!-- Empty State -->
      <div v-if="auditLogs.length === 0" class="empty-state">
        <i class="icon-file-text"></i>
        <h3>No audit logs found</h3>
        <p>No logs match your current filters.</p>
      </div>

      <!-- Pagination -->
      <div v-if="auditLogs.length > 0" class="pagination-container">
        <div class="pagination-info">
          Showing {{ auditLogs.length }} logs
        </div>
        <div class="pagination-controls">
          <button
            @click="loadMore"
            :disabled="loading || !hasMore"
            class="btn btn-outline"
          >
            Load More
          </button>
        </div>
      </div>
    </div>

    <!-- Details Modal -->
    <div v-if="selectedLog" class="modal-overlay" @click="closeDetails">
      <div class="modal-content" @click.stop>
        <div class="modal-header">
          <h3>Audit Log Details</h3>
          <button @click="closeDetails" class="btn btn-icon">
            <i class="icon-x"></i>
          </button>
        </div>
        <div class="modal-body">
          <div class="detail-section">
            <h4>Basic Information</h4>
            <div class="detail-grid">
              <div class="detail-item">
                <label>ID:</label>
                <span>{{ selectedLog.id }}</span>
              </div>
              <div class="detail-item">
                <label>Timestamp:</label>
                <span>{{ formatTimestamp(selectedLog.created_at) }}</span>
              </div>
              <div class="detail-item">
                <label>User ID:</label>
                <span>{{ selectedLog.user_id || 'System' }}</span>
              </div>
              <div class="detail-item">
                <label>Action:</label>
                <span>{{ selectedLog.action }}</span>
              </div>
              <div class="detail-item">
                <label>Resource:</label>
                <span>{{ selectedLog.resource }}</span>
              </div>
              <div class="detail-item">
                <label>Resource ID:</label>
                <span>{{ selectedLog.resource_id || 'N/A' }}</span>
              </div>
              <div class="detail-item">
                <label>Status:</label>
                <span :class="getStatusClass(selectedLog.success)">
                  {{ selectedLog.success ? 'Success' : 'Failed' }}
                </span>
              </div>
              <div class="detail-item">
                <label>IP Address:</label>
                <span>{{ selectedLog.ip_address }}</span>
              </div>
              <div class="detail-item">
                <label>User Agent:</label>
                <span class="user-agent">{{ selectedLog.user_agent }}</span>
              </div>
            </div>
          </div>

          <div v-if="selectedLog.error_message" class="detail-section">
            <h4>Error Information</h4>
            <div class="error-details">
              {{ selectedLog.error_message }}
            </div>
          </div>

          <div v-if="selectedLog.details && Object.keys(selectedLog.details).length > 0" class="detail-section">
            <h4>Additional Details</h4>
            <pre class="details-json">{{ JSON.stringify(selectedLog.details, null, 2) }}</pre>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, reactive, onMounted, computed } from 'vue'
import { useToast } from '@/composables/useToast'
import { adminService } from '@/services/admin'

export default {
  name: 'AuditLog',
  setup() {
    const { showToast } = useToast()

    const auditLogs = ref([])
    const loading = ref(false)
    const error = ref(null)
    const selectedLog = ref(null)
    const hasMore = ref(true)
    const offset = ref(0)
    const limit = 50

    const filters = reactive({
      userId: '',
      action: '',
      success: '',
      ipAddress: '',
      startDate: '',
      endDate: ''
    })

    // Debounced filter function
    let filterTimeout = null
    const debouncedFilter = () => {
      clearTimeout(filterTimeout)
      filterTimeout = setTimeout(applyFilters, 500)
    }

    const loadAuditLogs = async (reset = false) => {
      if (loading.value) return

      loading.value = true
      error.value = null

      try {
        if (reset) {
          offset.value = 0
          auditLogs.value = []
        }

        const params = {
          limit,
          offset: offset.value,
          ...Object.fromEntries(
            Object.entries(filters).filter(([_, value]) => value !== '')
          )
        }

        const response = await adminService.getAuditLogs(params)

        if (reset) {
          auditLogs.value = response.logs
        } else {
          auditLogs.value.push(...response.logs)
        }

        hasMore.value = response.logs.length === limit
        offset.value += response.logs.length

      } catch (err) {
        error.value = err.message || 'Failed to load audit logs'
        showToast('Failed to load audit logs', 'error')
      } finally {
        loading.value = false
      }
    }

    const applyFilters = () => {
      loadAuditLogs(true)
    }

    const clearFilters = () => {
      Object.keys(filters).forEach(key => {
        filters[key] = ''
      })
      loadAuditLogs(true)
    }

    const refreshLogs = () => {
      loadAuditLogs(true)
    }

    const loadMore = () => {
      loadAuditLogs(false)
    }

    const exportLogs = async () => {
      try {
        loading.value = true

        const params = Object.fromEntries(
          Object.entries(filters).filter(([_, value]) => value !== '')
        )

        const blob = await adminService.exportAuditLogs(params)

        // Create download link
        const url = window.URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = `audit_logs_${new Date().toISOString().split('T')[0]}.csv`
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        window.URL.revokeObjectURL(url)

        showToast('Audit logs exported successfully', 'success')
      } catch (err) {
        showToast('Failed to export audit logs', 'error')
      } finally {
        loading.value = false
      }
    }

    const showDetails = (log) => {
      selectedLog.value = log
    }

    const closeDetails = () => {
      selectedLog.value = null
    }

    const formatTimestamp = (timestamp) => {
      return new Date(timestamp).toLocaleString()
    }

    const formatAction = (action) => {
      return action.replace(/\./g, ' ').replace(/\b\w/g, l => l.toUpperCase())
    }

    const getLogRowClass = (log) => {
      const classes = ['audit-row']

      if (!log.success) {
        classes.push('failed')
      }

      if (log.action.startsWith('security.')) {
        classes.push('security-event')
      }

      if (['user.delete', 'organization.delete', 'system.config_update'].includes(log.action)) {
        classes.push('high-risk')
      }

      return classes.join(' ')
    }

    const getActionClass = (action) => {
      if (action.startsWith('security.')) {
        return 'action-security'
      }
      if (action.startsWith('user.')) {
        return 'action-user'
      }
      if (action.startsWith('organization.')) {
        return 'action-org'
      }
      if (action.startsWith('system.')) {
        return 'action-system'
      }
      return 'action-default'
    }

    const getStatusClass = (success) => {
      return success ? 'status-success' : 'status-failed'
    }

    const getStatusIcon = (success) => {
      return success ? 'icon-check-circle' : 'icon-x-circle'
    }

    onMounted(() => {
      loadAuditLogs(true)
    })

    return {
      auditLogs,
      loading,
      error,
      selectedLog,
      hasMore,
      filters,
      loadAuditLogs,
      applyFilters,
      clearFilters,
      refreshLogs,
      loadMore,
      exportLogs,
      showDetails,
      closeDetails,
      formatTimestamp,
      formatAction,
      getLogRowClass,
      getActionClass,
      getStatusClass,
      getStatusIcon,
      debouncedFilter
    }
  }
}
</script>

<style scoped>
.audit-log-container {
  padding: 2rem;
  max-width: 1400px;
  margin: 0 auto;
}

.audit-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2rem;
}

.audit-header h1 {
  margin: 0;
  color: #2c3e50;
}

.audit-actions {
  display: flex;
  gap: 1rem;
}

.audit-filters {
  background: #f8f9fa;
  padding: 1.5rem;
  border-radius: 8px;
  margin-bottom: 2rem;
}

.filter-row {
  display: flex;
  gap: 1rem;
  margin-bottom: 1rem;
  flex-wrap: wrap;
}

.filter-row:last-child {
  margin-bottom: 0;
}

.filter-group {
  display: flex;
  flex-direction: column;
  min-width: 150px;
}

.filter-group label {
  font-weight: 600;
  margin-bottom: 0.5rem;
  color: #495057;
}

.filter-group input,
.filter-group select {
  padding: 0.5rem;
  border: 1px solid #ced4da;
  border-radius: 4px;
  font-size: 0.9rem;
}

.audit-table-container {
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
  overflow: hidden;
}

.audit-table {
  width: 100%;
  border-collapse: collapse;
}

.audit-table th {
  background: #f8f9fa;
  padding: 1rem;
  text-align: left;
  font-weight: 600;
  color: #495057;
  border-bottom: 2px solid #dee2e6;
}

.audit-table td {
  padding: 0.75rem 1rem;
  border-bottom: 1px solid #dee2e6;
  vertical-align: top;
}

.audit-row.failed {
  background-color: #fff5f5;
}

.audit-row.security-event {
  background-color: #fef5e7;
}

.audit-row.high-risk {
  background-color: #ffeaa7;
}

.timestamp {
  font-family: monospace;
  font-size: 0.9rem;
  white-space: nowrap;
}

.user-id {
  color: #007bff;
  font-weight: 500;
}

.system-user {
  color: #6c757d;
  font-style: italic;
}

.action-security {
  color: #dc3545;
  font-weight: 600;
}

.action-user {
  color: #007bff;
}

.action-org {
  color: #28a745;
}

.action-system {
  color: #6f42c1;
}

.resource-id {
  color: #6c757d;
  font-size: 0.9rem;
}

.status-success {
  color: #28a745;
  font-weight: 500;
}

.status-failed {
  color: #dc3545;
  font-weight: 500;
}

.empty-state {
  text-align: center;
  padding: 3rem;
  color: #6c757d;
}

.empty-state i {
  font-size: 3rem;
  margin-bottom: 1rem;
  opacity: 0.5;
}

.pagination-container {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem;
  background: #f8f9fa;
  border-top: 1px solid #dee2e6;
}

.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0,0,0,0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-content {
  background: white;
  border-radius: 8px;
  max-width: 800px;
  max-height: 80vh;
  overflow-y: auto;
  box-shadow: 0 4px 6px rgba(0,0,0,0.1);
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.5rem;
  border-bottom: 1px solid #dee2e6;
}

.modal-header h3 {
  margin: 0;
}

.modal-body {
  padding: 1.5rem;
}

.detail-section {
  margin-bottom: 2rem;
}

.detail-section:last-child {
  margin-bottom: 0;
}

.detail-section h4 {
  margin: 0 0 1rem 0;
  color: #495057;
  border-bottom: 1px solid #dee2e6;
  padding-bottom: 0.5rem;
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 1rem;
}

.detail-item {
  display: flex;
  flex-direction: column;
}

.detail-item label {
  font-weight: 600;
  color: #6c757d;
  font-size: 0.9rem;
  margin-bottom: 0.25rem;
}

.detail-item span {
  color: #495057;
}

.user-agent {
  font-family: monospace;
  font-size: 0.8rem;
  word-break: break-all;
}

.error-details {
  background: #f8d7da;
  color: #721c24;
  padding: 1rem;
  border-radius: 4px;
  font-family: monospace;
  font-size: 0.9rem;
}

.details-json {
  background: #f8f9fa;
  padding: 1rem;
  border-radius: 4px;
  font-size: 0.8rem;
  overflow-x: auto;
  border: 1px solid #dee2e6;
}

.loading-container,
.error-container {
  text-align: center;
  padding: 3rem;
}

.loading-spinner {
  width: 40px;
  height: 40px;
  border: 4px solid #f3f3f3;
  border-top: 4px solid #007bff;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin: 0 auto 1rem;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.error-message {
  color: #dc3545;
}

.error-message i {
  font-size: 2rem;
  margin-bottom: 1rem;
}

/* Responsive Design */
@media (max-width: 768px) {
  .audit-log-container {
    padding: 1rem;
  }

  .audit-header {
    flex-direction: column;
    gap: 1rem;
    align-items: stretch;
  }

  .filter-row {
    flex-direction: column;
  }

  .audit-table-container {
    overflow-x: auto;
  }

  .audit-table {
    min-width: 800px;
  }

  .modal-content {
    margin: 1rem;
    max-width: calc(100vw - 2rem);
  }

  .detail-grid {
    grid-template-columns: 1fr;
  }
}

/* Button Styles */
.btn {
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.9rem;
  font-weight: 500;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  transition: all 0.2s;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-primary {
  background: #007bff;
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background: #0056b3;
}

.btn-secondary {
  background: #6c757d;
  color: white;
}

.btn-secondary:hover:not(:disabled) {
  background: #545b62;
}

.btn-outline {
  background: transparent;
  color: #007bff;
  border: 1px solid #007bff;
}

.btn-outline:hover:not(:disabled) {
  background: #007bff;
  color: white;
}

.btn-sm {
  padding: 0.25rem 0.5rem;
  font-size: 0.8rem;
}

.btn-icon {
  padding: 0.5rem;
  background: transparent;
  color: #6c757d;
}

.btn-icon:hover {
  background: #f8f9fa;
  color: #495057;
}
</style>
