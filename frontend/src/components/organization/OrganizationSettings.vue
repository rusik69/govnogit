<template>
  <div class="organization-settings">
    <div class="settings-header">
      <h1>Organization Settings</h1>
      <p>Manage your organization's profile and configuration</p>
    </div>

    <div class="settings-content">
      <form @submit.prevent="handleSubmit" class="settings-form">
        <div class="form-section">
          <h2>Basic Information</h2>

          <div class="form-group">
            <label for="name" class="form-label">Organization Name *</label>
            <input
              id="name"
              v-model="formData.name"
              type="text"
              class="form-input"
              :class="{ 'error': errors.name }"
              placeholder="my-organization"
              required
              :disabled="loading"
            >
            <div class="form-help">
              This is your organization's unique identifier. It cannot be changed after creation.
            </div>
            <div v-if="errors.name" class="form-error">{{ errors.name }}</div>
          </div>

          <div class="form-group">
            <label for="display_name" class="form-label">Display Name</label>
            <input
              id="display_name"
              v-model="formData.display_name"
              type="text"
              class="form-input"
              :class="{ 'error': errors.display_name }"
              placeholder="My Organization"
              :disabled="loading"
            >
            <div class="form-help">
              A friendly name for your organization that will be displayed publicly.
            </div>
            <div v-if="errors.display_name" class="form-error">{{ errors.display_name }}</div>
          </div>

          <div class="form-group">
            <label for="description" class="form-label">Description</label>
            <textarea
              id="description"
              v-model="formData.description"
              class="form-textarea"
              :class="{ 'error': errors.description }"
              placeholder="Tell us about your organization..."
              rows="4"
              :disabled="loading"
            ></textarea>
            <div class="form-help">
              A brief description of what your organization does.
            </div>
            <div v-if="errors.description" class="form-error">{{ errors.description }}</div>
          </div>
        </div>

        <div class="form-section">
          <h2>Profile</h2>

          <div class="form-group">
            <label for="avatar_url" class="form-label">Avatar URL</label>
            <div class="avatar-input-group">
              <div class="avatar-preview">
                <img
                  v-if="formData.avatar_url"
                  :src="formData.avatar_url"
                  :alt="formData.display_name || formData.name"
                  class="avatar-image"
                  @error="handleAvatarError"
                >
                <div v-else class="avatar-placeholder">
                  {{ (formData.display_name || formData.name || 'O').charAt(0).toUpperCase() }}
                </div>
              </div>
              <div class="avatar-input">
                <input
                  id="avatar_url"
                  v-model="formData.avatar_url"
                  type="url"
                  class="form-input"
                  :class="{ 'error': errors.avatar_url }"
                  placeholder="https://example.com/avatar.jpg"
                  :disabled="loading"
                >
                <div class="form-help">
                  URL to your organization's avatar image. Should be a square image for best results.
                </div>
                <div v-if="errors.avatar_url" class="form-error">{{ errors.avatar_url }}</div>
              </div>
            </div>
          </div>

          <div class="form-group">
            <label for="website" class="form-label">Website</label>
            <input
              id="website"
              v-model="formData.website"
              type="url"
              class="form-input"
              :class="{ 'error': errors.website }"
              placeholder="https://example.com"
              :disabled="loading"
            >
            <div class="form-help">
              Your organization's website or homepage.
            </div>
            <div v-if="errors.website" class="form-error">{{ errors.website }}</div>
          </div>

          <div class="form-group">
            <label for="location" class="form-label">Location</label>
            <input
              id="location"
              v-model="formData.location"
              type="text"
              class="form-input"
              :class="{ 'error': errors.location }"
              placeholder="San Francisco, CA"
              :disabled="loading"
            >
            <div class="form-help">
              Where your organization is based.
            </div>
            <div v-if="errors.location" class="form-error">{{ errors.location }}</div>
          </div>
        </div>

        <div class="form-actions">
          <button
            type="submit"
            class="btn btn-primary"
            :disabled="loading || !hasChanges"
          >
            <LoadingSpinner v-if="loading" size="small" />
            <i v-else class="icon-save"></i>
            {{ loading ? 'Saving...' : 'Save Changes' }}
          </button>
          <button
            type="button"
            @click="resetForm"
            class="btn btn-secondary"
            :disabled="loading"
          >
            Reset
          </button>
        </div>
      </form>

      <div class="danger-zone" v-if="canDeleteOrganization">
        <h2>Danger Zone</h2>
        <div class="danger-section">
          <div class="danger-info">
            <h3>Delete Organization</h3>
            <p>
              Permanently delete this organization and all of its repositories.
              This action cannot be undone.
            </p>
          </div>
          <button
            @click="showDeleteConfirmation = true"
            class="btn btn-danger"
            :disabled="loading"
          >
            <i class="icon-trash"></i>
            Delete Organization
          </button>
        </div>
      </div>
    </div>

    <!-- Delete Confirmation Modal -->
    <div v-if="showDeleteConfirmation" class="modal-overlay" @click="showDeleteConfirmation = false">
      <div class="modal" @click.stop>
        <div class="modal-header">
          <h3>Delete Organization</h3>
          <button @click="showDeleteConfirmation = false" class="modal-close">
            <i class="icon-x"></i>
          </button>
        </div>
        <div class="modal-body">
          <p>
            Are you sure you want to delete <strong>{{ organization.display_name || organization.name }}</strong>?
          </p>
          <p>
            This will permanently delete the organization and all of its repositories.
            This action cannot be undone.
          </p>
          <div class="confirmation-input">
            <label for="delete_confirmation">
              Type <strong>{{ organization.name }}</strong> to confirm:
            </label>
            <input
              id="delete_confirmation"
              v-model="deleteConfirmation"
              type="text"
              class="form-input"
              :placeholder="organization.name"
            >
          </div>
        </div>
        <div class="modal-footer">
          <button
            @click="showDeleteConfirmation = false"
            class="btn btn-secondary"
          >
            Cancel
          </button>
          <button
            @click="handleDelete"
            class="btn btn-danger"
            :disabled="deleteConfirmation !== organization.name || deleting"
          >
            <LoadingSpinner v-if="deleting" size="small" />
            <i v-else class="icon-trash"></i>
            {{ deleting ? 'Deleting...' : 'Delete Organization' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'

export default {
  name: 'OrganizationSettings',
  components: {
    LoadingSpinner
  },
  props: {
    organization: {
      type: Object,
      required: true
    },
    loading: {
      type: Boolean,
      default: false
    },
    userRole: {
      type: String,
      default: 'guest'
    }
  },
  emits: ['update-organization', 'delete-organization'],
  data() {
    return {
      formData: {
        name: '',
        display_name: '',
        description: '',
        avatar_url: '',
        website: '',
        location: ''
      },
      originalData: {},
      errors: {},
      showDeleteConfirmation: false,
      deleteConfirmation: '',
      deleting: false
    }
  },
  computed: {
    hasChanges() {
      return Object.keys(this.formData).some(key =>
        this.formData[key] !== this.originalData[key]
      )
    },
    canDeleteOrganization() {
      return this.userRole === 'owner'
    }
  },
  watch: {
    organization: {
      immediate: true,
      handler(newOrg) {
        if (newOrg) {
          this.initializeForm()
        }
      }
    }
  },
  methods: {
    initializeForm() {
      this.formData = {
        name: this.organization.name || '',
        display_name: this.organization.display_name || '',
        description: this.organization.description || '',
        avatar_url: this.organization.avatar_url || '',
        website: this.organization.website || '',
        location: this.organization.location || ''
      }
      this.originalData = { ...this.formData }
      this.errors = {}
    },
    validateForm() {
      this.errors = {}

      if (!this.formData.name.trim()) {
        this.errors.name = 'Organization name is required'
      } else if (!/^[a-zA-Z0-9-_]+$/.test(this.formData.name)) {
        this.errors.name = 'Organization name can only contain letters, numbers, hyphens, and underscores'
      }

      if (this.formData.display_name && this.formData.display_name.length > 100) {
        this.errors.display_name = 'Display name must be less than 100 characters'
      }

      if (this.formData.description && this.formData.description.length > 500) {
        this.errors.description = 'Description must be less than 500 characters'
      }

      if (this.formData.website && !this.isValidUrl(this.formData.website)) {
        this.errors.website = 'Please enter a valid URL'
      }

      if (this.formData.avatar_url && !this.isValidUrl(this.formData.avatar_url)) {
        this.errors.avatar_url = 'Please enter a valid URL'
      }

      return Object.keys(this.errors).length === 0
    },
    isValidUrl(string) {
      try {
        new URL(string)
        return true
      } catch (_) {
        return false
      }
    },
    handleSubmit() {
      if (!this.validateForm()) {
        return
      }

      const changes = {}
      Object.keys(this.formData).forEach(key => {
        if (this.formData[key] !== this.originalData[key]) {
          changes[key] = this.formData[key]
        }
      })

      if (Object.keys(changes).length > 0) {
        this.$emit('update-organization', changes)
      }
    },
    resetForm() {
      this.formData = { ...this.originalData }
      this.errors = {}
    },
    handleAvatarError() {
      this.errors.avatar_url = 'Failed to load avatar image'
    },
    async handleDelete() {
      if (this.deleteConfirmation !== this.organization.name) {
        return
      }

      this.deleting = true
      try {
        await this.$emit('delete-organization')
        this.showDeleteConfirmation = false
      } catch (error) {
        console.error('Failed to delete organization:', error)
      } finally {
        this.deleting = false
      }
    }
  }
}
</script>

<style scoped>
.organization-settings {
  max-width: 800px;
  margin: 0 auto;
  padding: 2rem;
}

.settings-header {
  margin-bottom: 2rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid #e1e5e9;
}

.settings-header h1 {
  margin: 0 0 0.5rem 0;
  font-size: 2rem;
  font-weight: 700;
  color: #24292f;
}

.settings-header p {
  margin: 0;
  color: #656d76;
  font-size: 1.125rem;
}

.settings-form {
  background: white;
  border: 1px solid #d0d7de;
  border-radius: 12px;
  overflow: hidden;
}

.form-section {
  padding: 2rem;
  border-bottom: 1px solid #e1e5e9;
}

.form-section:last-child {
  border-bottom: none;
}

.form-section h2 {
  margin: 0 0 1.5rem 0;
  font-size: 1.25rem;
  font-weight: 600;
  color: #24292f;
}

.form-group {
  margin-bottom: 1.5rem;
}

.form-group:last-child {
  margin-bottom: 0;
}

.form-label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: 500;
  color: #24292f;
}

.form-input,
.form-textarea {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #d0d7de;
  border-radius: 6px;
  font-size: 0.875rem;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.form-input:focus,
.form-textarea:focus {
  outline: none;
  border-color: #0969da;
  box-shadow: 0 0 0 3px rgba(9, 105, 218, 0.1);
}

.form-input.error,
.form-textarea.error {
  border-color: #da3633;
}

.form-input:disabled,
.form-textarea:disabled {
  background: #f6f8fa;
  color: #656d76;
  cursor: not-allowed;
}

.form-help {
  margin-top: 0.25rem;
  font-size: 0.75rem;
  color: #656d76;
  line-height: 1.4;
}

.form-error {
  margin-top: 0.25rem;
  font-size: 0.75rem;
  color: #da3633;
}

.avatar-input-group {
  display: flex;
  gap: 1rem;
  align-items: flex-start;
}

.avatar-preview {
  flex-shrink: 0;
}

.avatar-image {
  width: 80px;
  height: 80px;
  border-radius: 12px;
  object-fit: cover;
  border: 1px solid #d0d7de;
}

.avatar-placeholder {
  width: 80px;
  height: 80px;
  border-radius: 12px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 2rem;
  font-weight: 600;
  border: 1px solid #d0d7de;
}

.avatar-input {
  flex: 1;
}

.form-actions {
  display: flex;
  gap: 1rem;
  padding: 1.5rem 2rem;
  background: #f6f8fa;
  border-top: 1px solid #e1e5e9;
}

.danger-zone {
  margin-top: 2rem;
  background: white;
  border: 1px solid #da3633;
  border-radius: 12px;
  overflow: hidden;
}

.danger-zone h2 {
  margin: 0;
  padding: 1rem 1.5rem;
  background: #fff5f5;
  border-bottom: 1px solid #da3633;
  font-size: 1.125rem;
  font-weight: 600;
  color: #da3633;
}

.danger-section {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.5rem;
}

.danger-info h3 {
  margin: 0 0 0.5rem 0;
  font-size: 1rem;
  font-weight: 600;
  color: #24292f;
}

.danger-info p {
  margin: 0;
  color: #656d76;
  font-size: 0.875rem;
  line-height: 1.4;
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  border: 1px solid transparent;
  border-radius: 6px;
  font-size: 0.875rem;
  font-weight: 500;
  text-decoration: none;
  cursor: pointer;
  transition: all 0.2s;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-primary {
  background: #2da44e;
  color: white;
  border-color: #2da44e;
}

.btn-primary:hover:not(:disabled) {
  background: #2c974b;
  border-color: #2c974b;
}

.btn-secondary {
  background: #f6f8fa;
  color: #24292f;
  border-color: #d0d7de;
}

.btn-secondary:hover:not(:disabled) {
  background: #f3f4f6;
  border-color: #d0d7de;
}

.btn-danger {
  background: #da3633;
  color: white;
  border-color: #da3633;
}

.btn-danger:hover:not(:disabled) {
  background: #b62324;
  border-color: #b62324;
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
}

.modal {
  background: white;
  border-radius: 12px;
  max-width: 500px;
  width: 90%;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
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
  font-size: 1.25rem;
  font-weight: 600;
  color: #24292f;
}

.modal-close {
  background: none;
  border: none;
  padding: 0.5rem;
  cursor: pointer;
  color: #656d76;
  border-radius: 4px;
}

.modal-close:hover {
  background: #f6f8fa;
}

.modal-body {
  padding: 1.5rem;
}

.modal-body p {
  margin: 0 0 1rem 0;
  color: #24292f;
  line-height: 1.5;
}

.confirmation-input {
  margin-top: 1.5rem;
}

.confirmation-input label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: 500;
  color: #24292f;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 1rem;
  padding: 1.5rem;
  border-top: 1px solid #e1e5e9;
  background: #f6f8fa;
}

@media (max-width: 768px) {
  .organization-settings {
    padding: 1rem;
  }

  .avatar-input-group {
    flex-direction: column;
  }

  .danger-section {
    flex-direction: column;
    gap: 1rem;
    align-items: stretch;
  }

  .form-actions {
    flex-direction: column;
  }

  .modal-footer {
    flex-direction: column;
  }
}
</style>
