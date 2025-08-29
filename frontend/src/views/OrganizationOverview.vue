<template>
  <div class="organization-overview">
    <div class="page-header">
      <h1>Organization Overview</h1>
      <p class="page-subtitle">Monitor and manage all organizations in the system</p>
    </div>

    <!-- Summary Statistics -->
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-icon">
          <i class="fas fa-building"></i>
        </div>
        <div class="stat-content">
          <h3>{{ organizationStats.totalOrganizations || 0 }}</h3>
          <p>Total Organizations</p>
          <span class="stat-change" :class="{ positive: organizationStats.growth > 0 }">
            {{ organizationStats.growth > 0 ? '+' : '' }}{{ organizationStats.growth || 0 }}% this month
          </span>
        </div>
      </div>

      <div class="stat-card">
        <div class="stat-icon">
          <i class="fas fa-users"></i>
        </div>
        <div class="stat-content">
          <h3>{{ organizationStats.totalMembers || 0 }}</h3>
          <p>Total Members</p>
          <span class="stat-change" :class="{ positive: organizationStats.memberGrowth > 0 }">
            {{ organizationStats.memberGrowth > 0 ? '+' : '' }}{{ organizationStats.memberGrowth || 0 }}% this month
          </span>
        </div>
      </div>

      <div class="stat-card">
        <div class="stat-icon">
          <i class="fas fa-code-branch"></i>
        </div>
        <div class="stat-content">
          <h3>{{ organizationStats.totalRepositories || 0 }}</h3>
          <p>Organization Repositories</p>
          <span class="stat-change" :class="{ positive: organizationStats.repoGrowth > 0 }">
            {{ organizationStats.repoGrowth > 0 ? '+' : '' }}{{ organizationStats.repoGrowth || 0 }}% this month
          </span>
        </div>
      </div>

      <div class="stat-card">
        <div class="stat-icon">
          <i class="fas fa-envelope"></i>
        </div>
        <div class="stat-content">
          <h3>{{ organizationStats.pendingInvitations || 0 }}</h3>
          <p>Pending Invitations</p>
          <span class="stat-change">
            Across all organizations
          </span>
        </div>
      </div>
    </div>

    <!-- Search and Filters -->
    <div class="search-section">
      <div class="search-bar">
        <div class="search-input-group">
          <i class="fas fa-search search-icon"></i>
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Search organizations by name or description..."
            class="search-input"
            @input="debouncedSearch"
          />
        </div>
      </div>

      <div class="filters">
        <select v-model="selectedSizeFilter" @change="applyFilters" class="filter-select">
          <option value="">All Sizes</option>
          <option value="small">Small (1-10 members)</option>
          <option value="medium">Medium (11-50 members)</option>
          <option value="large">Large (50+ members)</option>
        </select>

        <select v-model="selectedActivityFilter" @change="applyFilters" class="filter-select">
          <option value="">All Activity</option>
          <option value="active">Active (last 30 days)</option>
          <option value="inactive">Inactive (30+ days)</option>
        </select>

        <button
          v-if="hasActiveFilters"
          @click="clearFilters"
          class="btn btn-secondary"
        >
          Clear Filters
        </button>
      </div>
    </div>

    <!-- Organizations Table -->
    <div class="organizations-table-container">
      <div v-if="loading" class="loading-state">
        <div class="spinner"></div>
        <p>Loading organizations...</p>
      </div>

      <div v-else-if="organizations.length === 0" class="empty-state">
        <i class="fas fa-building"></i>
        <h3>No organizations found</h3>
        <p>{{ searchQuery ? 'No organizations match your search criteria' : 'No organizations have been created yet' }}</p>
      </div>

      <table v-else class="organizations-table">
        <thead>
          <tr>
            <th @click="sortBy('name')" class="sortable">
              Organization
              <i :class="getSortIcon('name')"></i>
            </th>
            <th @click="sortBy('member_count')" class="sortable">
              Members
              <i :class="getSortIcon('member_count')"></i>
            </th>
            <th @click="sortBy('repository_count')" class="sortable">
              Repositories
              <i :class="getSortIcon('repository_count')"></i>
            </th>
            <th @click="sortBy('created_at')" class="sortable">
              Created
              <i :class="getSortIcon('created_at')"></i>
            </th>
            <th @click="sortBy('last_activity')" class="sortable">
              Last Activity
              <i :class="getSortIcon('last_activity')"></i>
            </th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="org in organizations" :key="org.id" class="org-row">
            <td>
              <div class="org-info">
                <img
                  :src="org.avatar_url || '/default-org-avatar.png'"
                  :alt="org.name"
                  class="org-avatar"
                />
                <div class="org-details">
                  <span class="org-name">{{ org.display_name || org.name }}</span>
                  <span class="org-description">{{ org.description || 'No description' }}</span>
                </div>
              </div>
            </td>
            <td>
              <div class="member-info">
                <span class="member-count">{{ org.member_count || 0 }}</span>
                <span class="member-breakdown">
                  {{ org.owner_count || 0 }} owners, {{ (org.member_count || 0) - (org.owner_count || 0) }} members
                </span>
              </div>
            </td>
            <td>
              <div class="repo-info">
                <span class="repo-count">{{ org.repository_count || 0 }}</span>
                <span class="repo-breakdown">
                  {{ org.public_repos || 0 }} public, {{ (org.repository_count || 0) - (org.public_repos || 0) }} private
                </span>
              </div>
            </td>
            <td>{{ formatDate(org.created_at) }}</td>
            <td>
              <div class="activity-info">
                <span class="activity-date">{{ formatDate(org.last_activity) }}</span>
                <span class="activity-indicator" :class="getActivityClass(org.last_activity)">
                  {{ getActivityStatus(org.last_activity) }}
                </span>
              </div>
            </td>
            <td>
              <div class="action-buttons">
                <router-link
                  :to="`/organizations/${org.id}`"
                  class="btn-icon"
                  title="View Organization"
                >
                  <i class="fas fa-eye"></i>
                </router-link>
                <button
                  @click="viewMembers(org)"
                  class="btn-icon"
                  title="View Members"
                >
                  <i class="fas fa-users"></i>
                </button>
                <button
                  @click="viewRepositories(org)"
                  class="btn-icon"
                  title="View Repositories"
                >
                  <i class="fas fa-code-branch"></i>
                </button>
                <button
                  @click="deleteOrganization(org)"
                  class="btn-icon danger"
                  title="Delete Organization"
                >
                  <i class="fas fa-trash"></i>
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Pagination -->
    <div v-if="totalPages > 1" class="pagination">
      <button
        @click="goToPage(currentPage - 1)"
        :disabled="currentPage === 1"
        class="btn btn-secondary"
      >
        Previous
      </button>

      <div class="page-numbers">
        <button
          v-for="page in visiblePages"
          :key="page"
          @click="goToPage(page)"
          class="btn"
          :class="{ 'btn-primary': page === currentPage, 'btn-secondary': page !== currentPage }"
        >
          {{ page }}
        </button>
      </div>

      <button
        @click="goToPage(currentPage + 1)"
        :disabled="currentPage === totalPages"
        class="btn btn-secondary"
      >
        Next
      </button>
    </div>

    <!-- Members Modal -->
    <div v-if="showMembersModal" class="modal-overlay" @click="closeMembersModal">
      <div class="modal large" @click.stop>
        <div class="modal-header">
          <h3>{{ selectedOrg?.display_name || selectedOrg?.name }} Members</h3>
          <button @click="closeMembersModal" class="modal-close">
            <i class="fas fa-times"></i>
          </button>
        </div>

        <div class="modal-body">
          <div v-if="loadingMembers" class="loading-state">
            <div class="spinner"></div>
            <p>Loading members...</p>
          </div>

          <div v-else-if="orgMembers.length === 0" class="empty-state">
            <p>No members found</p>
          </div>

          <div v-else class="members-list">
            <div v-for="member in orgMembers" :key="member.id" class="member-item">
              <img
                :src="member.avatar_url || '/default-avatar.png'"
                :alt="member.username"
                class="member-avatar"
              />
              <div class="member-details">
                <span class="member-name">{{ member.full_name || member.username }}</span>
                <span class="member-email">{{ member.email }}</span>
              </div>
              <span class="member-role" :class="member.role">
                {{ formatRole(member.role) }}
              </span>
              <span class="member-joined">
                Joined {{ formatDate(member.joined_at) }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Repositories Modal -->
    <div v-if="showRepositoriesModal" class="modal-overlay" @click="closeRepositoriesModal">
      <div class="modal large" @click.stop>
        <div class="modal-header">
          <h3>{{ selectedOrg?.display_name || selectedOrg?.name }} Repositories</h3>
          <button @click="closeRepositoriesModal" class="modal-close">
            <i class="fas fa-times"></i>
          </button>
        </div>

        <div class="modal-body">
          <div v-if="loadingRepositories" class="loading-state">
            <div class="spinner"></div>
            <p>Loading repositories...</p>
          </div>

          <div v-else-if="orgRepositories.length === 0" class="empty-state">
            <p>No repositories found</p>
          </div>

          <div v-else class="repositories-list">
            <div v-for="repo in orgRepositories" :key="repo.id" class="repository-item">
              <div class="repo-info">
                <span class="repo-name">{{ repo.name }}</span>
                <span class="repo-description">{{ repo.description || 'No description' }}</span>
              </div>
              <div class="repo-stats">
                <span class="repo-visibility" :class="repo.visibility">
                  {{ repo.visibility }}
                </span>
                <span class="repo-size">{{ formatSize(repo.size) }}</span>
                <span class="repo-created">{{ formatDate(repo.created_at) }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, computed, onMounted } from 'vue'
import { useStore } from 'vuex'
import adminService from '@/services/admin'
import { debounce } from 'lodash'

export default {
  name: 'OrganizationOverview',
  setup() {
    const store = useStore()
    const loading = ref(false)
    const loadingMembers = ref(false)
    const loadingRepositories = ref(false)
    const organizations = ref([])
    const organizationStats = ref({})
    const searchQuery = ref('')
    const selectedSizeFilter = ref('')
    const selectedActivityFilter = ref('')
    const sortField = ref('name')
    const sortDirection = ref('asc')
    const currentPage = ref(1)
    const totalPages = ref(1)
    const pageSize = 20

    const showMembersModal = ref(false)
    const showRepositoriesModal = ref(false)
    const selectedOrg = ref(null)
    const orgMembers = ref([])
    const orgRepositories = ref([])

    const hasActiveFilters = computed(() => {
      return searchQuery.value || selectedSizeFilter.value || selectedActivityFilter.value
    })

    const visiblePages = computed(() => {
      const pages = []
      const start = Math.max(1, currentPage.value - 2)
      const end = Math.min(totalPages.value, currentPage.value + 2)

      for (let i = start; i <= end; i++) {
        pages.push(i)
      }

      return pages
    })

    const loadOrganizations = async () => {
      loading.value = true
      try {
        const params = {
          page: currentPage.value,
          limit: pageSize,
          search: searchQuery.value,
          size_filter: selectedSizeFilter.value,
          activity_filter: selectedActivityFilter.value,
          sort_field: sortField.value,
          sort_direction: sortDirection.value
        }

        const response = await adminService.getOrganizations(params)
        organizations.value = response.organizations
        totalPages.value = response.total_pages
      } catch (error) {
        console.error('Failed to load organizations:', error)
        store.dispatch('showErrorToast', 'Failed to load organizations')
      } finally {
        loading.value = false
      }
    }

    const loadOrganizationStats = async () => {
      try {
        const stats = await adminService.getOrganizationStats()
        organizationStats.value = stats
      } catch (error) {
        console.error('Failed to load organization stats:', error)
      }
    }

    const debouncedSearch = debounce(() => {
      currentPage.value = 1
      loadOrganizations()
    }, 300)

    const applyFilters = () => {
      currentPage.value = 1
      loadOrganizations()
    }

    const clearFilters = () => {
      searchQuery.value = ''
      selectedSizeFilter.value = ''
      selectedActivityFilter.value = ''
      currentPage.value = 1
      loadOrganizations()
    }

    const sortBy = (field) => {
      if (sortField.value === field) {
        sortDirection.value = sortDirection.value === 'asc' ? 'desc' : 'asc'
      } else {
        sortField.value = field
        sortDirection.value = 'asc'
      }
      loadOrganizations()
    }

    const getSortIcon = (field) => {
      if (sortField.value !== field) return 'fas fa-sort'
      return sortDirection.value === 'asc' ? 'fas fa-sort-up' : 'fas fa-sort-down'
    }

    const goToPage = (page) => {
      if (page >= 1 && page <= totalPages.value) {
        currentPage.value = page
        loadOrganizations()
      }
    }

    const formatDate = (dateString) => {
      if (!dateString) return 'Never'
      return new Date(dateString).toLocaleDateString()
    }

    const formatRole = (role) => {
      if (!role || role.length === 0) return 'Unknown'
      return role.charAt(0).toUpperCase() + role.slice(1)
    }

    const formatSize = (bytes) => {
      if (!bytes) return '0 B'
      const sizes = ['B', 'KB', 'MB', 'GB']
      const i = Math.floor(Math.log(bytes) / Math.log(1024))
      return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i]
    }

    const getActivityClass = (lastActivity) => {
      if (!lastActivity) return 'inactive'
      const daysSince = (Date.now() - new Date(lastActivity).getTime()) / (1000 * 60 * 60 * 24)
      if (daysSince <= 7) return 'active'
      if (daysSince <= 30) return 'moderate'
      return 'inactive'
    }

    const getActivityStatus = (lastActivity) => {
      if (!lastActivity) return 'No activity'
      const daysSince = (Date.now() - new Date(lastActivity).getTime()) / (1000 * 60 * 60 * 24)
      if (daysSince <= 7) return 'Very active'
      if (daysSince <= 30) return 'Active'
      return 'Inactive'
    }

    const viewMembers = async (org) => {
      selectedOrg.value = org
      showMembersModal.value = true
      loadingMembers.value = true

      try {
        const members = await adminService.getOrganizationMembers(org.id)
        orgMembers.value = members
      } catch (error) {
        console.error('Failed to load organization members:', error)
        store.dispatch('showErrorToast', 'Failed to load organization members')
      } finally {
        loadingMembers.value = false
      }
    }

    const viewRepositories = async (org) => {
      selectedOrg.value = org
      showRepositoriesModal.value = true
      loadingRepositories.value = true

      try {
        const repositories = await adminService.getOrganizationRepositories(org.id)
        orgRepositories.value = repositories
      } catch (error) {
        console.error('Failed to load organization repositories:', error)
        store.dispatch('showErrorToast', 'Failed to load organization repositories')
      } finally {
        loadingRepositories.value = false
      }
    }

    const deleteOrganization = async (org) => {
      if (!confirm(`Are you sure you want to delete organization "${org.display_name || org.name}"? This action cannot be undone and will delete all associated repositories.`)) {
        return
      }

      try {
        await adminService.deleteOrganization(org.id)
        store.dispatch('showSuccessToast', 'Organization deleted successfully')
        loadOrganizations()
        loadOrganizationStats()
      } catch (error) {
        console.error('Failed to delete organization:', error)
        store.dispatch('showErrorToast', 'Failed to delete organization')
      }
    }

    const closeMembersModal = () => {
      showMembersModal.value = false
      selectedOrg.value = null
      orgMembers.value = []
    }

    const closeRepositoriesModal = () => {
      showRepositoriesModal.value = false
      selectedOrg.value = null
      orgRepositories.value = []
    }

    onMounted(() => {
      loadOrganizations()
      loadOrganizationStats()
    })

    return {
      loading,
      loadingMembers,
      loadingRepositories,
      organizations,
      organizationStats,
      searchQuery,
      selectedSizeFilter,
      selectedActivityFilter,
      currentPage,
      totalPages,
      showMembersModal,
      showRepositoriesModal,
      selectedOrg,
      orgMembers,
      orgRepositories,
      hasActiveFilters,
      visiblePages,
      debouncedSearch,
      applyFilters,
      clearFilters,
      sortBy,
      getSortIcon,
      goToPage,
      formatDate,
      formatRole,
      formatSize,
      getActivityClass,
      getActivityStatus,
      viewMembers,
      viewRepositories,
      deleteOrganization,
      closeMembersModal,
      closeRepositoriesModal
    }
  }
}
</script>

<style scoped>
.organization-overview {
  padding: 2rem;
  max-width: 1400px;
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

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 1.5rem;
  margin-bottom: 3rem;
}

.stat-card {
  background: white;
  border-radius: 12px;
  padding: 1.5rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  border: 1px solid #e5e7eb;
  display: flex;
  align-items: center;
  gap: 1rem;
}

.stat-icon {
  width: 60px;
  height: 60px;
  border-radius: 12px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 1.5rem;
}

.stat-content h3 {
  font-size: 2rem;
  font-weight: 700;
  color: #1f2937;
  margin: 0 0 0.25rem 0;
}

.stat-content p {
  font-size: 0.9rem;
  color: #6b7280;
  margin: 0 0 0.5rem 0;
}

.stat-change {
  font-size: 0.8rem;
  font-weight: 500;
  color: #6b7280;
}

.stat-change.positive {
  color: #10b981;
}

.search-section {
  background: white;
  border-radius: 12px;
  padding: 1.5rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  border: 1px solid #e5e7eb;
  margin-bottom: 2rem;
}

.search-bar {
  display: flex;
  gap: 1rem;
  margin-bottom: 1rem;
}

.search-input-group {
  flex: 1;
  position: relative;
}

.search-icon {
  position: absolute;
  left: 1rem;
  top: 50%;
  transform: translateY(-50%);
  color: #6b7280;
}

.search-input {
  width: 100%;
  padding: 0.75rem 1rem 0.75rem 2.5rem;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  font-size: 1rem;
}

.search-input:focus {
  outline: none;
  border-color: #6366f1;
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1);
}

.filters {
  display: flex;
  gap: 1rem;
  align-items: center;
}

.filter-select {
  padding: 0.5rem 1rem;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  background: white;
}

.organizations-table-container {
  background: white;
  border-radius: 12px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  border: 1px solid #e5e7eb;
  overflow: hidden;
  margin-bottom: 2rem;
}

.loading-state,
.empty-state {
  text-align: center;
  padding: 3rem;
  color: #6b7280;
}

.spinner {
  width: 40px;
  height: 40px;
  border: 4px solid #f3f4f6;
  border-top: 4px solid #6366f1;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin: 0 auto 1rem;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.empty-state i {
  font-size: 3rem;
  margin-bottom: 1rem;
  color: #d1d5db;
}

.organizations-table {
  width: 100%;
  border-collapse: collapse;
}

.organizations-table th {
  background: #f9fafb;
  padding: 1rem;
  text-align: left;
  font-weight: 600;
  color: #374151;
  border-bottom: 1px solid #e5e7eb;
}

.organizations-table th.sortable {
  cursor: pointer;
  user-select: none;
}

.organizations-table th.sortable:hover {
  background: #f3f4f6;
}

.organizations-table th i {
  margin-left: 0.5rem;
  color: #9ca3af;
}

.organizations-table td {
  padding: 1rem;
  border-bottom: 1px solid #f3f4f6;
}

.org-row:hover {
  background: #f9fafb;
}

.org-info {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.org-avatar {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  object-fit: cover;
}

.org-details {
  display: flex;
  flex-direction: column;
}

.org-name {
  font-weight: 600;
  color: #1f2937;
}

.org-description {
  font-size: 0.8rem;
  color: #6b7280;
}

.member-info,
.repo-info {
  display: flex;
  flex-direction: column;
}

.member-count,
.repo-count {
  font-weight: 600;
  color: #1f2937;
}

.member-breakdown,
.repo-breakdown {
  font-size: 0.8rem;
  color: #6b7280;
}

.activity-info {
  display: flex;
  flex-direction: column;
}

.activity-date {
  font-weight: 500;
  color: #1f2937;
}

.activity-indicator {
  font-size: 0.8rem;
  font-weight: 500;
}

.activity-indicator.active {
  color: #10b981;
}

.activity-indicator.moderate {
  color: #f59e0b;
}

.activity-indicator.inactive {
  color: #6b7280;
}

.action-buttons {
  display: flex;
  gap: 0.5rem;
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
  text-decoration: none;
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

.pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 1rem;
}

.page-numbers {
  display: flex;
  gap: 0.5rem;
}

.btn {
  padding: 0.5rem 1rem;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  background: white;
  color: #374151;
  cursor: pointer;
  font-weight: 500;
  transition: all 0.2s;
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
  width: 90%;
  max-width: 600px;
  max-height: 90vh;
  overflow-y: auto;
}

.modal.large {
  max-width: 800px;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.5rem;
  border-bottom: 1px solid #e5e7eb;
}

.modal-header h3 {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
  color: #1f2937;
}

.modal-close {
  background: none;
  border: none;
  color: #6b7280;
  cursor: pointer;
  padding: 0.5rem;
  border-radius: 4px;
}

.modal-close:hover {
  background: #f3f4f6;
  color: #374151;
}

.modal-body {
  padding: 1.5rem;
}

.members-list,
.repositories-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.member-item,
.repository-item {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
}

.member-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  object-fit: cover;
}

.member-details {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.member-name {
  font-weight: 500;
  color: #1f2937;
}

.member-email {
  font-size: 0.8rem;
  color: #6b7280;
}

.member-role {
  padding: 0.25rem 0.75rem;
  border-radius: 9999px;
  font-size: 0.8rem;
  font-weight: 500;
}

.member-role.owner {
  background: #fef2f2;
  color: #dc2626;
}

.member-role.admin {
  background: #eff6ff;
  color: #2563eb;
}

.member-role.maintainer {
  background: #f0f9ff;
  color: #0284c7;
}

.member-role.developer {
  background: #f0fdf4;
  color: #16a34a;
}

.member-role.guest {
  background: #f9fafb;
  color: #6b7280;
}

.member-joined {
  font-size: 0.8rem;
  color: #6b7280;
}

.repo-info {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.repo-name {
  font-weight: 500;
  color: #1f2937;
}

.repo-description {
  font-size: 0.8rem;
  color: #6b7280;
}

.repo-stats {
  display: flex;
  gap: 1rem;
  align-items: center;
}

.repo-visibility {
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  font-size: 0.7rem;
  font-weight: 500;
}

.repo-visibility.public {
  background: #f0fdf4;
  color: #16a34a;
}

.repo-visibility.private {
  background: #fef2f2;
  color: #dc2626;
}

.repo-size,
.repo-created {
  font-size: 0.8rem;
  color: #6b7280;
}

@media (max-width: 768px) {
  .organization-overview {
    padding: 1rem;
  }

  .stats-grid {
    grid-template-columns: 1fr;
  }

  .search-bar {
    flex-direction: column;
  }

  .filters {
    flex-wrap: wrap;
  }

  .organizations-table-container {
    overflow-x: auto;
  }

  .organizations-table {
    min-width: 1000px;
  }

  .member-item,
  .repository-item {
    flex-direction: column;
    align-items: flex-start;
  }

  .repo-stats {
    flex-wrap: wrap;
  }
}
</style>
