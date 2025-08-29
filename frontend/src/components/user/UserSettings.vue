<template>
  <div class="user-settings">
    <div class="settings-header">
      <h2>Account Settings</h2>
      <p class="settings-description">
        Manage your account preferences and security settings
      </p>
    </div>

    <div class="settings-content">
      <!-- Account Information -->
      <div class="settings-section">
        <div class="section-header">
          <h3>Account Information</h3>
          <p class="section-description">
            Update your basic account information
          </p>
        </div>

        <form @submit.prevent="updateAccountInfo" class="settings-form">
          <div class="form-group">
            <label for="username" class="form-label">
              Username
            </label>
            <input
              id="username"
              v-model="accountData.username"
              type="text"
              class="form-control"
              :class="{ 'is-invalid': errors.username }"
              disabled
            >
            <div class="form-text">
              Username cannot be changed after account creation
            </div>
          </div>

          <div class="form-group">
            <label for="email" class="form-label">
              Email Address
            </label>
            <input
              id="email"
              v-model="accountData.email"
              type="email"
              class="form-control"
              :class="{ 'is-invalid': errors.email }"
              required
            >
            <div v-if="errors.email" class="invalid-feedback">
              {{ errors.email }}
            </div>
          </div>

          <div class="form-actions">
            <button
              type="submit"
              :disabled="savingAccount || !isAccountFormValid"
              class="btn btn-primary"
            >
              <span v-if="savingAccount">Saving...</span>
              <span v-else>Save Changes</span>
            </button>
          </div>
        </form>
      </div>

      <!-- Password Change -->
      <div class="settings-section">
        <div class="section-header">
          <h3>Change Password</h3>
          <p class="section-description">
            Update your password to keep your account secure
          </p>
        </div>

        <form @submit.prevent="changePassword" class="settings-form">
          <div class="form-group">
            <label for="currentPassword" class="form-label">
              Current Password
            </label>
            <div class="password-input">
              <input
                id="currentPassword"
                v-model="passwordData.current"
                :type="showCurrentPassword ? 'text' : 'password'"
                class="form-control"
                :class="{ 'is-invalid': errors.currentPassword }"
                required
                autocomplete="current-password"
              >
              <button
                type="button"
                @click="showCurrentPassword = !showCurrentPassword"
                class="password-toggle"
                :aria-label="showCurrentPassword ? 'Hide password' : 'Show password'"
              >
                <svg v-if="showCurrentPassword" class="eye-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L3 3m6.878 6.878L21 21"/>
                </svg>
                <svg v-else class="eye-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                  <circle cx="12" cy="12" r="3"/>
                </svg>
              </button>
            </div>
            <div v-if="errors.currentPassword" class="invalid-feedback">
              {{ errors.currentPassword }}
            </div>
          </div>

          <div class="form-group">
            <label for="newPassword" class="form-label">
              New Password
            </label>
            <div class="password-input">
              <input
                id="newPassword"
                v-model="passwordData.new"
                :type="showNewPassword ? 'text' : 'password'"
                class="form-control"
                :class="{ 'is-invalid': errors.newPassword }"
                required
                autocomplete="new-password"
              >
              <button
                type="button"
                @click="showNewPassword = !showNewPassword"
                class="password-toggle"
                :aria-label="showNewPassword ? 'Hide password' : 'Show password'"
              >
                <svg v-if="showNewPassword" class="eye-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L3 3m6.878 6.878L21 21"/>
                </svg>
                <svg v-else class="eye-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                  <circle cx="12" cy="12" r="3"/>
                </svg>
              </button>
            </div>
            <div v-if="errors.newPassword" class="invalid-feedback">
              {{ errors.newPassword }}
            </div>
            <div class="password-strength">
              <div class="strength-bar">
                <div
                  class="strength-fill"
                  :class="`strength-${passwordStrength.level}`"
                  :style="{ width: `${passwordStrength.score * 25}%` }"
                ></div>
              </div>
              <span class="strength-text">{{ passwordStrength.text }}</span>
            </div>
          </div>

          <div class="form-group">
            <label for="confirmPassword" class="form-label">
              Confirm New Password
            </label>
            <input
              id="confirmPassword"
              v-model="passwordData.confirm"
              type="password"
              class="form-control"
              :class="{ 'is-invalid': errors.confirmPassword }"
              required
              autocomplete="new-password"
            >
            <div v-if="errors.confirmPassword" class="invalid-feedback">
              {{ errors.confirmPassword }}
            </div>
          </div>

          <div class="form-actions">
            <button
              type="submit"
              :disabled="savingPassword || !isPasswordFormValid"
              class="btn btn-primary"
            >
              <span v-if="savingPassword">Changing Password...</span>
              <span v-else>Change Password</span>
            </button>
          </div>
        </form>
      </div>

      <!-- Privacy Settings -->
      <div class="settings-section">
        <div class="section-header">
          <h3>Privacy Settings</h3>
          <p class="section-description">
            Control who can see your profile and activity
          </p>
        </div>

        <form @submit.prevent="updatePrivacySettings" class="settings-form">
          <div class="form-group">
            <div class="checkbox-group">
              <label class="checkbox-label">
                <input
                  v-model="privacyData.profilePublic"
                  type="checkbox"
                  class="checkbox-input"
                >
                <span class="checkbox-custom"></span>
                <div class="checkbox-content">
                  <span class="checkbox-title">Public Profile</span>
                  <span class="checkbox-description">
                    Allow others to view your profile information
                  </span>
                </div>
              </label>
            </div>
          </div>

          <div class="form-group">
            <div class="checkbox-group">
              <label class="checkbox-label">
                <input
                  v-model="privacyData.showEmail"
                  type="checkbox"
                  class="checkbox-input"
                >
                <span class="checkbox-custom"></span>
                <div class="checkbox-content">
                  <span class="checkbox-title">Show Email Address</span>
                  <span class="checkbox-description">
                    Display your email address on your public profile
                  </span>
                </div>
              </label>
            </div>
          </div>

          <div class="form-group">
            <div class="checkbox-group">
              <label class="checkbox-label">
                <input
                  v-model="privacyData.showActivity"
                  type="checkbox"
                  class="checkbox-input"
                >
                <span class="checkbox-custom"></span>
                <div class="checkbox-content">
                  <span class="checkbox-title">Show Activity</span>
                  <span class="checkbox-description">
                    Allow others to see your recent activity and contributions
                  </span>
                </div>
              </label>
            </div>
          </div>

          <div class="form-actions">
            <button
              type="submit"
              :disabled="savingPrivacy"
              class="btn btn-primary"
            >
              <span v-if="savingPrivacy">Saving...</span>
              <span v-else>Save Privacy Settings</span>
            </button>
          </div>
        </form>
      </div>

      <!-- Notification Settings -->
      <div class="settings-section">
        <div class="section-header">
          <h3>Notification Preferences</h3>
          <p class="section-description">
            Choose what notifications you want to receive
          </p>
        </div>

        <form @submit.prevent="updateNotificationSettings" class="settings-form">
          <div class="form-group">
            <div class="checkbox-group">
              <label class="checkbox-label">
                <input
                  v-model="notificationData.emailNotifications"
                  type="checkbox"
                  class="checkbox-input"
                >
                <span class="checkbox-custom"></span>
                <div class="checkbox-content">
                  <span class="checkbox-title">Email Notifications</span>
                  <span class="checkbox-description">
                    Receive notifications via email
                  </span>
                </div>
              </label>
            </div>
          </div>

          <div class="form-group">
            <div class="checkbox-group">
              <label class="checkbox-label">
                <input
                  v-model="notificationData.repositoryUpdates"
                  type="checkbox"
                  class="checkbox-input"
                >
                <span class="checkbox-custom"></span>
                <div class="checkbox-content">
                  <span class="checkbox-title">Repository Updates</span>
                  <span class="checkbox-description">
                    Get notified about updates to repositories you're watching
                  </span>
                </div>
              </label>
            </div>
          </div>

          <div class="form-group">
            <div class="checkbox-group">
              <label class="checkbox-label">
                <input
                  v-model="notificationData.organizationInvites"
                  type="checkbox"
                  class="checkbox-input"
                >
                <span class="checkbox-custom"></span>
                <div class="checkbox-content">
                  <span class="checkbox-title">Organization Invitations</span>
                  <span class="checkbox-description">
                    Receive notifications when invited to organizations
                  </span>
                </div>
              </label>
            </div>
          </div>

          <div class="form-actions">
            <button
              type="submit"
              :disabled="savingNotifications"
              class="btn btn-primary"
            >
              <span v-if="savingNotifications">Saving...</span>
              <span v-else>Save Notification Settings</span>
            </button>
          </div>
        </form>
      </div>

      <!-- Danger Zone -->
      <div class="settings-section danger-zone">
        <div class="section-header">
          <h3>Danger Zone</h3>
          <p class="section-description">
            Irreversible and destructive actions
          </p>
        </div>

        <div class="danger-actions">
          <div class="danger-item">
            <div class="danger-content">
              <h4>Delete Account</h4>
              <p>
                Permanently delete your account and all associated data.
                This action cannot be undone.
              </p>
            </div>
            <button
              @click="showDeleteConfirmation = true"
              class="btn btn-danger"
            >
              Delete Account
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Delete Account Confirmation Modal -->
    <div v-if="showDeleteConfirmation" class="modal-overlay" @click="showDeleteConfirmation = false">
      <div class="modal-content" @click.stop>
        <div class="modal-header">
          <h3>Delete Account</h3>
          <button @click="showDeleteConfirmation = false" class="modal-close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>
        <div class="modal-body">
          <p>
            <strong>This action cannot be undone.</strong> This will permanently delete your account,
            repositories, and all associated data.
          </p>
          <p>
            Please type <strong>{{ currentUser?.username }}</strong> to confirm:
          </p>
          <input
            v-model="deleteConfirmation"
            type="text"
            class="form-control"
            placeholder="Enter your username"
          >
        </div>
        <div class="modal-footer">
          <button @click="showDeleteConfirmation = false" class="btn btn-secondary">
            Cancel
          </button>
          <button
            @click="deleteAccount"
            :disabled="deleteConfirmation !== currentUser?.username || deleting"
            class="btn btn-danger"
          >
            <span v-if="deleting">Deleting...</span>
            <span v-else>Delete Account</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, computed, watch, onMounted } from 'vue'
import { useStore } from 'vuex'
import { useRouter } from 'vue-router'
import { useErrorHandler } from '@/composables/useErrorHandler'
import { validators, FormValidator } from '@/utils/validation'
import api from '@/services/api'

export default {
  name: 'UserSettings',
  setup() {
    const store = useStore()
    const router = useRouter()
    const { handleError, handleSuccess } = useErrorHandler()

    // Reactive data
    const errors = ref({})
    const savingAccount = ref(false)
    const savingPassword = ref(false)
    const savingPrivacy = ref(false)
    const savingNotifications = ref(false)
    const deleting = ref(false)
    const showDeleteConfirmation = ref(false)
    const deleteConfirmation = ref('')

    // Password visibility
    const showCurrentPassword = ref(false)
    const showNewPassword = ref(false)

    // Form data
    const accountData = ref({
      username: '',
      email: ''
    })

    const passwordData = ref({
      current: '',
      new: '',
      confirm: ''
    })

    const privacyData = ref({
      profilePublic: true,
      showEmail: false,
      showActivity: true
    })

    const notificationData = ref({
      emailNotifications: true,
      repositoryUpdates: true,
      organizationInvites: true
    })

    // Computed properties
    const currentUser = computed(() => store.state.user)

    const isAccountFormValid = computed(() => {
      return !errors.value.email && accountData.value.email
    })

    const isPasswordFormValid = computed(() => {
      return !errors.value.currentPassword &&
             !errors.value.newPassword &&
             !errors.value.confirmPassword &&
             passwordData.value.current &&
             passwordData.value.new &&
             passwordData.value.confirm
    })

    const passwordStrength = computed(() => {
      const password = passwordData.value.new
      if (!password) return { score: 0, level: 'weak', text: '' }

      let score = 0
      let feedback = []

      // Length check
      if (password.length >= 8) score++
      else feedback.push('at least 8 characters')

      // Lowercase check
      if (/[a-z]/.test(password)) score++
      else feedback.push('lowercase letter')

      // Uppercase check
      if (/[A-Z]/.test(password)) score++
      else feedback.push('uppercase letter')

      // Number check
      if (/\d/.test(password)) score++
      else feedback.push('number')

      // Special character check
      if (/[^a-zA-Z0-9]/.test(password)) score++
      else feedback.push('special character')

      const levels = ['very-weak', 'weak', 'fair', 'good', 'strong']
      const texts = ['Very Weak', 'Weak', 'Fair', 'Good', 'Strong']

      return {
        score: Math.min(score, 4),
        level: levels[Math.min(score, 4)],
        text: score === 5 ? 'Strong' : `Missing: ${feedback.join(', ')}`
      }
    })

    // Form validators
    const accountValidator = new FormValidator({
      email: [validators.required, validators.email]
    })

    const passwordValidator = new FormValidator({
      currentPassword: [validators.required],
      newPassword: [validators.required, validators.password],
      confirmPassword: [validators.required, validators.confirmPassword(() => passwordData.value.new)]
    })

    // Methods
    const loadUserSettings = async () => {
      try {
        if (currentUser.value) {
          accountData.value = {
            username: currentUser.value.username,
            email: currentUser.value.email
          }
        }

        // Load privacy and notification settings
        const response = await api.get('/auth/settings')
        const settings = response.data

        privacyData.value = {
          profilePublic: settings.profile_public ?? true,
          showEmail: settings.show_email ?? false,
          showActivity: settings.show_activity ?? true
        }

        notificationData.value = {
          emailNotifications: settings.email_notifications ?? true,
          repositoryUpdates: settings.repository_updates ?? true,
          organizationInvites: settings.organization_invites ?? true
        }
      } catch (error) {
        console.error('Failed to load user settings:', error)
      }
    }

    const validateAccountForm = () => {
      const result = accountValidator.validate(accountData.value)
      errors.value = { ...errors.value, ...result.errors }
      return result.isValid
    }

    const validatePasswordForm = () => {
      const result = passwordValidator.validate(passwordData.value)
      errors.value = { ...errors.value, ...result.errors }
      return result.isValid
    }

    const updateAccountInfo = async () => {
      if (!validateAccountForm()) return

      savingAccount.value = true
      try {
        const response = await api.put('/auth/account', {
          email: accountData.value.email
        })

        store.commit('SET_USER', { ...currentUser.value, ...response.data })
        handleSuccess('Account information updated successfully')
      } catch (error) {
        handleError(error, { showToast: true })
      } finally {
        savingAccount.value = false
      }
    }

    const changePassword = async () => {
      if (!validatePasswordForm()) return

      savingPassword.value = true
      try {
        await api.put('/auth/password', {
          current_password: passwordData.value.current,
          new_password: passwordData.value.new
        })

        // Clear password form
        passwordData.value = { current: '', new: '', confirm: '' }
        handleSuccess('Password changed successfully')
      } catch (error) {
        handleError(error, { showToast: true })
      } finally {
        savingPassword.value = false
      }
    }

    const updatePrivacySettings = async () => {
      savingPrivacy.value = true
      try {
        await api.put('/auth/settings/privacy', {
          profile_public: privacyData.value.profilePublic,
          show_email: privacyData.value.showEmail,
          show_activity: privacyData.value.showActivity
        })

        handleSuccess('Privacy settings updated successfully')
      } catch (error) {
        handleError(error, { showToast: true })
      } finally {
        savingPrivacy.value = false
      }
    }

    const updateNotificationSettings = async () => {
      savingNotifications.value = true
      try {
        await api.put('/auth/settings/notifications', {
          email_notifications: notificationData.value.emailNotifications,
          repository_updates: notificationData.value.repositoryUpdates,
          organization_invites: notificationData.value.organizationInvites
        })

        handleSuccess('Notification settings updated successfully')
      } catch (error) {
        handleError(error, { showToast: true })
      } finally {
        savingNotifications.value = false
      }
    }

    const deleteAccount = async () => {
      if (deleteConfirmation.value !== currentUser.value?.username) return

      deleting.value = true
      try {
        await api.delete('/auth/account')

        // Logout and redirect
        await store.dispatch('logout')
        router.push('/')
        handleSuccess('Account deleted successfully')
      } catch (error) {
        handleError(error, { showToast: true })
      } finally {
        deleting.value = false
        showDeleteConfirmation.value = false
      }
    }

    // Watch for form changes
    watch(accountData, () => {
      // Clear account-related errors
      const { email, ...otherErrors } = errors.value
      errors.value = otherErrors
    }, { deep: true })

    watch(passwordData, () => {
      // Clear password-related errors
      const { currentPassword, newPassword, confirmPassword, ...otherErrors } = errors.value
      errors.value = otherErrors
    }, { deep: true })

    // Load initial data
    onMounted(loadUserSettings)

    return {
      // Reactive data
      errors,
      savingAccount,
      savingPassword,
      savingPrivacy,
      savingNotifications,
      deleting,
      showDeleteConfirmation,
      deleteConfirmation,
      showCurrentPassword,
      showNewPassword,
      accountData,
      passwordData,
      privacyData,
      notificationData,

      // Computed
      currentUser,
      isAccountFormValid,
      isPasswordFormValid,
      passwordStrength,

      // Methods
      updateAccountInfo,
      changePassword,
      updatePrivacySettings,
      updateNotificationSettings,
      deleteAccount
    }
  }
}
</script>

<style scoped>
.user-settings {
  max-width: 800px;
  margin: 0 auto;
  padding: 2rem;
}

.settings-header {
  margin-bottom: 3rem;
}

.settings-header h2 {
  font-size: 2rem;
  font-weight: 700;
  margin: 0 0 0.5rem 0;
  color: #333;
}

.settings-description {
  color: #666;
  font-size: 1.1rem;
  margin: 0;
}

.settings-content {
  display: flex;
  flex-direction: column;
  gap: 3rem;
}

.settings-section {
  background: white;
  border: 1px solid #e1e5e9;
  border-radius: 8px;
  padding: 2rem;
}

.section-header {
  margin-bottom: 2rem;
}

.section-header h3 {
  font-size: 1.25rem;
  font-weight: 600;
  margin: 0 0 0.5rem 0;
  color: #333;
}

.section-description {
  color: #666;
  margin: 0;
}

.settings-form {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.form-group {
  display: flex;
  flex-direction: column;
}

.form-label {
  font-weight: 500;
  color: #333;
  margin-bottom: 0.5rem;
}

.form-control {
  padding: 0.75rem;
  border: 1px solid #ced4da;
  border-radius: 6px;
  font-size: 1rem;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.form-control:focus {
  outline: none;
  border-color: #007bff;
  box-shadow: 0 0 0 3px rgba(0, 123, 255, 0.1);
}

.form-control:disabled {
  background-color: #f8f9fa;
  color: #6c757d;
}

.form-control.is-invalid {
  border-color: #dc3545;
}

.form-text {
  font-size: 0.875rem;
  color: #666;
  margin-top: 0.25rem;
}

.invalid-feedback {
  font-size: 0.875rem;
  color: #dc3545;
  margin-top: 0.25rem;
}

.password-input {
  position: relative;
}

.password-toggle {
  position: absolute;
  right: 0.75rem;
  top: 50%;
  transform: translateY(-50%);
  background: none;
  border: none;
  color: #666;
  cursor: pointer;
  padding: 0.25rem;
}

.eye-icon {
  width: 20px;
  height: 20px;
}

.password-strength {
  margin-top: 0.5rem;
}

.strength-bar {
  height: 4px;
  background: #e1e5e9;
  border-radius: 2px;
  overflow: hidden;
  margin-bottom: 0.25rem;
}

.strength-fill {
  height: 100%;
  transition: width 0.3s ease;
}

.strength-very-weak { background: #dc3545; }
.strength-weak { background: #fd7e14; }
.strength-fair { background: #ffc107; }
.strength-good { background: #20c997; }
.strength-strong { background: #28a745; }

.strength-text {
  font-size: 0.875rem;
  color: #666;
}

.checkbox-group {
  display: flex;
  align-items: flex-start;
  gap: 1rem;
}

.checkbox-label {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  cursor: pointer;
  width: 100%;
}

.checkbox-input {
  display: none;
}

.checkbox-custom {
  width: 20px;
  height: 20px;
  border: 2px solid #ced4da;
  border-radius: 4px;
  background: white;
  position: relative;
  flex-shrink: 0;
  margin-top: 2px;
  transition: all 0.2s ease;
}

.checkbox-input:checked + .checkbox-custom {
  background: #007bff;
  border-color: #007bff;
}

.checkbox-input:checked + .checkbox-custom::after {
  content: '';
  position: absolute;
  left: 6px;
  top: 2px;
  width: 6px;
  height: 10px;
  border: solid white;
  border-width: 0 2px 2px 0;
  transform: rotate(45deg);
}

.checkbox-content {
  flex: 1;
}

.checkbox-title {
  display: block;
  font-weight: 500;
  color: #333;
  margin-bottom: 0.25rem;
}

.checkbox-description {
  display: block;
  font-size: 0.875rem;
  color: #666;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 1rem;
}

.btn {
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 6px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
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

.btn-danger {
  background: #dc3545;
  color: white;
}

.btn-danger:hover:not(:disabled) {
  background: #c82333;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.danger-zone {
  border-color: #dc3545;
}

.danger-zone .section-header h3 {
  color: #dc3545;
}

.danger-actions {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.danger-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem;
  border: 1px solid #f8d7da;
  border-radius: 6px;
  background: #f8f9fa;
}

.danger-content h4 {
  margin: 0 0 0.5rem 0;
  color: #721c24;
  font-size: 1rem;
}

.danger-content p {
  margin: 0;
  color: #721c24;
  font-size: 0.875rem;
}

.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 1rem;
}

.modal-content {
  background: white;
  border-radius: 8px;
  max-width: 500px;
  width: 100%;
  max-height: 90vh;
  overflow-y: auto;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.5rem;
  border-bottom: 1px solid #e1e5e9;
}

.modal-header h3 {
  margin: 0;
  color: #333;
}

.modal-close {
  background: none;
  border: none;
  color: #666;
  cursor: pointer;
  padding: 0.25rem;
}

.modal-close svg {
  width: 20px;
  height: 20px;
}

.modal-body {
  padding: 1.5rem;
}

.modal-body p {
  margin: 0 0 1rem 0;
  color: #333;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 1rem;
  padding: 1.5rem;
  border-top: 1px solid #e1e5e9;
}

/* Mobile Responsive */
@media (max-width: 768px) {
  .user-settings {
    padding: 1rem;
  }

  .settings-section {
    padding: 1.5rem;
  }

  .danger-item {
    flex-direction: column;
    align-items: flex-start;
    gap: 1rem;
  }

  .modal-overlay {
    padding: 0.5rem;
  }

  .modal-header,
  .modal-body,
  .modal-footer {
    padding: 1rem;
  }

  .modal-footer {
    flex-direction: column;
  }

  .btn {
    width: 100%;
  }
}
</style>
