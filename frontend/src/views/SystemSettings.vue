<template>
  <div class="system-settings">
    <div class="page-header">
      <h1>System Settings</h1>
      <p class="page-subtitle">Configure system-wide settings and preferences</p>
    </div>

    <div class="settings-container">
      <!-- General Settings -->
      <div class="settings-section">
        <h2>General Settings</h2>
        <div class="settings-card">
          <form @submit.prevent="saveGeneralSettings">
            <div class="form-group">
              <label for="site_name">Site Name</label>
              <input
                id="site_name"
                v-model="generalSettings.site_name"
                type="text"
                class="form-input"
                placeholder="Govnogit"
              />
              <p class="form-help">The name displayed in the browser title and header</p>
            </div>

            <div class="form-group">
              <label for="site_description">Site Description</label>
              <textarea
                id="site_description"
                v-model="generalSettings.site_description"
                class="form-textarea"
                rows="3"
                placeholder="A self-hosted Git repository management system"
              ></textarea>
              <p class="form-help">Brief description of your GitLab instance</p>
            </div>

            <div class="form-group">
              <label for="admin_email">Administrator Email</label>
              <input
                id="admin_email"
                v-model="generalSettings.admin_email"
                type="email"
                class="form-input"
                placeholder="admin@example.com"
              />
              <p class="form-help">Email address for system notifications and support</p>
            </div>

            <div class="form-group">
              <label class="checkbox-label">
                <input
                  v-model="generalSettings.allow_registration"
                  type="checkbox"
                  class="form-checkbox"
                />
                Allow User Registration
              </label>
              <p class="form-help">Allow new users to register accounts</p>
            </div>

            <div class="form-group">
              <label class="checkbox-label">
                <input
                  v-model="generalSettings.require_email_verification"
                  type="checkbox"
                  class="form-checkbox"
                />
                Require Email Verification
              </label>
              <p class="form-help">Require users to verify their email addresses</p>
            </div>

            <button type="submit" class="btn btn-primary" :disabled="saving.general">
              {{ saving.general ? 'Saving...' : 'Save General Settings' }}
            </button>
          </form>
        </div>
      </div>

      <!-- Security Settings -->
      <div class="settings-section">
        <h2>Security Settings</h2>
        <div class="settings-card">
          <form @submit.prevent="saveSecuritySettings">
            <div class="form-group">
              <label for="session_timeout">Session Timeout (minutes)</label>
              <input
                id="session_timeout"
                v-model.number="securitySettings.session_timeout"
                type="number"
                min="5"
                max="1440"
                class="form-input"
              />
              <p class="form-help">Automatic logout after inactivity (5-1440 minutes)</p>
            </div>

            <div class="form-group">
              <label for="password_min_length">Minimum Password Length</label>
              <input
                id="password_min_length"
                v-model.number="securitySettings.password_min_length"
                type="number"
                min="6"
                max="128"
                class="form-input"
              />
              <p class="form-help">Minimum required password length (6-128 characters)</p>
            </div>

            <div class="form-group">
              <label class="checkbox-label">
                <input
                  v-model="securitySettings.require_strong_passwords"
                  type="checkbox"
                  class="form-checkbox"
                />
                Require Strong Passwords
              </label>
              <p class="form-help">Enforce uppercase, lowercase, numbers, and special characters</p>
            </div>

            <div class="form-group">
              <label class="checkbox-label">
                <input
                  v-model="securitySettings.enable_two_factor"
                  type="checkbox"
                  class="form-checkbox"
                />
                Enable Two-Factor Authentication
              </label>
              <p class="form-help">Allow users to enable 2FA for their accounts</p>
            </div>

            <div class="form-group">
              <label for="max_login_attempts">Maximum Login Attempts</label>
              <input
                id="max_login_attempts"
                v-model.number="securitySettings.max_login_attempts"
                type="number"
                min="3"
                max="10"
                class="form-input"
              />
              <p class="form-help">Lock account after this many failed login attempts</p>
            </div>

            <div class="form-group">
              <label for="lockout_duration">Account Lockout Duration (minutes)</label>
              <input
                id="lockout_duration"
                v-model.number="securitySettings.lockout_duration"
                type="number"
                min="5"
                max="1440"
                class="form-input"
              />
              <p class="form-help">How long to lock accounts after failed attempts</p>
            </div>

            <button type="submit" class="btn btn-primary" :disabled="saving.security">
              {{ saving.security ? 'Saving...' : 'Save Security Settings' }}
            </button>
          </form>
        </div>
      </div>

      <!-- Repository Settings -->
      <div class="settings-section">
        <h2>Repository Settings</h2>
        <div class="settings-card">
          <form @submit.prevent="saveRepositorySettings">
            <div class="form-group">
              <label for="default_branch">Default Branch Name</label>
              <input
                id="default_branch"
                v-model="repositorySettings.default_branch"
                type="text"
                class="form-input"
                placeholder="main"
              />
              <p class="form-help">Default branch name for new repositories</p>
            </div>

            <div class="form-group">
              <label for="max_repo_size">Maximum Repository Size (MB)</label>
              <input
                id="max_repo_size"
                v-model.number="repositorySettings.max_repo_size"
                type="number"
                min="1"
                class="form-input"
              />
              <p class="form-help">Maximum size limit for repositories (0 = unlimited)</p>
            </div>

            <div class="form-group">
              <label class="checkbox-label">
                <input
                  v-model="repositorySettings.allow_public_repos"
                  type="checkbox"
                  class="form-checkbox"
                />
                Allow Public Repositories
              </label>
              <p class="form-help">Allow users to create public repositories</p>
            </div>

            <div class="form-group">
              <label class="checkbox-label">
                <input
                  v-model="repositorySettings.allow_private_repos"
                  type="checkbox"
                  class="form-checkbox"
                />
                Allow Private Repositories
              </label>
              <p class="form-help">Allow users to create private repositories</p>
            </div>

            <div class="form-group">
              <label class="checkbox-label">
                <input
                  v-model="repositorySettings.enable_lfs"
                  type="checkbox"
                  class="form-checkbox"
                />
                Enable Git LFS
              </label>
              <p class="form-help">Enable Git Large File Storage support</p>
            </div>

            <button type="submit" class="btn btn-primary" :disabled="saving.repository">
              {{ saving.repository ? 'Saving...' : 'Save Repository Settings' }}
            </button>
          </form>
        </div>
      </div>

      <!-- Email Settings -->
      <div class="settings-section">
        <h2>Email Settings</h2>
        <div class="settings-card">
          <form @submit.prevent="saveEmailSettings">
            <div class="form-group">
              <label class="checkbox-label">
                <input
                  v-model="emailSettings.enabled"
                  type="checkbox"
                  class="form-checkbox"
                />
                Enable Email Notifications
              </label>
              <p class="form-help">Enable system email notifications</p>
            </div>

            <div v-if="emailSettings.enabled" class="email-config">
              <div class="form-group">
                <label for="smtp_host">SMTP Host</label>
                <input
                  id="smtp_host"
                  v-model="emailSettings.smtp_host"
                  type="text"
                  class="form-input"
                  placeholder="smtp.example.com"
                />
              </div>

              <div class="form-group">
                <label for="smtp_port">SMTP Port</label>
                <input
                  id="smtp_port"
                  v-model.number="emailSettings.smtp_port"
                  type="number"
                  class="form-input"
                  placeholder="587"
                />
              </div>

              <div class="form-group">
                <label for="smtp_username">SMTP Username</label>
                <input
                  id="smtp_username"
                  v-model="emailSettings.smtp_username"
                  type="text"
                  class="form-input"
                />
              </div>

              <div class="form-group">
                <label for="smtp_password">SMTP Password</label>
                <input
                  id="smtp_password"
                  v-model="emailSettings.smtp_password"
                  type="password"
                  class="form-input"
                />
              </div>

              <div class="form-group">
                <label for="from_email">From Email Address</label>
                <input
                  id="from_email"
                  v-model="emailSettings.from_email"
                  type="email"
                  class="form-input"
                  placeholder="noreply@example.com"
                />
              </div>

              <div class="form-group">
                <label class="checkbox-label">
                  <input
                    v-model="emailSettings.use_tls"
                    type="checkbox"
                    class="form-checkbox"
                  />
                  Use TLS/SSL
                </label>
              </div>

              <div class="form-group">
                <button
                  type="button"
                  @click="testEmailSettings"
                  class="btn btn-secondary"
                  :disabled="testing"
                >
                  {{ testing ? 'Testing...' : 'Test Email Configuration' }}
                </button>
              </div>
            </div>

            <button type="submit" class="btn btn-primary" :disabled="saving.email">
              {{ saving.email ? 'Saving...' : 'Save Email Settings' }}
            </button>
          </form>
        </div>
      </div>

      <!-- Backup Settings -->
      <div class="settings-section">
        <h2>Backup & Maintenance</h2>
        <div class="settings-card">
          <div class="backup-section">
            <h3>Database Backup</h3>
            <p class="section-description">Create and manage database backups</p>

            <div class="backup-actions">
              <button
                @click="createBackup"
                class="btn btn-primary"
                :disabled="creatingBackup"
              >
                {{ creatingBackup ? 'Creating Backup...' : 'Create Backup Now' }}
              </button>

              <button
                @click="loadBackups"
                class="btn btn-secondary"
              >
                Refresh Backup List
              </button>
            </div>

            <div v-if="backups.length > 0" class="backup-list">
              <h4>Recent Backups</h4>
              <div class="backup-items">
                <div v-for="backup in backups" :key="backup.id" class="backup-item">
                  <div class="backup-info">
                    <span class="backup-name">{{ backup.filename }}</span>
                    <span class="backup-date">{{ formatDate(backup.created_at) }}</span>
                    <span class="backup-size">{{ formatSize(backup.size) }}</span>
                  </div>
                  <div class="backup-actions">
                    <button
                      @click="downloadBackup(backup)"
                      class="btn-icon"
                      title="Download Backup"
                    >
                      <i class="fas fa-download"></i>
                    </button>
                    <button
                      @click="deleteBackup(backup)"
                      class="btn-icon danger"
                      title="Delete Backup"
                    >
                      <i class="fas fa-trash"></i>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="maintenance-section">
            <h3>System Maintenance</h3>
            <p class="section-description">Perform system maintenance tasks</p>

            <div class="maintenance-actions">
              <button
                @click="clearCache"
                class="btn btn-secondary"
                :disabled="clearingCache"
              >
                {{ clearingCache ? 'Clearing...' : 'Clear System Cache' }}
              </button>

              <button
                @click="optimizeDatabase"
                class="btn btn-secondary"
                :disabled="optimizingDatabase"
              >
                {{ optimizingDatabase ? 'Optimizing...' : 'Optimize Database' }}
              </button>

              <button
                @click="cleanupLogs"
                class="btn btn-secondary"
                :disabled="cleaningLogs"
              >
                {{ cleaningLogs ? 'Cleaning...' : 'Cleanup Old Logs' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, onMounted } from 'vue'
import { useStore } from 'vuex'
import adminService from '@/services/admin'

export default {
  name: 'SystemSettings',
  setup() {
    const store = useStore()

    const saving = ref({
      general: false,
      security: false,
      repository: false,
      email: false
    })

    const testing = ref(false)
    const creatingBackup = ref(false)
    const clearingCache = ref(false)
    const optimizingDatabase = ref(false)
    const cleaningLogs = ref(false)

    const generalSettings = ref({
      site_name: '',
      site_description: '',
      admin_email: '',
      allow_registration: true,
      require_email_verification: false
    })

    const securitySettings = ref({
      session_timeout: 60,
      password_min_length: 8,
      require_strong_passwords: true,
      enable_two_factor: false,
      max_login_attempts: 5,
      lockout_duration: 15
    })

    const repositorySettings = ref({
      default_branch: 'main',
      max_repo_size: 0,
      allow_public_repos: true,
      allow_private_repos: true,
      enable_lfs: false
    })

    const emailSettings = ref({
      enabled: false,
      smtp_host: '',
      smtp_port: 587,
      smtp_username: '',
      smtp_password: '',
      from_email: '',
      use_tls: true
    })

    const backups = ref([])

    const loadSettings = async () => {
      try {
        const settings = await adminService.getSystemSettings()

        generalSettings.value = { ...generalSettings.value, ...settings.general }
        securitySettings.value = { ...securitySettings.value, ...settings.security }
        repositorySettings.value = { ...repositorySettings.value, ...settings.repository }
        emailSettings.value = { ...emailSettings.value, ...settings.email }
      } catch (error) {
        console.error('Failed to load settings:', error)
        store.dispatch('showErrorToast', 'Failed to load system settings')
      }
    }

    const saveGeneralSettings = async () => {
      saving.value.general = true
      try {
        await adminService.updateSystemSettings('general', generalSettings.value)
        store.dispatch('showSuccessToast', 'General settings saved successfully')
      } catch (error) {
        console.error('Failed to save general settings:', error)
        store.dispatch('showErrorToast', 'Failed to save general settings')
      } finally {
        saving.value.general = false
      }
    }

    const saveSecuritySettings = async () => {
      saving.value.security = true
      try {
        await adminService.updateSystemSettings('security', securitySettings.value)
        store.dispatch('showSuccessToast', 'Security settings saved successfully')
      } catch (error) {
        console.error('Failed to save security settings:', error)
        store.dispatch('showErrorToast', 'Failed to save security settings')
      } finally {
        saving.value.security = false
      }
    }

    const saveRepositorySettings = async () => {
      saving.value.repository = true
      try {
        await adminService.updateSystemSettings('repository', repositorySettings.value)
        store.dispatch('showSuccessToast', 'Repository settings saved successfully')
      } catch (error) {
        console.error('Failed to save repository settings:', error)
        store.dispatch('showErrorToast', 'Failed to save repository settings')
      } finally {
        saving.value.repository = false
      }
    }

    const saveEmailSettings = async () => {
      saving.value.email = true
      try {
        await adminService.updateSystemSettings('email', emailSettings.value)
        store.dispatch('showSuccessToast', 'Email settings saved successfully')
      } catch (error) {
        console.error('Failed to save email settings:', error)
        store.dispatch('showErrorToast', 'Failed to save email settings')
      } finally {
        saving.value.email = false
      }
    }

    const testEmailSettings = async () => {
      testing.value = true
      try {
        await adminService.testEmailSettings(emailSettings.value)
        store.dispatch('showSuccessToast', 'Test email sent successfully')
      } catch (error) {
        console.error('Failed to test email settings:', error)
        store.dispatch('showErrorToast', 'Failed to send test email')
      } finally {
        testing.value = false
      }
    }

    const loadBackups = async () => {
      try {
        const backupList = await adminService.getBackups()
        backups.value = backupList
      } catch (error) {
        console.error('Failed to load backups:', error)
        store.dispatch('showErrorToast', 'Failed to load backup list')
      }
    }

    const createBackup = async () => {
      creatingBackup.value = true
      try {
        await adminService.createBackup()
        store.dispatch('showSuccessToast', 'Backup created successfully')
        loadBackups()
      } catch (error) {
        console.error('Failed to create backup:', error)
        store.dispatch('showErrorToast', 'Failed to create backup')
      } finally {
        creatingBackup.value = false
      }
    }

    const downloadBackup = async (backup) => {
      try {
        const blob = await adminService.downloadBackup(backup.id)
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = backup.filename
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      } catch (error) {
        console.error('Failed to download backup:', error)
        store.dispatch('showErrorToast', 'Failed to download backup')
      }
    }

    const deleteBackup = async (backup) => {
      if (!confirm(`Are you sure you want to delete backup "${backup.filename}"?`)) {
        return
      }

      try {
        await adminService.deleteBackup(backup.id)
        store.dispatch('showSuccessToast', 'Backup deleted successfully')
        loadBackups()
      } catch (error) {
        console.error('Failed to delete backup:', error)
        store.dispatch('showErrorToast', 'Failed to delete backup')
      }
    }

    const clearCache = async () => {
      clearingCache.value = true
      try {
        await adminService.clearCache()
        store.dispatch('showSuccessToast', 'System cache cleared successfully')
      } catch (error) {
        console.error('Failed to clear cache:', error)
        store.dispatch('showErrorToast', 'Failed to clear system cache')
      } finally {
        clearingCache.value = false
      }
    }

    const optimizeDatabase = async () => {
      optimizingDatabase.value = true
      try {
        await adminService.optimizeDatabase()
        store.dispatch('showSuccessToast', 'Database optimized successfully')
      } catch (error) {
        console.error('Failed to optimize database:', error)
        store.dispatch('showErrorToast', 'Failed to optimize database')
      } finally {
        optimizingDatabase.value = false
      }
    }

    const cleanupLogs = async () => {
      cleaningLogs.value = true
      try {
        await adminService.cleanupLogs()
        store.dispatch('showSuccessToast', 'Old logs cleaned up successfully')
      } catch (error) {
        console.error('Failed to cleanup logs:', error)
        store.dispatch('showErrorToast', 'Failed to cleanup old logs')
      } finally {
        cleaningLogs.value = false
      }
    }

    const formatDate = (dateString) => {
      return new Date(dateString).toLocaleString()
    }

    const formatSize = (bytes) => {
      if (!bytes) return '0 B'
      const sizes = ['B', 'KB', 'MB', 'GB']
      const i = Math.floor(Math.log(bytes) / Math.log(1024))
      return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i]
    }

    onMounted(() => {
      loadSettings()
      loadBackups()
    })

    return {
      saving,
      testing,
      creatingBackup,
      clearingCache,
      optimizingDatabase,
      cleaningLogs,
      generalSettings,
      securitySettings,
      repositorySettings,
      emailSettings,
      backups,
      saveGeneralSettings,
      saveSecuritySettings,
      saveRepositorySettings,
      saveEmailSettings,
      testEmailSettings,
      loadBackups,
      createBackup,
      downloadBackup,
      deleteBackup,
      clearCache,
      optimizeDatabase,
      cleanupLogs,
      formatDate,
      formatSize
    }
  }
}
</script>

<style scoped>
.system-settings {
  padding: 2rem;
  max-width: 1000px;
  margin: 0 auto;
}

.page-header {
  margin-bottom: 2rem;
}

.page-header h1 {
  font-size: 2.5rem;
  font-weight: 700;
  color: #1f2937;
  margin-bottom: 0.5rem;
}

.page-subtitle {
  font-size: 1.1rem;
  color: #6b7280;
  margin: 0;
}

.settings-container {
  display: flex;
  flex-direction: column;
  gap: 2rem;
}

.settings-section h2 {
  font-size: 1.5rem;
  font-weight: 600;
  color: #1f2937;
  margin-bottom: 1rem;
}

.settings-card {
  background: white;
  border-radius: 12px;
  padding: 2rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  border: 1px solid #e5e7eb;
}

.form-group {
  margin-bottom: 1.5rem;
}

.form-group label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: 500;
  color: #374151;
}

.form-input,
.form-textarea {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 1rem;
}

.form-input:focus,
.form-textarea:focus {
  outline: none;
  border-color: #6366f1;
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1);
}

.form-help {
  margin-top: 0.25rem;
  font-size: 0.8rem;
  color: #6b7280;
}

.checkbox-label {
  display: flex !important;
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;
}

.form-checkbox {
  width: auto !important;
}

.email-config {
  margin-top: 1rem;
  padding-top: 1rem;
  border-top: 1px solid #e5e7eb;
}

.backup-section,
.maintenance-section {
  margin-bottom: 2rem;
}

.backup-section h3,
.maintenance-section h3 {
  font-size: 1.25rem;
  font-weight: 600;
  color: #1f2937;
  margin-bottom: 0.5rem;
}

.section-description {
  color: #6b7280;
  margin-bottom: 1rem;
}

.backup-actions,
.maintenance-actions {
  display: flex;
  gap: 1rem;
  margin-bottom: 1.5rem;
  flex-wrap: wrap;
}

.backup-list {
  margin-top: 1.5rem;
}

.backup-list h4 {
  font-size: 1rem;
  font-weight: 600;
  color: #374151;
  margin-bottom: 1rem;
}

.backup-items {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.backup-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  background: #f9fafb;
}

.backup-info {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.backup-name {
  font-weight: 500;
  color: #1f2937;
}

.backup-date,
.backup-size {
  font-size: 0.8rem;
  color: #6b7280;
}

.backup-actions {
  display: flex;
  gap: 0.5rem;
}

.btn {
  padding: 0.75rem 1.5rem;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  background: white;
  color: #374151;
  cursor: pointer;
  font-weight: 500;
  transition: all 0.2s;
  font-size: 0.9rem;
}

.btn:hover {
  background: #f9fafb;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-primary {
  background: #6366f1;
  color: white;
  border-color: #6366f1;
}

.btn-primary:hover {
  background: #5856eb;
}

.btn-secondary {
  background: #f3f4f6;
  color: #374151;
  border-color: #d1d5db;
}

.btn-icon {
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 6px;
  background: #f3f4f6;
  color: #6b7280;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.btn-icon:hover {
  background: #e5e7eb;
  color: #374151;
}

.btn-icon.danger {
  background: #fef2f2;
  color: #dc2626;
}

.btn-icon.danger:hover {
  background: #fee2e2;
}

@media (max-width: 768px) {
  .system-settings {
    padding: 1rem;
  }

  .settings-card {
    padding: 1rem;
  }

  .backup-actions,
  .maintenance-actions {
    flex-direction: column;
  }

  .backup-item {
    flex-direction: column;
    align-items: flex-start;
    gap: 1rem;
  }

  .backup-actions {
    align-self: stretch;
    justify-content: flex-end;
  }
}
</style>
