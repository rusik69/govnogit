<template>
  <div class="repositories">
    <div class="page-header">
      <div class="header-content">
        <h1>Repositories</h1>
        <p>Manage your source code repositories</p>
      </div>
      <div class="header-actions">
        <button class="btn-primary" @click="openCreateModal" role="button" aria-describedby="new-repo-description">
          <span class="btn-icon">➕</span>
          New Repository
        </button>
        <span id="new-repo-description" class="sr-only">Create a new Git repository</span>
      </div>
    </div>

    <!-- Filters and Search -->
    <div class="filters-section">
      <div class="search-bar">
        <div class="search-input">
          <span class="search-icon">🔍</span>
          <input
            type="text"
            v-model="searchQuery"
            @input="onSearchInput"
            placeholder="Search repositories..."
            class="search-field"
            aria-label="Search repositories"
          >
          <button
            v-if="searchQuery"
            @click="clearSearch"
            class="clear-search"
          >
            ✖
          </button>
        </div>
      </div>

      <div class="filters">
        <div class="filter-group">
          <label>Type:</label>
          <select v-model="filters.visibility" @change="applyFilters" aria-label="visibility-filter">
            <option value="">All</option>
            <option value="public">Public</option>
            <option value="private">Private</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        <div class="filter-group">
          <label>Language:</label>
          <select v-model="filters.language" @change="applyFilters" aria-label="language-filter">
            <option value="">All</option>
            <option v-for="language in availableLanguages" :key="language" :value="language">
              {{ language }}
            </option>
          </select>
        </div>

        <div class="filter-group">
          <label>Sort by:</label>
          <select v-model="filters.sort" @change="applyFilters" aria-label="sort-filter">
            <option value="updated">Recently updated</option>
            <option value="created">Recently created</option>
            <option value="name">Name</option>
            <option value="stars">Stars</option>
            <option value="size">Size</option>
          </select>
        </div>

        <div class="filter-group">
          <label>Order:</label>
          <select v-model="filters.order" @change="applyFilters" aria-label="order-filter">
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </select>
        </div>
      </div>
    </div>

    <!-- Repository Stats -->
    <div class="stats-bar" v-if="repositoryStats">
      <div class="stat-item">
        <span class="stat-number">{{ repositoryStats.total }}</span>
        <span class="stat-label">Total</span>
      </div>
      <div class="stat-item">
        <span class="stat-number">{{ repositoryStats.public }}</span>
        <span class="stat-label">Public</span>
      </div>
      <div class="stat-item">
        <span class="stat-number">{{ repositoryStats.private }}</span>
        <span class="stat-label">Private</span>
      </div>
      <div class="stat-item">
        <span class="stat-number">{{ repositoryStats.archived }}</span>
        <span class="stat-label">Archived</span>
      </div>
    </div>

    <!-- Loading State -->
    <div v-if="loading" class="loading-state">
      <div class="spinner"></div>
      <p>Loading repositories...</p>
    </div>

    <!-- Repository List -->
    <div v-else-if="filteredRepositories.length > 0" class="repository-list">
      <div
        class="repository-card"
        v-for="repository in filteredRepositories"
        :key="repository.id"
        :class="{ archived: repository.archived }"
      >
        <div class="repo-header">
          <div class="repo-title" @click="viewRepository(repository.id)">
            <h3>{{ repository.name }}</h3>
            <div class="repo-badges">
              <span class="badge" :class="`badge-${repository.visibility}`">
                {{ repository.visibility }}
              </span>
              <span v-if="repository.archived" class="badge badge-archived">
                archived
              </span>
              <span v-if="repository.is_fork" class="badge badge-fork">
                fork
              </span>
            </div>
          </div>

          <div class="repo-actions">
            <button
              class="action-btn"
              @click="openCloneModal(repository)"
              title="Clone repository"
            >
              📋
            </button>
            <button
              class="action-btn"
              @click="openEditModal(repository)"
              title="Edit repository"
            >
              ✏️
            </button>
            <button
              class="action-btn danger"
              @click="confirmDelete(repository)"
              title="Delete repository"
            >
              🗑️
            </button>
          </div>
        </div>

        <p class="repo-description">
          {{ repository.description || 'No description provided' }}
        </p>

        <div class="repo-meta">
          <div class="repo-stats">
            <span v-if="repository.language" class="stat-item">
              <span class="language-dot" :style="{ backgroundColor: getLanguageColor(repository.language) }"></span>
              {{ repository.language }}
            </span>
            <span v-if="repository.stars_count" class="stat-item">
              ⭐ {{ repository.stars_count }}
            </span>
            <span v-if="repository.forks_count" class="stat-item">
              🔄 {{ repository.forks_count }}
            </span>
            <span class="stat-item">
              📏 {{ formatFileSize(repository.size || 0) }}
            </span>
          </div>

          <div class="repo-dates">
            <span class="date-item">
              Updated {{ formatRelativeDate(repository.updated_at) }}
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- Empty State -->
    <div v-else class="empty-state">
      <div class="empty-icon">📁</div>
      <h3>{{ hasFilters ? 'No repositories match your criteria' : 'No repositories yet' }}</h3>
      <p>
        {{ hasFilters
          ? 'Try adjusting your search terms or filters'
          : 'Create your first repository to get started with version control'
        }}
      </p>
      <button v-if="!hasFilters" class="btn-primary" @click="openCreateModal">
        Create your first repository
      </button>
      <button v-else class="btn-secondary" @click="clearAllFilters">
        Clear filters
      </button>
    </div>

    <!-- Create/Edit Modal -->
    <div class="modal" v-if="showFormModal" @click="closeFormModal">
      <div class="modal-content modal-large" @click.stop>
        <RepositoryForm
          :repository="selectedRepository"
          :loading="formLoading"
          :error="formError"
          :allow-name-change="false"
          @submit="handleRepositorySubmit"
          @cancel="closeFormModal"
        />
      </div>
    </div>

    <!-- Clone Modal -->
    <div class="modal" v-if="showCloneModal" @click="closeCloneModal">
      <div class="modal-content" @click.stop>
        <div class="modal-header">
          <h3>Clone Repository</h3>
          <button @click="closeCloneModal" class="close-btn">✖</button>
        </div>

        <div class="clone-content">
          <p>Clone <strong>{{ cloneRepository?.name }}</strong></p>

          <div class="clone-options">
            <div class="clone-option">
              <label>
                <input type="radio" value="https" v-model="cloneProtocol">
                HTTPS
              </label>
            </div>
            <div class="clone-option">
              <label>
                <input type="radio" value="ssh" v-model="cloneProtocol">
                SSH
              </label>
            </div>
          </div>

          <div class="clone-url-section">
            <div class="clone-url">
              <input
                ref="cloneUrlInput"
                type="text"
                :value="cloneUrl"
                readonly
                class="clone-input"
              >
              <button @click="copyCloneUrl" class="copy-btn">
                {{ copySuccess ? '✓ Copied!' : '📋 Copy' }}
              </button>
            </div>
          </div>

          <div class="clone-instructions">
            <h4>Clone using command line</h4>
            <code>git clone {{ cloneUrl }}</code>
          </div>
        </div>
      </div>
    </div>

    <!-- Delete Confirmation Modal -->
    <div class="modal" v-if="showDeleteModal" @click="closeDeleteModal">
      <div class="modal-content" @click.stop>
        <div class="modal-header">
          <h3>Delete Repository</h3>
          <button @click="closeDeleteModal" class="close-btn">✖</button>
        </div>

        <div class="delete-content">
          <div class="warning-message">
            <span class="warning-icon">⚠️</span>
            <div>
              <p><strong>This action cannot be undone.</strong></p>
              <p>This will permanently delete the <strong>{{ deleteRepository?.name }}</strong> repository, including all files, commit history, and related data.</p>
            </div>
          </div>

          <div class="confirm-input">
            <label>Please type <strong>{{ deleteRepository?.name }}</strong> to confirm:</label>
            <input
              type="text"
              v-model="deleteConfirmation"
              :placeholder="deleteRepository?.name"
              class="confirm-field"
            >
          </div>

          <div class="modal-actions">
            <button @click="closeDeleteModal" class="btn-secondary">
              Cancel
            </button>
            <button
              @click="handleDelete"
              :disabled="deleteConfirmation !== deleteRepository?.name || deleteLoading"
              class="btn-danger"
            >
              {{ deleteLoading ? 'Deleting...' : 'Delete Repository' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useStore } from 'vuex'
import { useRouter } from 'vue-router'
import RepositoryForm from '@/components/repository/RepositoryForm.vue'
import repositoryService from '@/services/repository'

export default {
  name: 'Repositories',
  components: {
    RepositoryForm
  },
  setup() {
    const store = useStore()
    const router = useRouter()
    
    // Reactive data
    const repositories = ref([])
    const loading = ref(false)
    const error = ref(null)
    const searchQuery = ref('')
    const searchTimer = ref(null)
    const filters = ref({
      visibility: '',
      language: '',
      sort: 'updated',
      order: 'desc'
    })

    // Modals
    const showFormModal = ref(false)
    const showCloneModal = ref(false)
    const showDeleteModal = ref(false)

    // Form state
    const selectedRepository = ref(null)
    const formLoading = ref(false)
    const formError = ref(null)

    // Clone state
    const cloneRepository = ref(null)
    const cloneProtocol = ref('https')
    const copySuccess = ref(false)

    // Delete state
    const deleteRepository = ref(null)
    const deleteConfirmation = ref('')
    const deleteLoading = ref(false)

    // Available filter options
    const availableLanguages = ref([
      'JavaScript', 'TypeScript', 'Python', 'Java', 'Go', 'Rust',
      'C++', 'C#', 'Ruby', 'PHP', 'Swift', 'Kotlin', 'Scala', 'HTML', 'CSS'
    ])

    // Computed properties
    const currentUser = computed(() => {
      try {
        return store.getters.currentUser || null
      } catch (error) {
        console.warn('Failed to get current user from store:', error)
        return null
      }
    })

    const filteredRepositories = computed(() => {
      // Ensure repositories is always an array
      const repos = Array.isArray(repositories.value) ? repositories.value : []
      let filtered = [...repos]

      // Apply search
      if (searchQuery.value.trim()) {
        const query = searchQuery.value.toLowerCase()
        filtered = filtered.filter(repo =>
          repo.name.toLowerCase().includes(query) ||
          (repo.description && repo.description.toLowerCase().includes(query))
        )
      }

      // Apply filters
      if (filters.value.visibility) {
        if (filters.value.visibility === 'archived') {
          filtered = filtered.filter(repo => repo.archived)
        } else {
          filtered = filtered.filter(repo =>
            repo.visibility === filters.value.visibility && !repo.archived
          )
        }
      }

      if (filters.value.language) {
        filtered = filtered.filter(repo => repo.language === filters.value.language)
      }

      // Apply sorting
      filtered.sort((a, b) => {
        let comparison = 0

        switch (filters.value.sort) {
        case 'name':
          comparison = a.name.localeCompare(b.name)
          break
        case 'created':
          comparison = new Date(a.created_at) - new Date(b.created_at)
          break
        case 'updated':
          comparison = new Date(a.updated_at) - new Date(b.updated_at)
          break
        case 'stars':
          comparison = (a.stars_count || 0) - (b.stars_count || 0)
          break
        case 'size':
          comparison = (a.size || 0) - (b.size || 0)
          break
        }

        return filters.value.order === 'desc' ? -comparison : comparison
      })

      return filtered
    })

    const repositoryStats = computed(() => {
      const repos = Array.isArray(repositories.value) ? repositories.value : []
      if (!repos.length) return null

      return {
        total: repos.length,
        public: repos.filter(r => r.visibility === 'public' && !r.archived).length,
        private: repos.filter(r => r.visibility === 'private' && !r.archived).length,
        archived: repos.filter(r => r.archived).length
      }
    })

    const hasFilters = computed(() => {
      return !!(searchQuery.value.trim() ||
                filters.value.visibility ||
                filters.value.language ||
                filters.value.sort !== 'updated' ||
                filters.value.order !== 'desc')
    })

    const cloneUrl = computed(() => {
      if (!cloneRepository.value) return ''
      return repositoryService.getCloneUrl(cloneRepository.value, cloneProtocol.value)
    })

    // Methods
    const fetchRepositories = async () => {
      if (loading.value) {
        console.warn('Repository fetch already in progress')
        return
      }

      loading.value = true
      error.value = null
      
      try {
        // Check if repository service is available
        if (!repositoryService || typeof repositoryService.getRepositories !== 'function') {
          throw new Error('Repository service not available')
        }

        const result = await repositoryService.getRepositories()
        if (result && result.success) {
          repositories.value = Array.isArray(result.data) ? result.data : []
        } else {
          const errorMsg = result?.error || 'Unknown error occurred'
          error.value = errorMsg
          
          // Safely dispatch to store
          try {
            if (store && store.dispatch) {
              store.dispatch('showErrorToast', errorMsg)
            }
          } catch (storeError) {
            console.warn('Failed to dispatch error toast:', storeError)
          }
        }
      } catch (err) {
        console.error('Repository fetch error:', err)
        const errorMsg = err.message || 'Failed to load repositories'
        error.value = errorMsg
        
        // Safely dispatch to store
        try {
          if (store && store.dispatch) {
            store.dispatch('showErrorToast', errorMsg)
          }
        } catch (storeError) {
          console.warn('Failed to dispatch error toast:', storeError)
        }
      } finally {
        loading.value = false
      }
    }

    const createRepository = async (repositoryData) => {
      try {
        const result = await repositoryService.createRepository(repositoryData)
        if (result.success) {
          await fetchRepositories()
          store.dispatch('showSuccessToast', 'Repository created successfully')
          return { success: true, data: result.data }
        } else {
          return { success: false, error: result.error }
        }
      } catch (err) {
        return { success: false, error: 'Failed to create repository' }
      }
    }

    const updateRepository = async ({ id, data }) => {
      try {
        const result = await repositoryService.updateRepository(id, data)
        if (result.success) {
          await fetchRepositories()
          store.dispatch('showSuccessToast', 'Repository updated successfully')
          return { success: true, data: result.data }
        } else {
          return { success: false, error: result.error }
        }
      } catch (err) {
        return { success: false, error: 'Failed to update repository' }
      }
    }

    const deleteRepositoryAction = async (id) => {
      try {
        const result = await repositoryService.deleteRepository(id)
        if (result.success) {
          await fetchRepositories()
          store.dispatch('showSuccessToast', 'Repository deleted successfully')
          return { success: true }
        } else {
          return { success: false, error: result.error }
        }
      } catch (err) {
        return { success: false, error: 'Failed to delete repository' }
      }
    }

    // Search and filtering
    const onSearchInput = () => {
      clearTimeout(searchTimer.value)
      searchTimer.value = setTimeout(() => {
        // Filters are applied through computed property
      }, 300)
    }

    const clearSearch = () => {
      searchQuery.value = ''
    }

    const applyFilters = () => {
      // Filters are applied through computed property
    }

    const clearAllFilters = () => {
      searchQuery.value = ''
      filters.value = {
        visibility: '',
        language: '',
        sort: 'updated',
        order: 'desc'
      }
    }

    // Repository actions
    const viewRepository = (id) => {
      router.push(`/repositories/${id}`)
    }

    const openCreateModal = () => {
      selectedRepository.value = null
      formError.value = null
      showFormModal.value = true
    }

    const openEditModal = (repository) => {
      selectedRepository.value = repository
      formError.value = null
      showFormModal.value = true
    }

    const closeFormModal = () => {
      showFormModal.value = false
      selectedRepository.value = null
      formError.value = null
      formLoading.value = false
    }

    const handleRepositorySubmit = async (formData) => {
      formLoading.value = true
      formError.value = null

      try {
        if (selectedRepository.value) {
          // Update existing repository
          const result = await updateRepository({
            id: selectedRepository.value.id,
            data: formData
          })

          if (result.success) {
            closeFormModal()
            await fetchRepositories()
          } else {
            formError.value = result.error
          }
        } else {
          // Create new repository
          const result = await createRepository(formData)

          if (result.success) {
            closeFormModal()
            await fetchRepositories()
            // Navigate to new repository
            router.push(`/repositories/${result.data.id}`)
          } else {
            formError.value = result.error
          }
        }
      } catch (error) {
        formError.value = error.message || 'An unexpected error occurred'
      } finally {
        formLoading.value = false
      }
    }

    // Clone functionality
    const openCloneModal = (repository) => {
      cloneRepository.value = repository
      cloneProtocol.value = 'https'
      copySuccess.value = false
      showCloneModal.value = true
    }

    const closeCloneModal = () => {
      showCloneModal.value = false
      cloneRepository.value = null
      copySuccess.value = false
    }

    const copyCloneUrl = async () => {
      try {
        await navigator.clipboard.writeText(cloneUrl.value)
        copySuccess.value = true
        setTimeout(() => {
          copySuccess.value = false
        }, 2000)
      } catch (error) {
        // Fallback for older browsers
        const input = document.querySelector('.clone-input')
        if (input) {
          input.select()
          document.execCommand('copy')
          copySuccess.value = true
          setTimeout(() => {
            copySuccess.value = false
          }, 2000)
        }
      }
    }

    // Delete functionality
    const confirmDelete = (repository) => {
      deleteRepository.value = repository
      deleteConfirmation.value = ''
      showDeleteModal.value = true
    }

    const closeDeleteModal = () => {
      showDeleteModal.value = false
      deleteRepository.value = null
      deleteConfirmation.value = ''
      deleteLoading.value = false
    }

    const handleDelete = async () => {
      if (deleteConfirmation.value !== deleteRepository.value.name) return

      deleteLoading.value = true

      try {
        const result = await deleteRepositoryAction(deleteRepository.value.id)

        if (result.success) {
          closeDeleteModal()
          await fetchRepositories()
        } else {
          console.error('Delete failed:', result.error)
        }
      } catch (error) {
        console.error('Delete error:', error)
      } finally {
        deleteLoading.value = false
      }
    }

    // Utility functions
    const formatFileSize = (bytes) => {
      if (bytes === 0) return '0 B'
      const k = 1024
      const sizes = ['B', 'KB', 'MB', 'GB']
      const i = Math.floor(Math.log(bytes) / Math.log(k))
      return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
    }

    const formatRelativeDate = (dateString) => {
      const date = new Date(dateString)
      const now = new Date()
      const diff = now - date

      const minute = 60 * 1000
      const hour = minute * 60
      const day = hour * 24
      const week = day * 7
      const month = day * 30
      const year = day * 365

      if (diff < minute) return 'just now'
      if (diff < hour) return `${Math.floor(diff / minute)} minutes ago`
      if (diff < day) return `${Math.floor(diff / hour)} hours ago`
      if (diff < week) return `${Math.floor(diff / day)} days ago`
      if (diff < month) return `${Math.floor(diff / week)} weeks ago`
      if (diff < year) return `${Math.floor(diff / month)} months ago`
      return `${Math.floor(diff / year)} years ago`
    }

    const getLanguageColor = (language) => {
      const colors = {
        JavaScript: '#f1e05a',
        TypeScript: '#2b7489',
        Python: '#3572A5',
        Java: '#b07219',
        Go: '#00ADD8',
        Rust: '#dea584',
        'C++': '#f34b7d',
        'C#': '#239120',
        Ruby: '#701516',
        PHP: '#4F5D95',
        Swift: '#ffac45',
        Kotlin: '#F18E33',
        Scala: '#c22d40',
        HTML: '#e34c26',
        CSS: '#563d7c'
      }
      return colors[language] || '#586069'
    }

    // Lifecycle
    onMounted(async () => {
      try {
        await fetchRepositories()
      } catch (error) {
        console.error('Failed to fetch repositories on mount:', error)
        error.value = 'Failed to initialize repositories view'
      }
    })

    onUnmounted(() => {
      if (searchTimer.value) {
        clearTimeout(searchTimer.value)
      }
    })

    // Return all reactive data and methods for template
    return {
      // Data
      repositories,
      loading,
      error,
      searchQuery,
      filters,
      showFormModal,
      showCloneModal,
      showDeleteModal,
      selectedRepository,
      formLoading,
      formError,
      cloneRepository,
      cloneProtocol,
      copySuccess,
      deleteRepository,
      deleteConfirmation,
      deleteLoading,
      availableLanguages,
      
      // Computed
      currentUser,
      filteredRepositories,
      repositoryStats,
      hasFilters,
      cloneUrl,
      
      // Methods
      onSearchInput,
      clearSearch,
      applyFilters,
      clearAllFilters,
      viewRepository,
      openCreateModal,
      openEditModal,
      closeFormModal,
      handleRepositorySubmit,
      openCloneModal,
      closeCloneModal,
      copyCloneUrl,
      confirmDelete,
      closeDeleteModal,
      handleDelete,
      formatFileSize,
      formatRelativeDate,
      getLanguageColor
    }
  }
}
</script>

<style scoped>
.repositories {
  max-width: 1400px;
  margin: 0 auto;
  padding: 2rem;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid #e1e5e9;
}

.header-content h1 {
  margin: 0 0 0.5rem 0;
  color: #333;
  font-size: 2rem;
  font-weight: 700;
}

.header-content p {
  margin: 0;
  color: #666;
  font-size: 1.1rem;
}

.header-actions {
  display: flex;
  gap: 1rem;
}

.btn-primary,
.btn-secondary,
.btn-danger {
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  font-weight: 500;
  font-size: 0.9rem;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.btn-primary {
  background: linear-gradient(135deg, #007bff 0%, #0056b3 100%);
  color: white;
}

.btn-primary:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(0,123,255,0.3);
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

.btn-primary:disabled,
.btn-secondary:disabled,
.btn-danger:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  transform: none;
}

.btn-icon {
  font-size: 1.2rem;
}

.filters-section {
  margin-bottom: 2rem;
  background: white;
  border: 1px solid #e1e5e9;
  border-radius: 12px;
  padding: 1.5rem;
}

.search-bar {
  margin-bottom: 1.5rem;
}

.search-input {
  position: relative;
  max-width: 500px;
}

.search-icon {
  position: absolute;
  left: 1rem;
  top: 50%;
  transform: translateY(-50%);
  font-size: 1.1rem;
  color: #666;
}

.search-field {
  width: 100%;
  padding: 0.875rem 1rem 0.875rem 3rem;
  border: 2px solid #e1e5e9;
  border-radius: 8px;
  font-size: 1rem;
  transition: border-color 0.2s;
}

.search-field:focus {
  outline: none;
  border-color: #007bff;
  box-shadow: 0 0 0 3px rgba(0,123,255,0.1);
}

.clear-search {
  position: absolute;
  right: 1rem;
  top: 50%;
  transform: translateY(-50%);
  background: none;
  border: none;
  cursor: pointer;
  color: #666;
  font-size: 0.9rem;
}

.filters {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
}

.filter-group {
  display: flex;
  flex-direction: column;
}

.filter-group label {
  margin-bottom: 0.5rem;
  font-weight: 500;
  color: #333;
  font-size: 0.9rem;
}

.filter-group select {
  padding: 0.75rem;
  border: 1px solid #e1e5e9;
  border-radius: 6px;
  font-size: 0.9rem;
  background: white;
}

.stats-bar {
  display: flex;
  gap: 2rem;
  margin-bottom: 2rem;
  padding: 1rem;
  background: #f8f9fa;
  border-radius: 8px;
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
}

.stat-number {
  font-size: 1.5rem;
  font-weight: 700;
  color: #007bff;
}

.stat-label {
  font-size: 0.8rem;
  color: #666;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.loading-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 4rem;
  color: #666;
}

.spinner {
  width: 40px;
  height: 40px;
  border: 4px solid #e1e5e9;
  border-top: 4px solid #007bff;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: 1rem;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.repository-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(400px, 1fr));
  gap: 1.5rem;
}

.repository-card {
  background: white;
  border: 1px solid #e1e5e9;
  border-radius: 12px;
  padding: 1.5rem;
  transition: all 0.2s;
  position: relative;
}

.repository-card:hover {
  border-color: #007bff;
  box-shadow: 0 4px 12px rgba(0,123,255,0.1);
  transform: translateY(-1px);
}

.repository-card.archived {
  opacity: 0.7;
  background: #f8f9fa;
}

.repo-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 1rem;
}

.repo-title {
  flex: 1;
  cursor: pointer;
}

.repo-title h3 {
  margin: 0 0 0.5rem 0;
  color: #007bff;
  font-size: 1.2rem;
  font-weight: 600;
}

.repo-title:hover h3 {
  text-decoration: underline;
}

.repo-badges {
  display: flex;
  gap: 0.5rem;
  margin-top: 0.25rem;
}

.badge {
  padding: 0.25rem 0.5rem;
  border-radius: 12px;
  font-size: 0.7rem;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.badge-public {
  background: #d4edda;
  color: #155724;
}

.badge-private {
  background: #f8d7da;
  color: #721c24;
}

.badge-archived {
  background: #e2e3e5;
  color: #383d41;
}

.badge-fork {
  background: #cce5ff;
  color: #0066cc;
}

.repo-actions {
  display: flex;
  gap: 0.5rem;
  opacity: 0;
  transition: opacity 0.2s;
}

.repository-card:hover .repo-actions {
  opacity: 1;
}

.action-btn {
  width: 36px;
  height: 36px;
  border: 1px solid #e1e5e9;
  background: white;
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
  font-size: 1rem;
}

.action-btn:hover {
  background: #f8f9fa;
  border-color: #007bff;
}

.action-btn.danger:hover {
  background: #f8d7da;
  border-color: #dc3545;
  color: #dc3545;
}

.repo-description {
  color: #666;
  margin: 0 0 1rem 0;
  line-height: 1.5;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.repo-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.85rem;
  color: #666;
}

.repo-stats {
  display: flex;
  gap: 1rem;
  align-items: center;
}

.repo-stats .stat-item {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.language-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
}

.empty-state {
  text-align: center;
  padding: 4rem 2rem;
  color: #666;
}

.empty-icon {
  font-size: 4rem;
  margin-bottom: 1rem;
}

.empty-state h3 {
  margin: 0 0 1rem 0;
  color: #333;
}

.empty-state p {
  margin: 0 0 2rem 0;
  max-width: 500px;
  margin-left: auto;
  margin-right: auto;
  line-height: 1.6;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

/* Modal Styles */
.modal {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 1rem;
}

.modal-content {
  background: white;
  border-radius: 12px;
  max-width: 500px;
  width: 100%;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
  position: relative;
}

.modal-large {
  max-width: 800px;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.5rem 2rem 1rem;
  border-bottom: 1px solid #e1e5e9;
}

.modal-header h3 {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
  color: #333;
}

.close-btn {
  background: none;
  border: none;
  font-size: 1.5rem;
  cursor: pointer;
  color: #666;
  padding: 0.25rem;
  border-radius: 4px;
  transition: all 0.2s;
}

.close-btn:hover {
  background: #f8f9fa;
  color: #333;
}

.clone-content,
.delete-content {
  padding: 1.5rem 2rem 2rem;
}

.clone-options {
  display: flex;
  gap: 1rem;
  margin: 1rem 0;
}

.clone-option label {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;
  font-weight: 500;
}

.clone-url-section {
  margin: 1.5rem 0;
}

.clone-url {
  display: flex;
  gap: 0.5rem;
}

.clone-input {
  flex: 1;
  padding: 0.75rem;
  border: 1px solid #e1e5e9;
  border-radius: 6px;
  font-family: monospace;
  font-size: 0.9rem;
  background: #f8f9fa;
}

.copy-btn {
  padding: 0.75rem 1rem;
  background: #007bff;
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-weight: 500;
  transition: all 0.2s;
}

.copy-btn:hover {
  background: #0056b3;
}

.clone-instructions {
  margin-top: 1.5rem;
  padding: 1rem;
  background: #f8f9fa;
  border-radius: 6px;
  border-left: 4px solid #007bff;
}

.clone-instructions h4 {
  margin: 0 0 0.5rem 0;
  font-size: 0.9rem;
  color: #666;
}

.clone-instructions code {
  font-family: monospace;
  font-size: 0.9rem;
  color: #333;
}

.warning-message {
  display: flex;
  gap: 1rem;
  padding: 1rem;
  background: #fff3cd;
  border: 1px solid #ffeaa7;
  border-radius: 6px;
  margin-bottom: 1.5rem;
}

.warning-icon {
  font-size: 1.5rem;
  color: #856404;
}

.warning-message p {
  margin: 0 0 0.5rem 0;
  color: #856404;
}

.confirm-input {
  margin-bottom: 1.5rem;
}

.confirm-input label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: 500;
  color: #333;
}

.confirm-field {
  width: 100%;
  padding: 0.75rem;
  border: 2px solid #e1e5e9;
  border-radius: 6px;
  font-size: 1rem;
}

.confirm-field:focus {
  outline: none;
  border-color: #dc3545;
  box-shadow: 0 0 0 3px rgba(220,53,69,0.1);
}

.modal-actions {
  display: flex;
  gap: 1rem;
  justify-content: flex-end;
}

/* Mobile responsive */
@media (max-width: 1024px) {
  .repository-list {
    grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
  }

  .filters {
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  }
}

@media (max-width: 640px) {
  .repositories {
    padding: 1rem;
  }

  .page-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 1rem;
  }

  .repository-list {
    grid-template-columns: 1fr;
  }

  .stats-bar {
    flex-wrap: wrap;
    gap: 1rem;
  }

  .modal {
    padding: 0.5rem;
  }
  
  .modal-content {
    max-width: 100%;
    margin: 0;
  }
  
  .modal-header {
    padding: 1rem 1.5rem 0.5rem;
  }
  
  .clone-content,
  .delete-content {
    padding: 1rem 1.5rem 1.5rem;
  }
  
  .clone-options {
    flex-direction: column;
    gap: 0.5rem;
  }
  
  .clone-url {
    flex-direction: column;
  }
  
  .modal-actions {
    flex-direction: column;
  }
}
</style>