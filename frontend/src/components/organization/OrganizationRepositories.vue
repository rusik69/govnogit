<template>
  <div class="organization-repositories">
    <div class="repositories-header">
      <div class="header-content">
        <h1>Repositories</h1>
        <p>Manage organization repositories and access</p>
      </div>
      <div class="header-actions">
        <button
          v-if="canCreateRepository"
          @click="$emit('create-repository')"
          class="btn btn-primary"
        >
          <i class="icon-plus"></i>
          New Repository
        </button>
      </div>
    </div>

    <div class="repositories-content">
      <!-- Filters and Search -->
      <div class="filters-section">
        <div class="search-bar">
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Search repositories..."
            class="search-input"
          >
        </div>
        <div class="filter-controls">
          <select v-model="visibilityFilter" class="filter-select">
            <option value="">All Repositories</option>
            <option value="public">Public</option>
            <option value="private">Private</option>
          </select>
          <select v-model="sortBy" class="filter-select">
            <option value="updated">Recently Updated</option>
            <option value="created">Recently Created</option>
            <option value="name">Name</option>
            <option value="stars">Most Stars</option>
            <option value="size">Size</option>
          </select>
          <select v-model="sortOrder" class="filter-select">
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </select>
        </div>
      </div>

      <!-- Repository Stats -->
      <div class="stats-section">
        <div class="stat-item">
          <span class="stat-value">{{ stats.total || 0 }}</span>
          <span class="stat-label">Total Repositories</span>
        </div>
        <div class="stat-item">
          <span class="stat-value">{{ stats.public || 0 }}</span>
          <span class="stat-label">Public</span>
        </div>
        <div class="stat-item">
          <span class="stat-value">{{ stats.private || 0 }}</span>
          <span class="stat-label">Private</span>
        </div>
        <div class="stat-item">
          <span class="stat-value">{{ formatSize(stats.total_size || 0) }}</span>
          <span class="stat-label">Total Size</span>
        </div>
      </div>

      <!-- Repository List -->
      <div class="repositories-list">
        <div
          v-for="repository in filteredRepositories"
          :key="repository.id"
          class="repository-item"
          @click="$emit('view-repository', repository)"
        >
          <div class="repository-info">
            <div class="repository-header">
              <h3 class="repository-name">
                <i class="icon-repository"></i>
                {{ repository.name }}
              </h3>
              <div class="repository-badges">
                <span :class="['visibility-badge', repository.visibility]">
                  <i :class="repository.visibility === 'public' ? 'icon-globe' : 'icon-lock'"></i>
                  {{ repository.visibility }}
                </span>
                <span v-if="repository.is_archived" class="archived-badge">
                  <i class="icon-archive"></i>
                  Archived
                </span>
              </div>
            </div>

            <p v-if="repository.description" class="repository-description">
              {{ repository.description }}
            </p>

            <div class="repository-meta">
              <div class="meta-stats">
                <span v-if="repository.language" class="meta-item">
                  <span class="language-dot" :style="{ backgroundColor: getLanguageColor(repository.language) }"></span>
                  {{ repository.language }}
                </span>
                <span class="meta-item">
                  <i class="icon-star"></i>
                  {{ repository.stars_count || 0 }}
                </span>
                <span class="meta-item">
                  <i class="icon-fork"></i>
                  {{ repository.forks_count || 0 }}
                </span>
                <span class="meta-item">
                  <i class="icon-storage"></i>
                  {{ formatSize(repository.size || 0) }}
                </span>
              </div>
              <div class="meta-dates">
                <span class="meta-item">
                  Updated {{ formatRelativeTime(repository.updated_at) }}
                </span>
              </div>
            </div>
          </div>

          <div class="repository-actions" @click.stop>
            <div class="action-buttons">
              <button
                @click="$emit('view-repository', repository)"
                class="btn btn-secondary btn-sm"
              >
                <i class="icon-eye"></i>
                View
              </button>
              <button
                v-if="canManageRepository(repository)"
                @click="$emit('edit-repository', repository)"
                class="btn btn-secondary btn-sm"
              >
                <i class="icon-settings"></i>
                Settings
              </button>
              <div class="dropdown" v-if="canManageRepository(repository)">
                <button
                  @click="toggleDropdown(repository.id)"
                  class="btn btn-secondary btn-sm dropdown-toggle"
                >
                  <i class="icon-more"></i>
                </button>
                <div
                  v-if="activeDropdown === repository.id"
                  class="dropdown-menu"
                >
                  <button
                    @click="$emit('transfer-repository', repository)"
                    class="dropdown-item"
                  >
                    <i class="icon-transfer"></i>
                    Transfer
                  </button>
                  <button
                    @click="toggleArchiveRepository(repository)"
                    class="dropdown-item"
                  >
                    <i :class="repository.is_archived ? 'icon-unarchive' : 'icon-archive'"></i>
                    {{ repository.is_archived ? 'Unarchive' : 'Archive' }}
                  </button>
                  <div class="dropdown-divider"></div>
                  <button
                    @click="confirmDeleteRepository(repository)"
                    class="dropdown-item danger"
                  >
                    <i class="icon-trash"></i>
                    Delete
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div v-if="!filteredRepositories.length && !loading" class="empty-state">
          <div class="empty-icon">
            <i class="icon-repository"></i>
          </div>
          <h3>No repositories found</h3>
          <p v-if="searchQuery || visibilityFilter">
            No repositories match your search criteria.
          </p>
          <p v-else>
            This organization doesn't have any repositories yet.
          </p>
          <button
            v-if="canCreateRepository && !searchQuery && !visibilityFilter"
            @click="$emit('create-repository')"
            class="btn btn-primary"
          >
            <i class="icon-plus"></i>
            Create your first repository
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

    <!-- Delete Repository Confirmation -->
    <div v-if="repositoryToDelete" class="modal-overlay" @click="repositoryToDelete = null">
      <div class="modal" @click.stop>
        <div class="modal-header">
          <h3>Delete Repository</h3>
          <button @click="repositoryToDelete = null" class="modal-close">
            <i class="icon-x"></i>
          </button>
        </div>
        <div class="modal-body">
          <p>
            Are you sure you want to delete
            <strong>{{ repositoryToDelete.name }}</strong>?
          </p>
          <p>
            This action cannot be undone. All repository data, including code,
            issues, and commit history will be permanently deleted.
          </p>
          <div class="confirmation-input">
            <label for="delete_confirmation">
              Type <strong>{{ repositoryToDelete.name }}</strong> to confirm:
            </label>
            <input
              id="delete_confirmation"
              v-model="deleteConfirmation"
              type="text"
              class="form-input"
              :placeholder="repositoryToDelete.name"
            >
          </div>
        </div>
        <div class="modal-footer">
          <button
            @click="repositoryToDelete = null"
            class="btn btn-secondary"
            :disabled="deleting"
          >
            Cancel
          </button>
          <button
            @click="handleDeleteRepository"
            class="btn btn-danger"
            :disabled="deleteConfirmation !== repositoryToDelete.name || deleting"
          >
            <LoadingSpinner v-if="deleting" size="small" />
            <i v-else class="icon-trash"></i>
            {{ deleting ? 'Deleting...' : 'Delete Repository' }}
          </button>
        </div>
      </div>
    </div>

    <LoadingSpinner v-if="loading" />
  </div>
</template>

<script>
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'

export default {
  name: 'OrganizationRepositories',
  components: {
    LoadingSpinner
  },
  props: {
    organization: {
      type: Object,
      required: true
    },
    repositories: {
      type: Array,
      default: () => []
    },
    stats: {
      type: Object,
      default: () => ({})
    },
    pagination: {
      type: Object,
      default: () => ({
        current_page: 1,
        per_page: 20,
        total: 0
      })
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
  emits: [
    'create-repository',
    'view-repository',
    'edit-repository',
    'transfer-repository',
    'archive-repository',
    'delete-repository',
    'change-page',
    'update-filters'
  ],
  data() {
    return {
      searchQuery: '',
      visibilityFilter: '',
      sortBy: 'updated',
      sortOrder: 'desc',
      activeDropdown: null,
      repositoryToDelete: null,
      deleteConfirmation: '',
      deleting: false,
      languageColors: {
        JavaScript: '#f1e05a',
        TypeScript: '#2b7489',
        Python: '#3572A5',
        Java: '#b07219',
        Go: '#00ADD8',
        Rust: '#dea584',
        PHP: '#4F5D95',
        Ruby: '#701516',
        'C++': '#f34b7d',
        C: '#555555',
        'C#': '#239120',
        Swift: '#ffac45',
        Kotlin: '#F18E33',
        Dart: '#00B4AB',
        Shell: '#89e051',
        HTML: '#e34c26',
        CSS: '#1572B6',
        Vue: '#4FC08D',
        React: '#61DAFB'
      }
    }
  },
  computed: {
    filteredRepositories() {
      const repositories = Array.isArray(this.repositories) ? this.repositories : []
      let filtered = repositories.slice()

      // Apply search filter
      if (this.searchQuery) {
        const query = this.searchQuery.toLowerCase()
        filtered = filtered.filter(repo =>
          repo.name.toLowerCase().includes(query) ||
          repo.description?.toLowerCase().includes(query)
        )
      }

      // Apply visibility filter
      if (this.visibilityFilter) {
        filtered = filtered.filter(repo => repo.visibility === this.visibilityFilter)
      }

      // Apply sorting
      filtered.sort((a, b) => {
        let aValue, bValue

        switch (this.sortBy) {
        case 'name':
          aValue = a.name.toLowerCase()
          bValue = b.name.toLowerCase()
          break
        case 'created':
          aValue = new Date(a.created_at)
          bValue = new Date(b.created_at)
          break
        case 'updated':
          aValue = new Date(a.updated_at)
          bValue = new Date(b.updated_at)
          break
        case 'stars':
          aValue = a.stars_count || 0
          bValue = b.stars_count || 0
          break
        case 'size':
          aValue = a.size || 0
          bValue = b.size || 0
          break
        default:
          return 0
        }

        if (this.sortOrder === 'asc') {
          return aValue > bValue ? 1 : -1
        } else {
          return aValue < bValue ? 1 : -1
        }
      })

      return filtered
    },
    canCreateRepository() {
      return ['owner', 'admin', 'maintainer', 'developer'].includes(this.userRole)
    }
  },
  watch: {
    searchQuery() {
      this.emitFiltersUpdate()
    },
    visibilityFilter() {
      this.emitFiltersUpdate()
    },
    sortBy() {
      this.emitFiltersUpdate()
    },
    sortOrder() {
      this.emitFiltersUpdate()
    }
  },
  mounted() {
    // Close dropdown when clicking outside
    document.addEventListener('click', this.closeDropdown)
  },
  beforeUnmount() {
    document.removeEventListener('click', this.closeDropdown)
  },
  methods: {
    canManageRepository(repository) {
      return ['owner', 'admin', 'maintainer'].includes(this.userRole)
    },
    toggleDropdown(repositoryId) {
      this.activeDropdown = this.activeDropdown === repositoryId ? null : repositoryId
    },
    closeDropdown() {
      this.activeDropdown = null
    },
    toggleArchiveRepository(repository) {
      this.$emit('archive-repository', {
        id: repository.id,
        archived: !repository.is_archived
      })
      this.closeDropdown()
    },
    confirmDeleteRepository(repository) {
      this.repositoryToDelete = repository
      this.deleteConfirmation = ''
      this.closeDropdown()
    },
    async handleDeleteRepository() {
      if (this.deleteConfirmation !== this.repositoryToDelete.name) {
        return
      }

      this.deleting = true
      try {
        await this.$emit('delete-repository', this.repositoryToDelete.id)
        this.repositoryToDelete = null
        this.deleteConfirmation = ''
      } catch (error) {
        console.error('Failed to delete repository:', error)
      } finally {
        this.deleting = false
      }
    },
    changePage(page) {
      if (page >= 1 && page <= Math.ceil(this.pagination.total / this.pagination.per_page)) {
        this.$emit('change-page', page)
      }
    },
    emitFiltersUpdate() {
      this.$emit('update-filters', {
        search: this.searchQuery,
        visibility: this.visibilityFilter,
        sort: this.sortBy,
        order: this.sortOrder
      })
    },
    getLanguageColor(language) {
      return this.languageColors[language] || '#586069'
    },
    formatSize(bytes) {
      if (!bytes) return '0 B'
      const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
      const i = Math.floor(Math.log(bytes) / Math.log(1024))
      return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`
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
.organization-repositories {
  max-width: 1200px;
  margin: 0 auto;
  padding: 2rem;
}

.repositories-header {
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
  margin-bottom: 1.5rem;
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

.stats-section {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 1rem;
  margin-bottom: 2rem;
}

.stat-item {
  background: white;
  border: 1px solid #d0d7de;
  border-radius: 8px;
  padding: 1rem;
  text-align: center;
}

.stat-value {
  display: block;
  font-size: 1.5rem;
  font-weight: 700;
  color: #24292f;
  line-height: 1;
}

.stat-label {
  display: block;
  margin-top: 0.25rem;
  font-size: 0.75rem;
  color: #656d76;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.repositories-list {
  background: white;
  border: 1px solid #d0d7de;
  border-radius: 12px;
  overflow: hidden;
}

.repository-item {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 1.5rem;
  border-bottom: 1px solid #f6f8fa;
  cursor: pointer;
  transition: background-color 0.2s;
}

.repository-item:hover {
  background: #f6f8fa;
}

.repository-item:last-child {
  border-bottom: none;
}

.repository-info {
  flex: 1;
  min-width: 0;
}

.repository-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 0.5rem;
}

.repository-name {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 600;
  color: #0969da;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.repository-badges {
  display: flex;
  gap: 0.5rem;
}

.visibility-badge {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  font-size: 0.75rem;
  font-weight: 500;
  text-transform: capitalize;
}

.visibility-badge.public {
  background: #dafbe1;
  color: #1a7f37;
}

.visibility-badge.private {
  background: #fff8c5;
  color: #9a6700;
}

.archived-badge {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  font-size: 0.75rem;
  font-weight: 500;
  background: #f6f8fa;
  color: #656d76;
}

.repository-description {
  margin: 0 0 1rem 0;
  color: #656d76;
  font-size: 0.875rem;
  line-height: 1.4;
}

.repository-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 1rem;
}

.meta-stats,
.meta-dates {
  display: flex;
  gap: 1rem;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  color: #656d76;
  font-size: 0.75rem;
}

.language-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.repository-actions {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  margin-left: 1rem;
}

.action-buttons {
  display: flex;
  gap: 0.5rem;
}

.dropdown {
  position: relative;
}

.dropdown-toggle {
  padding: 0.375rem 0.5rem !important;
}

.dropdown-menu {
  position: absolute;
  top: 100%;
  right: 0;
  background: white;
  border: 1px solid #d0d7de;
  border-radius: 6px;
  box-shadow: 0 8px 24px rgba(140, 149, 159, 0.2);
  z-index: 100;
  min-width: 150px;
  margin-top: 0.25rem;
}

.dropdown-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  padding: 0.5rem 0.75rem;
  border: none;
  background: none;
  text-align: left;
  font-size: 0.875rem;
  color: #24292f;
  cursor: pointer;
  transition: background-color 0.2s;
}

.dropdown-item:hover {
  background: #f6f8fa;
}

.dropdown-item.danger {
  color: #da3633;
}

.dropdown-item.danger:hover {
  background: #ffebe9;
}

.dropdown-divider {
  height: 1px;
  background: #e1e5e9;
  margin: 0.25rem 0;
}

.empty-state {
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
  margin-top: 2rem;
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
  padding: 0.5rem 1rem;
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
  padding: 0.375rem 0.75rem;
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

.form-input {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #d0d7de;
  border-radius: 6px;
  font-size: 0.875rem;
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
  .organization-repositories {
    padding: 1rem;
  }

  .repositories-header {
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

  .stats-section {
    grid-template-columns: repeat(2, 1fr);
  }

  .repository-item {
    flex-direction: column;
    gap: 1rem;
    align-items: stretch;
  }

  .repository-header {
    flex-direction: column;
    gap: 0.5rem;
    align-items: flex-start;
  }

  .repository-meta {
    flex-direction: column;
    align-items: flex-start;
  }

  .repository-actions {
    margin-left: 0;
    justify-content: flex-end;
  }

  .modal-footer {
    flex-direction: column;
  }
}
</style>
