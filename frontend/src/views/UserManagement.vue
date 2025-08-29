<template>
  <div class="user-management">
    <div class="page-header">
      <h1>User Management</h1>
      <p class="page-subtitle">Manage system users and their permissions</p>
    </div>

    <!-- Search and Filters -->
    <div class="search-section">
      <div class="search-bar">
        <div class="search-input-group">
          <i class="fas fa-search search-icon"></i>
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Search users by name, email, username, or bio..."
            class="search-input"
            @input="debouncedSearch"
          />
        </div>
        <button
          @click="toggleAdvancedFilters"
          class="btn btn-outline-primary"
          :class="{ 'active': showAdvancedFilters }"
        >
          <i class="fas fa-filter"></i>
          Advanced Filters
        </button>
        <button
          class="btn btn-primary"
          @click="showCreateUserModal = true"
        >
          <i class="fas fa-plus"></i>
          Create User
        </button>
      </div>

      <div class="filters">
        <select v-model="selectedRole" @change="applyFilters" class="filter-select">
          <option value="">All Roles</option>
          <option value="root">Root</option>
          <option value="admin">Admin</option>
          <option value="user">User</option>
        </select>

        <select v-model="selectedStatus" @change="applyFilters" class="filter-select">
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>

        <select v-model="sortBy" @change="applyFilters" class="filter-select">
          <option value="created_at">Sort by Created Date</option>
          <option value="username">Sort by Username</option>
          <option value="full_name">Sort by Full Name</option>
          <option value="last_login_at">Sort by Last Login</option>
          <option value="repository_count">Sort by Repositories</option>
          <option value="organization_count">Sort by Organizations</option>
        </select>

        <select v-model="sortOrder" @change="applyFilters" class="filter-select">
          <option value="desc">Descending</option>
          <option value="asc">Ascending</option>
        </select>

        <button
          v-if="hasActiveFilters"
          @click="clearFilters"
          class="btn btn-secondary"
        >
          Clear Filters
        </button>
      </div>

      <!-- Advanced Filters Panel -->
      <div v-if="showAdvancedFilters" class="advanced-filters">
        <div class="advanced-filters-grid">
          <div class="filter-group">
            <label>Location</label>
            <input
              v-model="advancedFilters.location"
              type="text"
              placeholder="Filter by location..."
              class="filter-input"
              @input="debouncedSearch"
            />
          </div>

          <div class="filter-group">
            <label>Has Repositories</label>
            <select v-model="advancedFilters.hasRepositories" @change="applyFilters" class="filter-select">
              <option value="">Any</option>
              <option value="true">Has Repositories</option>
              <option value="false">No Repositories</option>
            </select>
          </div>

          <div class="filter-group">
            <label>Has Organizations</label>
            <select v-model="advancedFilters.hasOrganizations" @change="applyFilters" class="filter-select">
              <option value="">Any</option>
              <option value="true">Member of Organizations</option>
              <option value="false">Not in Organizations</option>
            </select>
          </div>

          <div class="filter-group">
            <label>Created After</label>
            <input
              v-model="advancedFilters.createdAfter"
              type="date"
              class="filter-input"
              @change="applyFilters"
            />
          </div>

          <div class="filter-group">
            <label>Created Before</label>
            <input
              v-model="advancedFilters.createdBefore"
              type="date"
              class="filter-input"
              @change="applyFilters"
            />
          </div>

          <div class="filter-group">
            <label>Last Login After</label>
            <input
              v-model="advancedFilters.lastLoginAfter"
              type="date"
              class="filter-input"
              @change="applyFilters"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- Users Table -->
    <div class="users-table-container">
      <div v-if="loading" class="loading-state">
        <div class="spinner"></div>
        <p>Loading users...</p>
      </div>

      <div v-else-if="users.length === 0" class="empty-state">
        <i class="fas fa-users"></i>
        <h3>No users found</h3>
        <p>{{ searchQuery ? 'No users match your search criteria' : 'No users have been created yet' }}</p>
      </div>

      <table v-else class="users-table">
        <thead>
          <tr>
            <th @click="sortByField('username')" class="sortable">
              Username
              <i :class="getSortIcon('username')"></i>
            </th>
            <th @click="sortByField('full_name')" class="sortable">
              Full Name
              <i :class="getSortIcon('full_name')"></i>
            </th>
            <th @click="sortByField('email')" class="sortable">
              Email
              <i :class="getSortIcon('email')"></i>
            </th>
            <th @click="sortByField('role')" class="sortable">
              Role
              <i :class="getSortIcon('role')"></i>
            </th>
            <th @click="sortByField('is_active')" class="sortable">
              Status
              <i :class="getSortIcon('is_active')"></i>
            </th>
            <th @click="sortByField('last_login_at')" class="sortable">
              Last Login
              <i :class="getSortIcon('last_login_at')"></i>
            </th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="user in users" :key="user.id" class="user-row">
            <td>
              <div class="user-info">
                <img
                  :src="user.avatar_url || '/default-avatar.png'"
                  :alt="user.username"
                  class="user-avatar"
                />
                <span class="username">{{ user.username }}</span>
              </div>
            </td>
            <td>{{ user.full_name || '-' }}</td>
            <td>{{ user.email }}</td>
            <td>
              <span class="role-badge" :class="user.role">
                {{ formatRole(user.role) }}
              </span>
            </td>
            <td>
              <span class="status-badge" :class="{ active: user.is_active, inactive: !user.is_active }">
                {{ user.is_active ? 'Active' : 'Inactive' }}
              </span>
            </td>
            <td>{{ formatDate(user.last_login_at) }}</td>
            <td>
              <div class="action-buttons">
                <button
                  @click="editUser(user)"
                  class="btn-icon"
                  title="Edit User"
                >
                  <i class="fas fa-edit"></i>
                </button>
                <button
                  @click="toggleUserStatus(user)"
                  class="btn-icon"
                  :class="{ danger: user.is_active }"
                  :title="user.is_active ? 'Deactivate User' : 'Activate User'"
                >
                  <i :class="user.is_active ? 'fas fa-user-slash' : 'fas fa-user-check'"></i>
                </button>
                <button
                  @click="deleteUser(user)"
                  class="btn-icon danger"
                  title="Delete User"
                  :disabled="user.role === 'root'"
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

    <!-- Create/Edit User Modal -->
    <div v-if="showCreateUserModal || showEditUserModal" class="modal-overlay" @click="closeModals">
      <div class="modal" @click.stop>
        <div class="modal-header">
          <h3>{{ showCreateUserModal ? 'Create New User' : 'Edit User' }}</h3>
          <button @click="closeModals" class="modal-close">
            <i class="fas fa-times"></i>
          </button>
        </div>

        <form @submit.prevent="saveUser" class="modal-body">
          <div class="form-group">
            <label for="username">Username *</label>
            <input
              id="username"
              v-model="userForm.username"
              type="text"
              required
              :disabled="showEditUserModal"
              class="form-input"
            />
          </div>

          <div class="form-group">
            <label for="email">Email *</label>
            <input
              id="email"
              v-model="userForm.email"
              type="email"
              required
              class="form-input"
            />
          </div>

          <div class="form-group">
            <label for="full_name">Full Name</label>
            <input
              id="full_name"
              v-model="userForm.full_name"
              type="text"
              class="form-input"
            />
          </div>

          <div class="form-group">
            <label for="role">Role *</label>
            <select id="role" v-model="userForm.role" required class="form-select">
              <option value="user">User</option>
              <option value="admin">Admin</option>
              <option value="root" v-if="currentUser.role === 'root'">Root</option>
            </select>
          </div>

          <div v-if="showCreateUserModal" class="form-group">
            <label for="password">Password *</label>
            <input
              id="password"
              v-model="userForm.password"
              type="password"
              required
              class="form-input"
            />
          </div>

          <div class="form-group">
            <label class="checkbox-label">
              <input
                v-model="userForm.is_active"
                type="checkbox"
                class="form-checkbox"
              />
              Active User
            </label>
          </div>

          <div class="modal-actions">
            <button type="button" @click="closeModals" class="btn btn-secondary">
              Cancel
            </button>
            <button type="submit" class="btn btn-primary" :disabled="saving">
              {{ saving ? 'Saving...' : (showCreateUserModal ? 'Create User' : 'Update User') }}
            </button>
          </div>
        </form>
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
  name: 'UserManagement',
  setup() {
    const store = useStore()
    const loading = ref(false)
    const saving = ref(false)
    const users = ref([])
    const searchQuery = ref('')
    const selectedRole = ref('')
    const selectedStatus = ref('')
    const sortBy = ref('created_at')
    const sortOrder = ref('desc')
    const showAdvancedFilters = ref(false)
    const advancedFilters = ref({
      location: '',
      hasRepositories: '',
      hasOrganizations: '',
      createdAfter: '',
      createdBefore: '',
      lastLoginAfter: ''
    })
    const currentPage = ref(1)
    const totalPages = ref(1)
    const totalUsers = ref(0)
    const pageSize = 20

    const showCreateUserModal = ref(false)
    const showEditUserModal = ref(false)
    const userForm = ref({
      username: '',
      email: '',
      full_name: '',
      role: 'user',
      password: '',
      is_active: true
    })
    const editingUser = ref(null)

    const currentUser = computed(() => store.state.user)

    const hasActiveFilters = computed(() => {
      return searchQuery.value || selectedRole.value || selectedStatus.value ||
             advancedFilters.value.location || advancedFilters.value.hasRepositories ||
             advancedFilters.value.hasOrganizations || advancedFilters.value.createdAfter ||
             advancedFilters.value.createdBefore || advancedFilters.value.lastLoginAfter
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

    const loadUsers = async () => {
      loading.value = true
      try {
        const params = {
          query: searchQuery.value,
          role: selectedRole.value,
          is_active: selectedStatus.value === 'active' ? true : selectedStatus.value === 'inactive' ? false : undefined,
          location: advancedFilters.value.location,
          has_repositories: advancedFilters.value.hasRepositories === 'true' ? true : advancedFilters.value.hasRepositories === 'false' ? false : undefined,
          has_organizations: advancedFilters.value.hasOrganizations === 'true' ? true : advancedFilters.value.hasOrganizations === 'false' ? false : undefined,
          created_after: advancedFilters.value.createdAfter,
          created_before: advancedFilters.value.createdBefore,
          last_login_after: advancedFilters.value.lastLoginAfter,
          sort_by: sortBy.value,
          sort_order: sortOrder.value,
          limit: pageSize,
          offset: (currentPage.value - 1) * pageSize
        }

        // Remove undefined values
        Object.keys(params).forEach(key => params[key] === undefined && delete params[key])

        const response = await adminService.searchUsers(params)
        users.value = response.users || []
        totalPages.value = response.total_pages || 1
        totalUsers.value = response.total || 0
      } catch (error) {
        console.error('Failed to load users:', error)
        store.dispatch('showErrorToast', 'Failed to load users')
      } finally {
        loading.value = false
      }
    }

    const debouncedSearch = debounce(() => {
      currentPage.value = 1
      loadUsers()
    }, 300)

    const applyFilters = () => {
      currentPage.value = 1
      loadUsers()
    }

    const toggleAdvancedFilters = () => {
      showAdvancedFilters.value = !showAdvancedFilters.value
    }

    const clearFilters = () => {
      searchQuery.value = ''
      selectedRole.value = ''
      selectedStatus.value = ''
      sortBy.value = 'created_at'
      sortOrder.value = 'desc'
      advancedFilters.value = {
        location: '',
        hasRepositories: '',
        hasOrganizations: '',
        createdAfter: '',
        createdBefore: '',
        lastLoginAfter: ''
      }
      currentPage.value = 1
      loadUsers()
    }

    const sortByField = (field) => {
      if (sortBy.value === field) {
        sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc'
      } else {
        sortBy.value = field
        sortOrder.value = 'asc'
      }
      loadUsers()
    }

    const getSortIcon = (field) => {
      if (sortBy.value !== field) return 'fas fa-sort'
      return sortOrder.value === 'asc' ? 'fas fa-sort-up' : 'fas fa-sort-down'
    }

    const goToPage = (page) => {
      if (page >= 1 && page <= totalPages.value) {
        currentPage.value = page
        loadUsers()
      }
    }

    const formatRole = (role) => {
      if (!role || role.length === 0) return 'Unknown'
      return role.charAt(0).toUpperCase() + role.slice(1)
    }

    const formatDate = (dateString) => {
      if (!dateString) return 'Never'
      return new Date(dateString).toLocaleDateString()
    }

    const editUser = (user) => {
      editingUser.value = user
      userForm.value = {
        username: user.username,
        email: user.email,
        full_name: user.full_name || '',
        role: user.role,
        is_active: user.is_active
      }
      showEditUserModal.value = true
    }

    const toggleUserStatus = async (user) => {
      try {
        await adminService.updateUserStatus(user.id, !user.is_active)
        user.is_active = !user.is_active
        store.dispatch('showSuccessToast', `User ${user.is_active ? 'activated' : 'deactivated'}`)
      } catch (error) {
        console.error('Failed to update user status:', error)
        store.dispatch('showErrorToast', 'Failed to update user status')
      }
    }

    const deleteUser = async (user) => {
      if (!confirm(`Are you sure you want to delete user "${user.username}"? This action cannot be undone.`)) {
        return
      }

      try {
        await adminService.deleteUser(user.id)
        store.dispatch('showSuccessToast', 'User deleted successfully')
        loadUsers()
      } catch (error) {
        console.error('Failed to delete user:', error)
        store.dispatch('showErrorToast', 'Failed to delete user')
      }
    }

    const saveUser = async () => {
      saving.value = true
      try {
        if (showCreateUserModal.value) {
          await adminService.createUser(userForm.value)
          store.dispatch('showSuccessToast', 'User created successfully')
        } else {
          await adminService.updateUser(editingUser.value.id, userForm.value)
          store.dispatch('showSuccessToast', 'User updated successfully')
        }
        closeModals()
        loadUsers()
      } catch (error) {
        console.error('Failed to save user:', error)
        store.dispatch('showErrorToast', 'Failed to save user')
      } finally {
        saving.value = false
      }
    }

    const closeModals = () => {
      showCreateUserModal.value = false
      showEditUserModal.value = false
      editingUser.value = null
      userForm.value = {
        username: '',
        email: '',
        full_name: '',
        role: 'user',
        password: '',
        is_active: true
      }
    }

    onMounted(() => {
      loadUsers()
    })

    return {
      loading,
      saving,
      users,
      searchQuery,
      selectedRole,
      selectedStatus,
      sortBy,
      sortOrder,
      showAdvancedFilters,
      advancedFilters,
      currentPage,
      totalPages,
      totalUsers,
      showCreateUserModal,
      showEditUserModal,
      userForm,
      currentUser,
      hasActiveFilters,
      visiblePages,
      debouncedSearch,
      applyFilters,
      clearFilters,
      toggleAdvancedFilters,
      sortByField,
      getSortIcon,
      goToPage,
      formatRole,
      formatDate,
      editUser,
      toggleUserStatus,
      deleteUser,
      saveUser,
      closeModals
    }
  }
}
</script>

<style scoped>
.user-management {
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

.filter-select:focus {
  outline: none;
  border-color: #6366f1;
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1);
}

.advanced-filters {
  margin-top: 1rem;
  padding: 1rem;
  background: #f9fafb;
  border-radius: 8px;
  border: 1px solid #e5e7eb;
}

.advanced-filters-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
}

.filter-group {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.filter-group label {
  font-size: 0.875rem;
  font-weight: 500;
  color: #374151;
}

.filter-input {
  padding: 0.5rem;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  background: white;
  font-size: 0.875rem;
}

.filter-input:focus {
  outline: none;
  border-color: #6366f1;
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1);
}

.btn.active {
  background-color: #6366f1;
  color: white;
}

.users-table-container {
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

.users-table {
  width: 100%;
  border-collapse: collapse;
}

.users-table th {
  background: #f9fafb;
  padding: 1rem;
  text-align: left;
  font-weight: 600;
  color: #374151;
  border-bottom: 1px solid #e5e7eb;
}

.users-table th.sortable {
  cursor: pointer;
  user-select: none;
}

.users-table th.sortable:hover {
  background: #f3f4f6;
}

.users-table th i {
  margin-left: 0.5rem;
  color: #9ca3af;
}

.users-table td {
  padding: 1rem;
  border-bottom: 1px solid #f3f4f6;
}

.user-row:hover {
  background: #f9fafb;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.user-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  object-fit: cover;
}

.username {
  font-weight: 500;
  color: #1f2937;
}

.role-badge {
  padding: 0.25rem 0.75rem;
  border-radius: 9999px;
  font-size: 0.8rem;
  font-weight: 500;
}

.role-badge.root {
  background: #fef2f2;
  color: #dc2626;
}

.role-badge.admin {
  background: #eff6ff;
  color: #2563eb;
}

.role-badge.user {
  background: #f0fdf4;
  color: #16a34a;
}

.status-badge {
  padding: 0.25rem 0.75rem;
  border-radius: 9999px;
  font-size: 0.8rem;
  font-weight: 500;
}

.status-badge.active {
  background: #f0fdf4;
  color: #16a34a;
}

.status-badge.inactive {
  background: #fef2f2;
  color: #dc2626;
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

.btn-icon:disabled {
  opacity: 0.5;
  cursor: not-allowed;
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
  max-width: 500px;
  max-height: 90vh;
  overflow-y: auto;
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
.form-select {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 1rem;
}

.form-input:focus,
.form-select:focus {
  outline: none;
  border-color: #6366f1;
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1);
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

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 1rem;
  margin-top: 2rem;
}

@media (max-width: 768px) {
  .user-management {
    padding: 1rem;
  }

  .search-bar {
    flex-direction: column;
  }

  .filters {
    flex-wrap: wrap;
  }

  .users-table-container {
    overflow-x: auto;
  }

  .users-table {
    min-width: 800px;
  }

  .pagination {
    flex-wrap: wrap;
  }
}
</style>
