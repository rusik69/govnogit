<template>
  <div class="repository-form">
    <div class="form-header">
      <h2>{{ isEdit ? 'Edit Repository' : 'Create New Repository' }}</h2>
      <p>{{ isEdit ? 'Update repository settings' : 'Start a new project with version control' }}</p>
    </div>

    <form @submit.prevent="handleSubmit" novalidate>
      <div v-if="globalError" class="alert alert-error">
        {{ globalError }}
      </div>

      <div class="form-section">
        <h3>Repository Details</h3>

        <div v-if="!isEdit" class="form-group">
          <label>Owner</label>
          <div class="owner-selector">
            <div class="owner-options">
              <label class="owner-option">
                <input
                  type="radio"
                  value="user"
                  v-model="formData.ownerType"
                  @change="onOwnerTypeChange"
                  :disabled="loading"
                >
                <div class="owner-content">
                  <div class="owner-avatar">
                    <img v-if="user?.avatar_url" :src="user.avatar_url" :alt="user?.username || 'User'">
                    <div v-else class="avatar-placeholder">{{ (user?.username || 'U').charAt(0).toUpperCase() }}</div>
                  </div>
                  <div class="owner-info">
                    <div class="owner-name">{{ user?.username }}</div>
                    <div class="owner-description">Personal repository</div>
                  </div>
                </div>
              </label>

              <div v-if="userOrganizations.length > 0" class="organization-options">
                <label
                  v-for="org in userOrganizations"
                  :key="org.id"
                  class="owner-option"
                >
                  <input
                    type="radio"
                    value="organization"
                    v-model="formData.ownerType"
                    @change="onOwnerTypeChange(org)"
                    :disabled="loading"
                  >
                  <div class="owner-content">
                    <div class="owner-avatar">
                      <img v-if="org.avatar_url" :src="org.avatar_url" :alt="org.name">
                      <div v-else class="avatar-placeholder">{{ (org.name || 'O').charAt(0).toUpperCase() }}</div>
                    </div>
                    <div class="owner-info">
                      <div class="owner-name">{{ org.name }}</div>
                      <div class="owner-description">{{ org.description || 'Organization repository' }}</div>
                    </div>
                  </div>
                </label>
              </div>
            </div>
          </div>
          <p class="help-text">
            Choose who will own this repository. You can transfer ownership later.
          </p>
        </div>

        <div class="form-group" :class="{ 'has-error': hasError('name') }">
          <label for="repo-name">
            Repository Name <span class="required">*</span>
          </label>
          <div class="input-with-prefix">
            <span class="input-prefix">{{ ownerPrefix }}/</span>
            <input
              type="text"
              id="repo-name"
              v-model="formData.name"
              @blur="validateField('name')"
              @input="onNameInput"
              :disabled="loading || (isEdit && !allowNameChange)"
              :class="{ 'error': hasError('name') }"
              placeholder="my-awesome-project"
              autocomplete="off"
            >
          </div>
          <span v-if="hasError('name')" class="error-message">
            {{ getError('name') }}
          </span>
          <span v-else class="help-text">
            Use lowercase letters, numbers, dots, hyphens, and underscores
          </span>
        </div>

        <div class="form-group" :class="{ 'has-error': hasError('description') }">
          <label for="repo-description">Description</label>
          <textarea
            id="repo-description"
            v-model="formData.description"
            @blur="validateField('description')"
            @input="clearFieldError('description')"
            :disabled="loading"
            :class="{ 'error': hasError('description') }"
            placeholder="A brief description of your project"
            maxlength="500"
          ></textarea>
          <div class="character-count">
            {{ (formData.description || '').length }}/500 characters
          </div>
          <span v-if="hasError('description')" class="error-message">
            {{ getError('description') }}
          </span>
        </div>

        <div class="form-group">
          <label>Visibility</label>
          <div class="radio-group">
            <label class="radio-option">
              <input
                type="radio"
                value="public"
                v-model="formData.visibility"
                :disabled="loading"
              >
              <div class="radio-content">
                <div class="radio-header">
                  <span class="radio-icon">🌍</span>
                  <span class="radio-title">Public</span>
                </div>
                <p class="radio-description">
                  Anyone can see this repository. You choose who can commit.
                </p>
              </div>
            </label>

            <label class="radio-option">
              <input
                type="radio"
                value="private"
                v-model="formData.visibility"
                :disabled="loading"
              >
              <div class="radio-content">
                <div class="radio-header">
                  <span class="radio-icon">🔒</span>
                  <span class="radio-title">Private</span>
                </div>
                <p class="radio-description">
                  You choose who can see and commit to this repository.
                </p>
              </div>
            </label>
          </div>
        </div>
      </div>

      <div v-if="!isEdit" class="form-section">
        <h3>Initialize Repository</h3>

        <div class="form-group">
          <label class="checkbox-label">
            <input
              type="checkbox"
              v-model="formData.initializeWithReadme"
              :disabled="loading"
            >
            <span class="checkmark"></span>
            Add a README file
          </label>
          <p class="help-text">
            This is where you can write a long description for your project.
          </p>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label for="gitignore-template">Add .gitignore</label>
            <select
              id="gitignore-template"
              v-model="formData.gitignoreTemplate"
              :disabled="loading"
            >
              <option value="">None</option>
              <optgroup label="Popular Languages">
                <option value="Node">Node.js</option>
                <option value="Python">Python</option>
                <option value="Java">Java</option>
                <option value="Go">Go</option>
                <option value="Rust">Rust</option>
                <option value="C++">C++</option>
                <option value="C#">C#</option>
                <option value="Ruby">Ruby</option>
                <option value="PHP">PHP</option>
              </optgroup>
              <optgroup label="Frameworks">
                <option value="Vue">Vue.js</option>
                <option value="React">React</option>
                <option value="Angular">Angular</option>
                <option value="Django">Django</option>
                <option value="Rails">Ruby on Rails</option>
              </optgroup>
              <optgroup label="Tools">
                <option value="VisualStudioCode">VS Code</option>
                <option value="JetBrains">JetBrains IDEs</option>
                <option value="macOS">macOS</option>
                <option value="Windows">Windows</option>
                <option value="Linux">Linux</option>
              </optgroup>
            </select>
            <p class="help-text">
              Choose which files not to track in version control.
            </p>
          </div>

          <div class="form-group">
            <label for="license-template">Choose a license</label>
            <select
              id="license-template"
              v-model="formData.licenseTemplate"
              :disabled="loading"
            >
              <option value="">None</option>
              <optgroup label="Open Source Licenses">
                <option value="mit">MIT License</option>
                <option value="apache-2.0">Apache License 2.0</option>
                <option value="gpl-3.0">GNU General Public License v3.0</option>
                <option value="bsd-3-clause">BSD 3-Clause License</option>
                <option value="bsd-2-clause">BSD 2-Clause License</option>
                <option value="lgpl-2.1">GNU Lesser General Public License v2.1</option>
                <option value="mpl-2.0">Mozilla Public License 2.0</option>
              </optgroup>
              <optgroup label="Other">
                <option value="unlicense">The Unlicense</option>
                <option value="cc0-1.0">Creative Commons Zero v1.0 Universal</option>
              </optgroup>
            </select>
            <p class="help-text">
              A license tells others what they can and can't do with your code.
            </p>
          </div>
        </div>

        <div class="form-group">
          <label for="default-branch">Default branch name</label>
          <input
            type="text"
            id="default-branch"
            v-model="formData.defaultBranch"
            :disabled="loading"
            placeholder="main"
          >
          <p class="help-text">
            The default branch is considered the "base" branch in your repository.
          </p>
        </div>
      </div>

      <div v-if="isEdit" class="form-section">
        <h3>Repository Settings</h3>

        <div class="form-group">
          <label class="checkbox-label">
            <input
              type="checkbox"
              v-model="formData.archived"
              :disabled="loading"
              data-testid="archive-checkbox"
            >
            <span class="checkmark"></span>
            Archive this repository
          </label>
          <p class="help-text">
            Archived repositories are read-only and cannot be modified.
          </p>
        </div>
      </div>

      <div class="form-actions">
        <button
          type="button"
          class="btn-secondary"
          @click="$emit('cancel')"
          :disabled="loading"
          data-testid="cancel-button"
        >
          Cancel
        </button>
        <button
          type="submit"
          class="btn-primary"
          :disabled="loading || !isFormValid"
          :data-testid="isEdit ? 'update-button' : 'create-button'"
        >
          <span v-if="loading">
            {{ isEdit ? 'Updating...' : 'Creating...' }}
          </span>
          <span v-else>
            {{ isEdit ? 'Update Repository' : 'Create Repository' }}
          </span>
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
  name: 'RepositoryForm',
  emits: ['submit', 'cancel'],
  props: {
    repository: {
      type: Object,
      default: null
    },
    loading: {
      type: Boolean,
      default: false
    },
    error: {
      type: String,
      default: null
    },
    allowNameChange: {
      type: Boolean,
      default: false
    }
  },
  data() {
    return {
      formData: {
        name: '',
        description: '',
        visibility: 'private',
        ownerType: 'user',
        ownerId: null,
        initializeWithReadme: false,
        gitignoreTemplate: '',
        licenseTemplate: '',
        defaultBranch: 'main',
        archived: false
      },
      validationErrors: {},
      nameCheckTimer: null,
      userOrganizations: [],
      selectedOrganization: null
    }
  },
  computed: {
    ...mapState(['user']),

    isEdit() {
      return !!this.repository
    },

    globalError() {
      return this.error
    },

    ownerPrefix() {
      if (this.formData.ownerType === 'organization' && this.selectedOrganization) {
        return this.selectedOrganization.name
      }
      return this.user?.username || 'username'
    },

    isFormValid() {
      return !this.hasError('name') &&
             !this.hasError('description') &&
             this.formData.name.trim() !== ''
    }
  },
  methods: {
    validateField(fieldName) {
      this.clearFieldError(fieldName)

      if (fieldName === 'name') {
        const errors = repositoryService.validateRepositoryName(this.formData.name)
        if (errors.length > 0) {
          this.validationErrors = { ...this.validationErrors, name: errors[0] }
        }
      } else if (fieldName === 'description') {
        if (this.formData.description && this.formData.description.length > 500) {
          this.validationErrors = {
            ...this.validationErrors,
            description: 'Description cannot be longer than 500 characters'
          }
        }
      }
    },

    clearFieldError(fieldName) {
      delete this.validationErrors[fieldName]
    },

    hasError(fieldName) {
      return !!this.validationErrors[fieldName]
    },

    getError(fieldName) {
      return this.validationErrors[fieldName] || null
    },

    onNameInput() {
      this.clearFieldError('name')

      // Debounced validation
      clearTimeout(this.nameCheckTimer)
      this.nameCheckTimer = setTimeout(() => {
        this.validateField('name')
      }, 300)
    },

    validateForm() {
      this.validationErrors = {}

      this.validateField('name')
      this.validateField('description')

      return Object.keys(this.validationErrors).length === 0
    },

    handleSubmit() {
      if (!this.validateForm()) {
        return
      }

      const submitData = {
        name: this.formData.name.trim(),
        description: this.formData.description?.trim() || '',
        visibility: this.formData.visibility
      }

      if (!this.isEdit) {
        submitData.initializeWithReadme = this.formData.initializeWithReadme
        submitData.gitignoreTemplate = this.formData.gitignoreTemplate
        submitData.licenseTemplate = this.formData.licenseTemplate
        submitData.defaultBranch = this.formData.defaultBranch || 'main'
        submitData.ownerType = this.formData.ownerType

        if (this.formData.ownerType === 'organization' && this.selectedOrganization) {
          submitData.ownerId = this.selectedOrganization.id
        }
      } else {
        submitData.archived = this.formData.archived
        if (this.allowNameChange) {
          submitData.name = this.formData.name.trim()
        }
      }

      this.$emit('submit', submitData)
    },

    onOwnerTypeChange(organization = null) {
      if (this.formData.ownerType === 'organization' && organization) {
        this.selectedOrganization = organization
        this.formData.ownerId = organization.id
      } else {
        this.selectedOrganization = null
        this.formData.ownerId = null
      }
    },

    async loadUserOrganizations() {
      try {
        const result = await organizationService.getUserOrganizations()
        if (result.success) {
          this.userOrganizations = result.data.filter(org =>
            org.role === 'owner' || org.role === 'admin' || org.role === 'maintainer'
          )
        }
      } catch (error) {
        console.error('Failed to load user organizations:', error)
      }
    },

    resetForm() {
      this.formData = {
        name: '',
        description: '',
        visibility: 'private',
        ownerType: 'user',
        ownerId: null,
        initializeWithReadme: false,
        gitignoreTemplate: '',
        licenseTemplate: '',
        defaultBranch: 'main',
        archived: false
      }
      this.validationErrors = {}
      this.selectedOrganization = null
    },

    populateForm() {
      if (this.repository) {
        this.formData = {
          name: this.repository.name || '',
          description: this.repository.description || '',
          visibility: this.repository.visibility || 'private',
          ownerType: this.repository.owner_type || 'user',
          ownerId: this.repository.owner_id || null,
          initializeWithReadme: false,
          gitignoreTemplate: '',
          licenseTemplate: '',
          defaultBranch: this.repository.default_branch || 'main',
          archived: this.repository.archived || false
        }

        // Set selected organization if repository is owned by organization
        if (this.repository.owner_type === 'organization' && this.repository.organization) {
          this.selectedOrganization = this.repository.organization
        }
      } else {
        this.resetForm()
      }
    }
  },

  watch: {
    repository: {
      handler() {
        this.populateForm()
      },
      immediate: true
    }
  },

  async mounted() {
    if (!this.isEdit) {
      await this.loadUserOrganizations()
    }
  },

  beforeUnmount() {
    if (this.nameCheckTimer) {
      clearTimeout(this.nameCheckTimer)
    }
  }
}
</script>

<style scoped>
.repository-form {
  max-width: 800px;
  margin: 0 auto;
  padding: var(--space-8);
}

.form-header {
  text-align: center;
  margin-bottom: var(--space-12);
}

.form-header h2 {
  margin: 0 0 var(--space-2) 0;
  color: var(--color-text-primary);
  font-size: var(--font-size-2xl);
  font-weight: var(--font-weight-semibold);
}

.form-header p {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: var(--font-size-base);
}

.form-section {
  margin-bottom: var(--space-12);
  padding: var(--space-8);
  border: 1px solid var(--color-border-light);
  border-radius: var(--radius-lg);
  background: var(--color-bg-secondary);
}

.form-section h3 {
  margin: 0 0 var(--space-6) 0;
  color: var(--color-text-primary);
  font-size: var(--font-size-xl);
  font-weight: var(--font-weight-semibold);
}

.alert {
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  margin-bottom: var(--space-8);
  font-size: var(--font-size-sm);
}

.alert-error {
  background: var(--color-error-light);
  color: var(--color-error-dark);
  border: 1px solid var(--color-error);
}

.form-group {
  margin-bottom: var(--space-8);
}

.form-group.has-error label {
  color: var(--color-error);
}

.form-group label {
  display: block;
  margin-bottom: var(--space-2);
  font-weight: var(--font-weight-medium);
  color: var(--input-text);
}

.required {
  color: var(--color-error);
}

.input-with-prefix {
  display: flex;
  align-items: center;
  border: 2px solid var(--input-border);
  border-radius: var(--radius-lg);
  overflow: hidden;
  background: var(--input-bg);
}

.input-prefix {
  padding: var(--space-3-5) var(--space-4);
  background-color: var(--color-bg-tertiary);
  border-right: 1px solid var(--input-border);
  color: var(--color-text-secondary);
  font-weight: var(--font-weight-medium);
  white-space: nowrap;
}

.input-with-prefix input {
  flex: 1;
  border: none;
  padding: var(--space-3-5) var(--space-4);
  font-size: var(--font-size-base);
  background: transparent;
  color: var(--input-text);
}

.input-with-prefix input::placeholder {
  color: var(--input-placeholder);
}

.input-with-prefix:focus-within {
  border-color: var(--input-border-focus);
  box-shadow: var(--shadow-focus);
}

.form-group input,
.form-group textarea,
.form-group select {
  width: 100%;
  padding: var(--space-3-5);
  border: 2px solid var(--input-border);
  border-radius: var(--radius-lg);
  font-size: var(--font-size-base);
  background: var(--input-bg);
  color: var(--input-text);
  transition: var(--transition-colors);
}

.form-group input::placeholder,
.form-group textarea::placeholder {
  color: var(--input-placeholder);
}

.form-group input:focus,
.form-group textarea:focus,
.form-group select:focus {
  outline: none;
  border-color: var(--input-border-focus);
  box-shadow: var(--shadow-focus);
}

.form-group input.error,
.form-group textarea.error {
  border-color: var(--color-error);
}

.form-group input.error:focus,
.form-group textarea.error:focus {
  box-shadow: var(--shadow-focus-error);
}

.form-group input:disabled,
.form-group textarea:disabled,
.form-group select:disabled {
  background-color: var(--input-disabled-bg);
  color: var(--input-disabled-text);
  opacity: 0.6;
}

.form-group textarea {
  min-height: 100px;
  resize: vertical;
}

.character-count {
  text-align: right;
  font-size: var(--font-size-xs);
  color: var(--color-text-muted);
  margin-top: var(--space-1);
}

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-6);
}

.radio-group {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.radio-option {
  display: flex;
  align-items: flex-start;
  padding: var(--space-4);
  border: 2px solid var(--color-border-light);
  border-radius: var(--radius-lg);
  cursor: pointer;
  transition: var(--transition-colors);
  background: var(--card-bg);
}

.radio-option:hover {
  border-color: var(--color-primary);
  background-color: var(--color-primary-light);
}

.radio-option input[type="radio"] {
  margin: var(--space-1) var(--space-4) 0 0;
  width: auto;
  accent-color: var(--color-primary);
}

.radio-option input[type="radio"]:checked + .radio-content {
  color: var(--color-primary);
}

.radio-content {
  flex: 1;
}

.radio-header {
  display: flex;
  align-items: center;
  margin-bottom: var(--space-2);
}

.radio-icon {
  margin-right: var(--space-2);
  font-size: var(--font-size-lg);
}

.radio-title {
  font-weight: var(--font-weight-semibold);
  font-size: var(--font-size-base);
}

.radio-description {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: 0.875rem;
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

.help-text {
  display: block;
  color: #6c757d;
  font-size: 0.875rem;
  margin-top: 0.25rem;
  line-height: 1.4;
}

.error-message {
  display: block;
  color: #dc3545;
  font-size: 0.875rem;
  margin-top: 0.25rem;
}

.form-actions {
  display: flex;
  gap: 1rem;
  justify-content: flex-end;
  margin-top: 3rem;
  padding-top: 2rem;
  border-top: 1px solid #e1e5e9;
}

.btn-primary,
.btn-secondary {
  padding: 0.875rem 1.5rem;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  font-weight: 500;
  font-size: 1rem;
  transition: all 0.2s;
}

.btn-primary {
  background: linear-gradient(135deg, #007bff 0%, #0056b3 100%);
  color: white;
}

.btn-primary:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(0,123,255,0.3);
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  transform: none;
}

.btn-secondary {
  background-color: #6c757d;
  color: white;
}

.btn-secondary:hover:not(:disabled) {
  background-color: #545b62;
}

.owner-selector {
  margin-top: 0.5rem;
}

.owner-options {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.owner-option {
  display: flex;
  align-items: flex-start;
  padding: 1rem;
  border: 2px solid #e1e5e9;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.owner-option:hover {
  border-color: #007bff;
  background-color: #f8f9ff;
}

.owner-option input[type="radio"] {
  margin: 0.25rem 1rem 0 0;
  width: auto;
}

.owner-option input[type="radio"]:checked + .owner-content {
  color: #007bff;
}

.owner-content {
  display: flex;
  align-items: center;
  flex: 1;
}

.owner-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  margin-right: 0.75rem;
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
  font-size: 0.875rem;
}

.owner-info {
  flex: 1;
}

.owner-name {
  font-weight: 600;
  font-size: 1rem;
  margin-bottom: 0.25rem;
}

.owner-description {
  color: #666;
  font-size: 0.875rem;
}

.organization-options {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

@media (max-width: 768px) {
  .repository-form {
    padding: 1rem;
  }

  .form-section {
    padding: 1.5rem;
  }

  .form-row {
    grid-template-columns: 1fr;
  }

  .form-actions {
    justify-content: stretch;
  }

  .form-actions > * {
    flex: 1;
  }

  .owner-content {
    flex-direction: column;
    align-items: flex-start;
    text-align: left;
  }

  .owner-avatar {
    margin-right: 0;
    margin-bottom: 0.5rem;
  }
}
</style>
