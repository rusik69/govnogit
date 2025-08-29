import { mount } from '@vue/test-utils'
import { createStore } from 'vuex'
import UserManagement from '@/views/UserManagement.vue'
import adminService from '@/services/admin'

// Mock the admin service
jest.mock('@/services/admin')

// Mock lodash debounce
jest.mock('lodash', () => ({
  debounce: (fn) => fn
}))

describe('UserManagement.vue', () => {
  let wrapper
  let store

  const mockUsers = [
    {
      id: 1,
      username: 'john_doe',
      email: 'john@example.com',
      full_name: 'John Doe',
      role: 'user',
      is_active: true,
      last_login_at: '2024-01-15T10:30:00Z',
      avatar_url: 'https://example.com/avatar1.jpg'
    },
    {
      id: 2,
      username: 'jane_admin',
      email: 'jane@example.com',
      full_name: 'Jane Admin',
      role: 'admin',
      is_active: true,
      last_login_at: '2024-01-14T15:20:00Z',
      avatar_url: null
    }
  ]

  const mockUsersResponse = {
    users: mockUsers,
    total_pages: 1,
    total_count: 2
  }

  beforeEach(() => {
    store = createStore({
      state: {
        user: { id: 1, username: 'admin', role: 'admin' }
      },
      actions: {
        showErrorToast: jest.fn(),
        showSuccessToast: jest.fn()
      }
    })

    // Mock admin service methods
    adminService.getUsers.mockResolvedValue(mockUsersResponse)
    adminService.createUser.mockResolvedValue({ id: 3 })
    adminService.updateUser.mockResolvedValue({})
    adminService.deleteUser.mockResolvedValue({})
    adminService.updateUserStatus.mockResolvedValue({})

    wrapper = mount(UserManagement, {
      global: {
        plugins: [store]
      }
    })
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  it('renders user management header correctly', () => {
    expect(wrapper.find('h1').text()).toBe('User Management')
    expect(wrapper.find('.page-subtitle').text()).toBe('Manage system users and their permissions')
  })

  it('displays search and filter controls', () => {
    expect(wrapper.find('.search-input').exists()).toBe(true)
    expect(wrapper.find('.search-input').attributes('placeholder')).toContain('Search users')

    const filterSelects = wrapper.findAll('.filter-select')
    expect(filterSelects).toHaveLength(2) // Role and Status filters

    expect(wrapper.find('.btn-primary').text()).toContain('Create User')
  })

  it('displays users table with correct data', async () => {
    await wrapper.vm.$nextTick()

    const userRows = wrapper.findAll('.user-row')
    expect(userRows).toHaveLength(2)

    // Check first user data
    expect(wrapper.text()).toContain('john_doe')
    expect(wrapper.text()).toContain('John Doe')
    expect(wrapper.text()).toContain('john@example.com')
    expect(wrapper.text()).toContain('User')
    expect(wrapper.text()).toContain('Active')

    // Check second user data
    expect(wrapper.text()).toContain('jane_admin')
    expect(wrapper.text()).toContain('Jane Admin')
    expect(wrapper.text()).toContain('jane@example.com')
    expect(wrapper.text()).toContain('Admin')
  })

  it('handles user search', async () => {
    const searchInput = wrapper.find('.search-input')
    await searchInput.setValue('john')
    await searchInput.trigger('input')

    expect(adminService.getUsers).toHaveBeenCalledWith(
      expect.objectContaining({
        search: 'john',
        page: 1
      })
    )
  })

  it('handles role filter', async () => {
    const roleFilter = wrapper.findAll('.filter-select')[0]
    await roleFilter.setValue('admin')
    await roleFilter.trigger('change')

    expect(adminService.getUsers).toHaveBeenCalledWith(
      expect.objectContaining({
        role: 'admin',
        page: 1
      })
    )
  })

  it('handles status filter', async () => {
    const statusFilter = wrapper.findAll('.filter-select')[1]
    await statusFilter.setValue('inactive')
    await statusFilter.trigger('change')

    expect(adminService.getUsers).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'inactive',
        page: 1
      })
    )
  })

  it('opens create user modal', async () => {
    const createButton = wrapper.find('.btn-primary')
    await createButton.trigger('click')

    expect(wrapper.vm.showCreateUserModal).toBe(true)
    expect(wrapper.find('.modal').exists()).toBe(true)
    expect(wrapper.find('.modal h3').text()).toBe('Create New User')
  })

  it('handles user creation', async () => {
    // Open create modal
    wrapper.vm.showCreateUserModal = true
    await wrapper.vm.$nextTick()

    // Fill form
    const usernameInput = wrapper.find('#username')
    const emailInput = wrapper.find('#email')
    const passwordInput = wrapper.find('#password')

    await usernameInput.setValue('new_user')
    await emailInput.setValue('new@example.com')
    await passwordInput.setValue('password123')

    // Submit form
    const form = wrapper.find('form')
    await form.trigger('submit')

    expect(adminService.createUser).toHaveBeenCalledWith(
      expect.objectContaining({
        username: 'new_user',
        email: 'new@example.com',
        password: 'password123'
      })
    )
  })

  it('handles user editing', async () => {
    await wrapper.vm.$nextTick()

    // Click edit button for first user
    const editButton = wrapper.findAll('.btn-icon')[0]
    await editButton.trigger('click')

    expect(wrapper.vm.showEditUserModal).toBe(true)
    expect(wrapper.vm.editingUser).toEqual(mockUsers[0])
    expect(wrapper.vm.userForm.username).toBe('john_doe')
  })

  it('handles user status toggle', async () => {
    await wrapper.vm.$nextTick()

    // Click status toggle button for first user
    const statusButton = wrapper.findAll('.btn-icon')[1]
    await statusButton.trigger('click')

    expect(adminService.updateUserStatus).toHaveBeenCalledWith(1, false)
  })

  it('handles user deletion with confirmation', async () => {
    // Mock window.confirm
    const originalConfirm = window.confirm
    window.confirm = jest.fn(() => true)

    await wrapper.vm.$nextTick()

    // Click delete button for first user
    const deleteButton = wrapper.findAll('.btn-icon')[2]
    await deleteButton.trigger('click')

    expect(window.confirm).toHaveBeenCalledWith(
      'Are you sure you want to delete user "john_doe"? This action cannot be undone.'
    )
    expect(adminService.deleteUser).toHaveBeenCalledWith(1)

    // Restore window.confirm
    window.confirm = originalConfirm
  })

  it('handles sorting', async () => {
    const usernameHeader = wrapper.findAll('th')[0]
    await usernameHeader.trigger('click')

    expect(adminService.getUsers).toHaveBeenCalledWith(
      expect.objectContaining({
        sort_field: 'username',
        sort_direction: 'asc'
      })
    )

    // Click again to reverse sort
    await usernameHeader.trigger('click')

    expect(adminService.getUsers).toHaveBeenCalledWith(
      expect.objectContaining({
        sort_field: 'username',
        sort_direction: 'desc'
      })
    )
  })

  it('displays correct sort icons', () => {
    // Default sort field is username, ascending
    expect(wrapper.vm.getSortIcon('username')).toBe('fas fa-sort-up')
    expect(wrapper.vm.getSortIcon('email')).toBe('fas fa-sort')

    // Change sort direction
    wrapper.vm.sortDirection = 'desc'
    expect(wrapper.vm.getSortIcon('username')).toBe('fas fa-sort-down')
  })

  it('formats role correctly', () => {
    expect(wrapper.vm.formatRole('admin')).toBe('Admin')
    expect(wrapper.vm.formatRole('user')).toBe('User')
    expect(wrapper.vm.formatRole('root')).toBe('Root')
  })

  it('formats date correctly', () => {
    const date = '2024-01-15T10:30:00Z'
    const formatted = wrapper.vm.formatDate(date)
    expect(formatted).toMatch(/\d{1,2}\/\d{1,2}\/\d{4}/)

    expect(wrapper.vm.formatDate(null)).toBe('Never')
  })

  it('handles clear filters', async () => {
    // Set some filters
    wrapper.vm.searchQuery = 'test'
    wrapper.vm.selectedRole = 'admin'
    wrapper.vm.selectedStatus = 'active'

    await wrapper.vm.clearFilters()

    expect(wrapper.vm.searchQuery).toBe('')
    expect(wrapper.vm.selectedRole).toBe('')
    expect(wrapper.vm.selectedStatus).toBe('')
    expect(wrapper.vm.currentPage).toBe(1)
  })

  it('shows active filters indicator', async () => {
    wrapper.vm.searchQuery = 'test'
    await wrapper.vm.$nextTick()

    expect(wrapper.vm.hasActiveFilters).toBe(true)
    expect(wrapper.find('.btn-secondary').text()).toContain('Clear Filters')
  })

  it('handles pagination', async () => {
    // Mock response with multiple pages
    adminService.getUsers.mockResolvedValue({
      users: mockUsers,
      total_pages: 3,
      total_count: 50
    })

    wrapper.vm.totalPages = 3
    wrapper.vm.currentPage = 1
    await wrapper.vm.$nextTick()

    // Test next page
    await wrapper.vm.goToPage(2)
    expect(wrapper.vm.currentPage).toBe(2)
    expect(adminService.getUsers).toHaveBeenCalledWith(
      expect.objectContaining({ page: 2 })
    )
  })

  it('closes modals correctly', async () => {
    wrapper.vm.showCreateUserModal = true
    wrapper.vm.showEditUserModal = true

    wrapper.vm.closeModals()

    expect(wrapper.vm.showCreateUserModal).toBe(false)
    expect(wrapper.vm.showEditUserModal).toBe(false)
    expect(wrapper.vm.editingUser).toBe(null)
    expect(wrapper.vm.userForm.username).toBe('')
  })

  it('handles loading state', () => {
    wrapper.vm.loading = true
    expect(wrapper.find('.loading-state').exists()).toBe(true)
    expect(wrapper.find('.spinner').exists()).toBe(true)
  })

  it('handles empty state', async () => {
    adminService.getUsers.mockResolvedValue({
      users: [],
      total_pages: 0,
      total_count: 0
    })

    await wrapper.vm.loadUsers()
    await wrapper.vm.$nextTick()

    expect(wrapper.find('.empty-state').exists()).toBe(true)
    expect(wrapper.text()).toContain('No users found')
  })

  it('handles API errors gracefully', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation()
    adminService.getUsers.mockRejectedValue(new Error('API Error'))

    await wrapper.vm.loadUsers()

    expect(consoleError).toHaveBeenCalledWith('Failed to load users:', expect.any(Error))
    consoleError.mockRestore()
  })
})
