<template>
  <div class="repository-transfer">
    <div class="transfer-header">
      <h2>Transfer Repository Ownership</h2>
      <p>Transfer "{{ repository.name }}" to a different owner</p>
    </div>

    <div class="current-owner">
      <h3>Current Owner</h3>
      <div class="owner-display">
        <div class="owner-avatar">
          <img v-if="currentOwner.avatar_url" :src="currentOwner.avatar_url" :alt="currentOwner.name">
          <div v-else class="avatar-placeholder">{{ (currentOwner.name || 'O').charAt(0).toUpperCase() }}</div>
        </div>
        <div class="owner-info">
          <div class="owner-name">{{ currentOwner.name }}</div>
          <div class="owner-type">{{ repository.owner_type === 'organization' ? 'Organization' : 'Personal' }}</div>
        </div>
      </div>
    </div>

    <form @submit.prevent="handleTransfer" class="transfer-form">
      <div v-if="error" class="alert alert-error">
        {{ error }}
      </div>

      <div class="form-section">
        <h3>New Owner</h3>

        <div class="form-group">
          <label>Transfer to</label>
          <div class="transfer-options">
            <label class="transfer-option">
              <input
                type="radio"
                value="user"
                v-model="transferData.targetType"
                @change="onTargetTypeChange"
                :disabled="loading"
              >
              <div class="option-content">
                <span class="option-icon">👤</span>
                <div class="option-info">
                  <div class="option-title">User</div>
                  <div class="option-description">Transfer to another user account</div>
                </div>
              </div>
            </label>

            <label class="transfer-option">
              <input
                type="radio"
                value="organization"
                v-model="transferData.targetType"
                @change="onTargetTypeChange"
                :disabled="loading"
              >
              <div class="option-content">
                <span class="option-icon">🏢</span>
                <div class="option-info">
                  <div class="option-title">Organization</div>
                  <div class="option-description">Transfer to an organization</div>
                </div>
              </div>
            </label>
          </div>
        </div>

        <div v-if="transferData.targetType === 'user'" class="form-group">
          <label for="target-username">Username</label>
          <input
            type="text"
            id="target-username"
            v-model="transferData.targetUsername"
            :disabled="loading"
            placeholder="Enter username"
            @input="searchUsers"
          >
          <div v-if="userSearchResults.length > 0" class="search-results">
            <div
              v-for="user in userSearchResults"
              :key="user.id"
              class="search-result"
              @click="selectUser(user)"
            >
              <div class="result-avatar">
                <img v-if="user.avatar_url" :src="user.avatar_url" :alt="user.username">
                <div v-else class="avatar-placeholder">{{ (user.username || 'U').charAt(0).toUpperCase() }}</div>
              </div>
              <div class="result-info">
                <div class="result-name">{{ user.username }}</div>
                <div class="result-email">{{ user.email }}</div>
              </div>
            </div>
          </div>
        </div>

        <div v-if="transferData.targetType === 'organization'" class="form-group">
          <label>Select Organization</label>
          <div class="organization-list">
            <label
              v-for="org in availableOrganizations"
              :key="org.id"
              class="organization-option"
            >
              <input
                type="radio"
                :value="org.id"
                v-model="transferData.targetId"
                :disabled="loading"
              >
              <div class="org-content">
                <div class="org-avatar">
                  <img v-if="org.avatar_url" :src="org.avatar_url" :alt="org.name">
                  <div v-else class="avatar-placeholder">{{ (org.name || 'O').charAt(0).toUpperCase() }}</div>
                </div>
                <div class="org-info">
                  <div class="org-name">{{ org.name }}</div>
                  <div class="org-description">{{ org.description || 'No description' }}</div>
                  <div class="org-role">Your role: {{ org.role }}</div>
                </div>
              </div>
            </label>
          </div>
        </div>
      </div>

      <div class="warning-section">
        <div class="warning-box">
          <h4>⚠️ Important Notice</h4>
          <ul>
            <li>This action cannot be undone</li>
            <li>You will lose admin access to this repository</li>
            <li>All collaborators and settings will be preserved</li>
            <li>The new owner will have full control over the repository</li>
          </ul>
        </div>
      </div>

      <div class="confirmation-section">
        <div class="form-group">
          <label class="checkbox-label">
            <input
              type="checkbox"
              v-model="transferData.confirmed"
              :disabled="loading"
            >
            <span class="checkmark"></span>
            I understand that this action cannot be undone
          </label>
        </div>

        <div class="form-group">
          <label for="confirmation-text">
            Type "{{ repository.name }}" to confirm
          </label>
          <input
            type="text"
            id="confirmation-text"
            v-model="transferData.confirmationText"
            :disabled="loading"
            placeholder="Repository name"
          >
        </div>
      </div>

      <div class="form-actions">
        <button
          type="button"
          class="btn-secondary"
          @click="$emit('cancel')"
          :disabled="loading"
        >
          Cancel
        </button>
        <button
          type="submit"
          class="btn-danger"
          :disabled="!canTransfer || loading"
        >
          <span v-if="loading">Transferring...</span>
          <span v-else>Transfer Repository</span>
        </button>
      </div>
    </form>
  </div>
</template>

<script>
import repositoryService from '@/services/repository'
import organizationService from '@/services/organization'
import { mapState } from 'vuex'

export default {
  name: 'RepositoryTransfer',
  emits: ['transfer', 'cancel'],
  props: {
    repository: {
      type: Object,
      required: true
    },
    loading: {
      type: Boolean,
      default: false
    }
  },
  data() {
    return {
      transferData: {
        targetType: 'user',
        targetId: null,
        targetUsername: '',
        confirmed: false,
        confirmationText: ''
      },
      availableOrganizations: [],
      userSearchResults: [],
      searchTimer: null,
      error: null
    }
  },
  computed: {
    ...mapState(['user']),

    currentOwner() {
      if (this.repository.owner_type === 'organization') {
        return {
          name: this.repository.organization?.name || 'Organization',
          avatar_url: this.repository.organization?.avatar_url
        }
      }
      return {
        name: this.repository.owner?.username || this.user?.username,
        avatar_url: this.repository.owner?.avatar_url || this.user?.avatar_url
      }
    },

    canTransfer() {
      const hasTarget = this.transferData.targetType === 'user'
        ? this.transferData.targetUsername.trim() !== ''
        : this.transferData.targetId !== null

      return hasTarget &&
             this.transferData.confirmed &&
             this.transferData.confirmationText === this.repository.name
    }
  },
  methods: {
    onTargetTypeChange() {
      this.transferData.targetId = null
      this.transferData.targetUsername = ''
      this.userSearchResults = []
      this.error = null
    },

    async searchUsers() {
      if (this.transferData.targetUsername.length < 2) {
        this.userSearchResults = []
        return
      }

      clearTimeout(this.searchTimer)
      this.searchTimer = setTimeout(async () => {
        try {
          // This would be implemented in the repository service
          const result = await repositoryService.searchUsers(this.transferData.targetUsername)
          if (result.success) {
            this.userSearchResults = result.data.filter(user => user.id !== this.user.id)
          }
        } catch (error) {
          console.error('Failed to search users:', error)
        }
      }, 300)
    },

    selectUser(user) {
      this.transferData.targetUsername = user.username
      this.transferData.targetId = user.id
      this.userSearchResults = []
    },

    async loadAvailableOrganizations() {
      try {
        const result = await organizationService.getUserOrganizations()
        if (result.success) {
          // Only show organizations where user has owner or admin role
          this.availableOrganizations = result.data.filter(org =>
            org.role === 'owner' || org.role === 'admin'
          )
        }
      } catch (error) {
        console.error('Failed to load organizations:', error)
      }
    },

    async handleTransfer() {
      if (!this.canTransfer) return

      this.error = null

      try {
        const transferData = {
          targetType: this.transferData.targetType,
          targetId: this.transferData.targetId
        }

        if (this.transferData.targetType === 'user') {
          transferData.targetUsername = this.transferData.targetUsername
        }

        this.$emit('transfer', transferData)
      } catch (error) {
        this.error = error.message || 'Failed to transfer repository'
      }
    }
  },

  async mounted() {
    await this.loadAvailableOrganizations()
  },

  beforeUnmount() {
    if (this.searchTimer) {
      clearTimeout(this.searchTimer)
    }
  }
}
</script>

<style scoped>
.repository-transfer {
  max-width: 600px;
  margin: 0 auto;
  padding: 2rem;
}

.transfer-header {
  text-align: center;
  margin-bottom: 2rem;
}

.transfer-header h2 {
  margin: 0 0 0.5rem 0;
  color: #333;
  font-size: 1.75rem;
}

.transfer-header p {
  margin: 0;
  color: #666;
  font-size: 1rem;
}

.current-owner {
  margin-bottom: 2rem;
  padding: 1.5rem;
  background: #f8f9fa;
  border-radius: 8px;
  border: 1px solid #e1e5e9;
}

.current-owner h3 {
  margin: 0 0 1rem 0;
  color: #333;
  font-size: 1.125rem;
}

.owner-display {
  display: flex;
  align-items: center;
}

.owner-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  margin-right: 1rem;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}

.owner-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-placeholder {
  width: 100%;
  height: 100%;
  background: linear-gradient(135deg, #007bff, #0056b3);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  font-size: 1rem;
}

.owner-info {
  flex: 1;
}

.owner-name {
  font-weight: 600;
  font-size: 1.125rem;
  margin-bottom: 0.25rem;
}

.owner-type {
  color: #666;
  font-size: 0.875rem;
}

.transfer-form {
  margin-top: var(--space-8);
}

.form-section {
  margin-bottom: var(--space-8);
  padding: var(--space-6);
  border: 1px solid var(--color-border-light);
  border-radius: var(--radius-lg);
  background: var(--color-bg-secondary);
}

.form-section h3 {
  margin: 0 0 var(--space-6) 0;
  color: var(--color-text-primary);
  font-size: var(--font-size-xl);
}

.alert {
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  margin-bottom: var(--space-6);
  font-size: var(--font-size-sm);
}

.alert-error {
  background: var(--color-error-light);
  color: var(--color-error-dark);
  border: 1px solid var(--color-error);
}

.form-group {
  margin-bottom: var(--space-6);
}

.form-group label {
  display: block;
  margin-bottom: var(--space-2);
  font-weight: var(--font-weight-medium);
  color: var(--input-text);
}

.form-group input[type="text"] {
  width: 100%;
  padding: var(--space-3);
  border: 2px solid var(--input-border);
  border-radius: var(--radius-md);
  font-size: var(--font-size-base);
  background: var(--input-bg);
  color: var(--input-text);
  transition: var(--transition-colors);
}

.form-group input[type="text"]::placeholder {
  color: var(--input-placeholder);
}

.form-group input[type="text"]:focus {
  outline: none;
  border-color: var(--input-border-focus);
  box-shadow: var(--shadow-focus);
}

.transfer-options {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.transfer-option {
  display: flex;
  align-items: center;
  padding: var(--space-4);
  border: 2px solid var(--color-border-light);
  border-radius: var(--radius-lg);
  cursor: pointer;
  transition: var(--transition-colors);
  background: var(--card-bg);
}

.transfer-option:hover {
  border-color: var(--color-primary);
  background-color: var(--color-primary-light);
}

.transfer-option input[type="radio"] {
  margin: 0 var(--space-4) 0 0;
  width: auto;
  accent-color: var(--color-primary);
}

.option-content {
  display: flex;
  align-items: center;
  flex: 1;
}

.option-icon {
  font-size: 1.5rem;
  margin-right: 1rem;
}

.option-info {
  flex: 1;
}

.option-title {
  font-weight: 600;
  margin-bottom: 0.25rem;
}

.option-description {
  color: #666;
  font-size: 0.875rem;
}

.search-results {
  position: relative;
  background: white;
  border: 1px solid #e1e5e9;
  border-radius: 6px;
  margin-top: 0.5rem;
  max-height: 200px;
  overflow-y: auto;
}

.search-result {
  display: flex;
  align-items: center;
  padding: 0.75rem;
  cursor: pointer;
  border-bottom: 1px solid #f1f3f4;
}

.search-result:hover {
  background-color: #f8f9fa;
}

.search-result:last-child {
  border-bottom: none;
}

.result-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  margin-right: 0.75rem;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}

.result-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.result-info {
  flex: 1;
}

.result-name {
  font-weight: 500;
  margin-bottom: 0.25rem;
}

.result-email {
  color: #666;
  font-size: 0.875rem;
}

.organization-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.organization-option {
  display: flex;
  align-items: center;
  padding: 1rem;
  border: 2px solid #e1e5e9;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.organization-option:hover {
  border-color: #007bff;
  background-color: #f8f9ff;
}

.organization-option input[type="radio"] {
  margin: 0 1rem 0 0;
  width: auto;
}

.org-content {
  display: flex;
  align-items: center;
  flex: 1;
}

.org-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  margin-right: 1rem;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}

.org-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.org-info {
  flex: 1;
}

.org-name {
  font-weight: 600;
  margin-bottom: 0.25rem;
}

.org-description {
  color: #666;
  font-size: 0.875rem;
  margin-bottom: 0.25rem;
}

.org-role {
  color: #007bff;
  font-size: 0.75rem;
  font-weight: 500;
}

.warning-section {
  margin-bottom: 2rem;
}

.warning-box {
  padding: 1.5rem;
  background: #fff3cd;
  border: 1px solid #ffeaa7;
  border-radius: 8px;
}

.warning-box h4 {
  margin: 0 0 1rem 0;
  color: #856404;
  font-size: 1.125rem;
}

.warning-box ul {
  margin: 0;
  padding-left: 1.5rem;
  color: #856404;
}

.warning-box li {
  margin-bottom: 0.5rem;
}

.confirmation-section {
  margin-bottom: 2rem;
  padding: 1.5rem;
  border: 2px solid #dc3545;
  border-radius: 8px;
  background: #f8f9fa;
}

.checkbox-label {
  display: flex;
  align-items: center;
  cursor: pointer;
  font-weight: 500;
}

.checkbox-label input[type="checkbox"] {
  margin: 0 0.75rem 0 0;
  width: auto;
}

.form-actions {
  display: flex;
  gap: 1rem;
  justify-content: flex-end;
  margin-top: 2rem;
  padding-top: 1.5rem;
  border-top: 1px solid #e1e5e9;
}

.btn-secondary,
.btn-danger {
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-weight: 500;
  font-size: 1rem;
  transition: all 0.2s;
}

.btn-secondary {
  background-color: #6c757d;
  color: white;
}

.btn-secondary:hover:not(:disabled) {
  background-color: #545b62;
}

.btn-danger {
  background-color: #dc3545;
  color: white;
}

.btn-danger:hover:not(:disabled) {
  background-color: #c82333;
}

.btn-danger:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

@media (max-width: 768px) {
  .repository-transfer {
    padding: 1rem;
  }

  .form-section {
    padding: 1rem;
  }

  .transfer-options {
    gap: 0.75rem;
  }

  .form-actions {
    justify-content: stretch;
  }

  .form-actions > * {
    flex: 1;
  }
}
</style>
