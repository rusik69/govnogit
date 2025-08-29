<template>
  <div class="organizations-view">
    <div class="organizations-header">
      <div class="header-content">
        <h1>Organizations</h1>
        <p>Manage and browse organizations</p>
      </div>
      <div class="header-actions">
        <button @click="showCreateModal = true" class="btn btn-primary">
          <i class="icon-plus"></i>
          New Organization
        </button>
      </div>
    </div>

    <div class="organizations-content">
      <!-- Search and Filters -->
      <div class="filters-section">
        <div class="search-bar">
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Search organizations..."
            class="search-input"
          >
        </div>
        <div class="filter-controls">
          <select v-model="sortBy" class="filter-select">
            <option value="updated">Recently Updated</option>
            <option value="created">Recently Created</option>
            <option value="name">Name</option>
            <option value="members">Most Members</option>
          </select>
          <select v-model="filterBy" class="filter-select">
            <option value="all">All Organizations</option>
            <option value="member">Member Of</option>
            <option value="owner">Owner Of</option>
          </select>
        </div>
      </div>

      <!-- Organizations Grid -->
      <div class="organizations-grid">
        <div
          v-for="organization in filteredOrganizations"
          :key="organization.id"
          class="organization-card"
          @click="viewOrganization(organization)"
        >
          <div class="card-header">
            <div class="organization-avatar">
              <img
                v-if="organization.avatar_url"
                :src="organization.avatar_url"
                :alt="organization.display_name || organization.name"
              >
              <div v-else class="avatar-placeholder">
                {{ (organization.display_name || organization.name || 'O').charAt(0).toUpperCase() }}
              </div>
            </div>
            <div class="organization-info">
              <h3 class="organization-name">
                {{ organization.display_name || organization.name }}
              </h3>
              <p class="organization-handle">@{{ organization.name }}</p>
            </div>
            <div class="role-badge" v-if="organization.user_role">
              <span :class="['badge', organization.user_role]">
                {{ organization.user_role }}
              </span>
            </div>
          </div>

          <div class="card-body">
            <p v-if="organization.description" class="organization-description">
              {{ organization.description }}
            </p>
            <p v-else class="no-description">No description provided</p>

            <div class="organization-meta">
              <div class="meta-item" v-if="organization.location">
                <i class="icon-location"></i>
                {{ organization.location }}
              </div>
              <div class="meta-item" v-if="organization.website">
                <i class="icon-link"></i>
                <a :href="organization.website" target="_blank" rel="noopener noreferrer" @click.stop>
                  Website
                </a>
              </div>
            </div>
          </div>

          <div class="card-footer">
            <div class="stats">
              <div class="stat-item">
                <i class="icon-users"></i>
                <span>{{ organization.members_count || 0 }} members</span>
              </div>
              <div class="stat-item">
                <i class="icon-repository"></i>
                <span>{{ organization.repositories_count || 0 }} repos</span>
              </div>
            </div>
            <div class="updated-time">
              Updated {{ formatRelativeTime(organization.updated_at) }}
            </div>
          </div>
        </div>

        <!-- Empty State -->
        <div v-if="!filteredOrganizations.length && !loading" class="empty-state">
          <div class="empty-icon">
            <i class="icon-organization"></i>
          </div>
          <h3>No organizations found</h3>
          <p v-if="searchQuery">
            No organizations match your search criteria.
          </p>
          <p v-else-if="filterBy !== 'all'">
            You are not {{ filterBy === 'member' ? 'a member of' : 'an owner of' }} any organizations yet.
          </p>
          <p v-else>
            You haven't joined any organizations yet.
          </p>
          <button @click="showCreateModal = true" class="btn btn-primary">
            <i class="icon-plus"></i>
            Create Organization
          </button>
        </div>
      </div>

      <!-- Pagination -->
      <div v-if="pagination.total > pagination.per_page" class="pagination">
        <button
          @click="changePage(pagination.current_page - 1)"
          :disabled="pagination.current_page <= 1 || loading"
          class="btn btn-secondary btn-sm"
        >
          <i class="icon-chevron-left"></i>
          Previous
        </button>

        <div class="page-info">
          Page {{ pagination.current_page }} of {{ Math.ceil(pagination.total / pagination.per_page) }}
        </div>

        <button
          @click="changePage(pagination.current_page + 1)"
          :disabled="pagination.current_page >= Math.ceil(pagination.total / pagination.per_page) || loading"
          class="btn btn-secondary btn-sm"
        >
          Next
          <i class="icon-chevron-right"></i>
        </button>
      </div>
    </div>

    <!-- Create Organization Modal -->
    <div v-if="showCreateModal" class="modal-overlay" @click="showCreateModal = false">
      <div class="modal" @click.stop>
        <div class="modal-header">
          <h3>Create Organization</h3>
          <button @click="showCreateModal = false" class="modal-close">
            <i class="icon-x"></i>
          </button>
        </div>
        <form @submit.prevent="handleCreateOrganization" class="modal-body">
          <div class="form-group">
            <label for="org_name" class="form-label">Organization Name *</label>
            <input
              id="org_name"
              v-model="createForm.name"
              type="text"
              class="form-input"
              :class="{ 'error': createErrors.name }"
              placeholder="my-organization"
              required
              :disabled="creating"
            >
            <div class="form-help">
              This will be your organization's unique identifier and cannot be changed later.
            </div>
            <div v-if="createErrors.name" class="form-error">{{ createErrors.name }}</div>
          </div>

          <div class="form-group">
            <label for="org_display_name" class="form-label">Display Name</label>
            <input
              id="org_display_name"
              v-model="createForm.display_name"
              type="text"
              class="form-input"
              :class="{ 'error': createErrors.display_name }"
              placeholder="My Organization"
              :disabled="creating"
            >
            <div class="form-help">
              A friendly name that will be displayed publicly.
            </div>
            <div v-if="createErrors.display_name" class="form-error">{{ createErrors.display_name }}</div>
          </div>

          <div class="form-group">
            <label for="org_description" class="form-label">Description</label>
            <textarea
              id="org_description"
              v-model="createForm.description"
              class="form-textarea"
              :class="{ 'error': createErrors.description }"
              placeholder="Tell us about your organization..."
              rows="3"
              :disabled="creating"
            ></textarea>
            <div v-if="createErrors.description" class="form-error">{{ createErrors.description }}</div>
          </div>
        </form>
        <div class="modal-footer">
          <button
            @click="showCreateModal = false"
            class="btn btn-secondary"
            :disabled="creating"
          >
            Cancel
          </button>
          <button
            @click="handleCreateOrganization"
            class="btn btn-primary"
            :disabled="creating || !createForm.name"
          >
            <LoadingSpinner v-if="creating" size="small" />
            <i v-else class="icon-plus"></i>
            {{ creating ? 'Creating...' : 'Create Organization' }}
          </button>
        </div>
      </div>
    </div>

    <LoadingSpinner v-if="loading" />
  </div>
</template>

<script>
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import organizationService from '@/services/organization'

export default {
  name: 'Organizations',
  components: {
    LoadingSpinner
  },
  data() {
    return {
      organizations: [],
      searchQuery: '',
      sortBy: 'updated',
      filterBy: 'all',
      pagination: {
        current_page: 1,
        per_page: 12,
        total: 0
      },
      loading: false,
      showCreateModal: false,
      createForm: {
        name: '',
        display_name: '',
        description: ''
      },
      createErrors: {},
      creating: false
    }
  },
  computed: {
    filteredOrganizations() {
      let filtered = this.organizations.slice()

      // Apply search filter
      if (this.searchQuery) {
        const query = this.searchQuery.toLowerCase()
        filtered = filtered.filter(org =>
          org.name.toLowerCase().includes(query) ||
          org.display_name?.toLowerCase().includes(query) ||
          org.description?.toLowerCase().includes(query)
        )
      }

      // Apply role filter
      if (this.filterBy !== 'all') {
        filtered = filtered.filter(org => {
          if (this.filterBy === 'owner') {
            return org.user_role === 'owner'
          } else if (this.filterBy === 'member') {
            return org.user_role && org.user_role !== 'owner'
          }
          return true
        })
      }

      // Apply sorting
      filtered.sort((a, b) => {
        let aValue, bValue

        switch (this.sortBy) {
        case 'name':
          aValue = (a.display_name || a.name).toLowerCase()
          bValue = (b.display_name || b.name).toLowerCase()
          return aValue > bValue ? 1 : -1
        case 'created':
          aValue = new Date(a.created_at)
          bValue = new Date(b.created_at)
          return bValue - aValue
        case 'updated':
          aValue = new Date(a.updated_at)
          bValue = new Date(b.updated_at)
          return bValue - aValue
        case 'members':
          aValue = a.members_count || 0
          bValue = b.members_count || 0
          return bValue - aValue
        default:
          return 0
        }
      })

      return filtered
    }
  },
  mounted() {
    this.loadOrganizations()
  },
  methods: {
    async loadOrganizations() {
      this.loading = true

      try {
        const params = {
          page: this.pagination.current_page,
          per_page: this.pagination.per_page
        }

        const result = await organizationService.getUserOrganizations(params)

        if (result.success) {
          this.organizations = result.data.organizations || []
          this.pagination = result.data.pagination || this.pagination
        } else {
          this.$store.dispatch('showErrorToast', result.error)
        }
      } catch (error) {
        console.error('Failed to load organizations:', error)
        this.$store.dispatch('showErrorToast', 'Failed to load organizations')
      } finally {
        this.loading = false
      }
    },

    viewOrganization(organization) {
      this.$router.push({
        name: 'Organization',
        params: { id: organization.id }
      })
    },

    changePage(page) {
      if (page >= 1 && page <= Math.ceil(this.pagination.total / this.pagination.per_page)) {
        this.pagination.current_page = page
        this.loadOrganizations()
      }
    },

    validateCreateForm() {
      this.createErrors = {}

      if (!this.createForm.name.trim()) {
        this.createErrors.name = 'Organization name is required'
      } else if (!/^[a-zA-Z0-9-_]+$/.test(this.createForm.name)) {
        this.createErrors.name = 'Organization name can only contain letters, numbers, hyphens, and underscores'
      } else if (this.createForm.name.length < 3) {
        this.createErrors.name = 'Organization name must be at least 3 characters'
      } else if (this.createForm.name.length > 50) {
        this.createErrors.name = 'Organization name must be less than 50 characters'
      }

      if (this.createForm.display_name && this.createForm.display_name.length > 100) {
        this.createErrors.display_name = 'Display name must be less than 100 characters'
      }

      if (this.createForm.description && this.createForm.description.length > 500) {
        this.createErrors.description = 'Description must be less than 500 characters'
      }

      return Object.keys(this.createErrors).length === 0
    },

    async handleCreateOrganization() {
      if (!this.validateCreateForm()) {
        return
      }

      this.creating = true

      try {
        const result = await organizationService.createOrganization(this.createForm)

        if (result.success) {
          this.$store.dispatch('showSuccessToast', 'Organization created successfully')
          this.showCreateModal = false
          this.createForm = { name: '', display_name: '', description: '' }
          this.createErrors = {}

          // Navigate to the new organization
          this.$router.push({
            name: 'Organization',
            params: { id: result.data.id }
          })
        } else {
          this.createErrors.name = result.error
        }
      } catch (error) {
        console.error('Failed to create organization:', error)
        this.$store.dispatch('showErrorToast', 'Failed to create organization')
      } finally {
        this.creating = false
      }
    },

    formatRelativeTime(dateString) {
      if (!dateString) return ''
      const date = new Date(dateString)
      const now = new Date()
      const diffInSeconds = Math.floor((now - date) / 1000)

      if (diffInSeconds < 60) return 'just now'
      if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`
      if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`
      if (diffInSeconds < 2592000) return `${Math.floor(diffInSeconds / 86400)}d ago`

      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      })
    }
  }
}
</script>

<style scoped>
.organizations-view {
  max-width: 1200px;
  margin: 0 auto;
  padding: 2rem;
}

.organizations-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 2rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid #e1e5e9;
}

.header-content h1 {
  margin: 0 0 0.5rem 0;
  font-size: 2rem;
  font-weight: 700;
  color: #24292f;
}

.header-content p {
  margin: 0;
  color: #656d76;
  font-size: 1.125rem;
}

.filters-section {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2rem;
  gap: 1rem;
}

.search-bar {
  flex: 1;
  max-width: 400px;
}

.search-input {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #d0d7de;
  border-radius: 6px;
  font-size: 0.875rem;
}

.filter-controls {
  display: flex;
  gap: 0.75rem;
}

.filter-select {
  padding: 0.5rem 0.75rem;
  border: 1px solid #d0d7de;
  border-radius: 6px;
  font-size: 0.875rem;
  background: white;
}

.organizations-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
  gap: 1.5rem;
  margin-bottom: 2rem;
}

.organization-card {
  background: white;
  border: 1px solid #d0d7de;
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;
  transition: all 0.2s;
}

.organization-card:hover {
  border-color: #0969da;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  transform: translateY(-2px);
}

.card-header {
  display: flex;
  align-items: flex-start;
  gap: 1rem;
  padding: 1.5rem 1.5rem 1rem 1.5rem;
}

.organization-avatar img {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  object-fit: cover;
}

.avatar-placeholder {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 1.25rem;
  font-weight: 600;
}

.organization-info {
  flex: 1;
  min-width: 0;
}

.organization-name {
  margin: 0 0 0.25rem 0;
  font-size: 1.125rem;
  font-weight: 600;
  color: #24292f;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.organization-handle {
  margin: 0;
  color: #656d76;
  font-size: 0.875rem;
}

.role-badge {
  flex-shrink: 0;
}

.badge {
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  font-size: 0.75rem;
  font-weight: 500;
  text-transform: capitalize;
}

.badge.owner {
  background: #fff5b4;
  color: #9a6700;
}

.badge.admin {
  background: #ffebe9;
  color: #cf222e;
}

.badge.maintainer {
  background: #ddf4ff;
  color: #0969da;
}

.badge.developer {
  background: #f0f9ff;
  color: #0969da;
}

.badge.guest {
  background: #f6f8fa;
  color: #656d76;
}

.card-body {
  padding: 0 1.5rem 1rem 1.5rem;
}

.organization-description {
  margin: 0 0 1rem 0;
  color: #24292f;
  font-size: 0.875rem;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.no-description {
  margin: 0 0 1rem 0;
  color: #656d76;
  font-size: 0.875rem;
  font-style: italic;
}

.organization-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  color: #656d76;
  font-size: 0.75rem;
}

.meta-item a {
  color: #0969da;
  text-decoration: none;
}

.meta-item a:hover {
  text-decoration: underline;
}

.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 1.5rem;
  background: #f6f8fa;
  border-top: 1px solid #e1e5e9;
}

.stats {
  display: flex;
  gap: 1rem;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  color: #656d76;
  font-size: 0.75rem;
}

.updated-time {
  color: #656d76;
  font-size: 0.75rem;
}

.empty-state {
  grid-column: 1 / -1;
  padding: 4rem 2rem;
  text-align: center;
  color: #656d76;
}

.empty-icon {
  font-size: 3rem;
  margin-bottom: 1rem;
  opacity: 0.5;
}

.empty-state h3 {
  margin: 0 0 0.5rem 0;
  font-size: 1.25rem;
  color: #24292f;
}

.empty-state p {
  margin: 0 0 1.5rem 0;
  line-height: 1.5;
}

.pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 1rem;
  padding: 1rem;
}

.page-info {
  color: #656d76;
  font-size: 0.875rem;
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

.btn-sm {
  padding: 0.5rem 0.75rem;
  font-size: 0.75rem;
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

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 1rem;
  padding: 1.5rem;
  border-top: 1px solid #e1e5e9;
  background: #f6f8fa;
}

@media (max-width: 768px) {
  .organizations-view {
    padding: 1rem;
  }

  .organizations-header {
    flex-direction: column;
    gap: 1rem;
    align-items: stretch;
  }

  .filters-section {
    flex-direction: column;
    align-items: stretch;
  }

  .filter-controls {
    flex-wrap: wrap;
  }

  .organizations-grid {
    grid-template-columns: 1fr;
  }

  .modal-footer {
    flex-direction: column;
  }
}
</style>
