import { mount } from '@vue/test-utils'
import { createStore } from 'vuex'
import OrganizationOverview from '@/views/OrganizationOverview.vue'
import adminService from '@/services/admin'

// Mock the admin service
jest.mock('@/services/admin')

// Mock lodash debounce
jest.mock('lodash', () => ({
  debounce: (fn) => fn
}))

describe('OrganizationOverview.vue', () => {
  let wrapper
  let store

  const mockOrganizations = [
    {
      id: 1,
      name: 'acme-corp',
      display_name: 'ACME Corporation',
      description: 'A test organization',
      avatar_url: 'https://example.com/avatar1.jpg',
      member_count: 15,
      owner_count: 2,
      repository_count: 25,
      public_repos: 10,
      created_at: '2024-01-01T00:00:00Z',
      last_activity: '2024-01-15T10:00:00Z'
    },
    {
      id: 2,
      name: 'tech-startup',
      display_name: 'Tech Startup',
      description: null,
      avatar_url: null,
      member_count: 5,
      owner_count: 1,
      repository_count: 8,
      public_repos: 3,
      created_at: '2024-01-10T00:00:00Z',
      last_activity: '2023-12-01T10:00:00Z'
    }
  ]

  const mockOrganizationsResponse = {
    organizations: mockOrganizations,
    total_pages: 1
  }

  const mockOrganizationStats = {
    totalOrganizations: 50,
    growth: 12,
    totalMembers: 200,
    memberGrowth: 8,
    totalRepositories: 150,
    repoGrowth: 15,
    pendingInvitations: 5
  }

  const mockMembers = [
    {
      id: 1,
      username: 'john_doe',
      email: 'john@example.com',
      full_name: 'John Doe',
      role: 'owner',
      joined_at: '2024-01-01T00:00:00Z',
      avatar_url: 'https://example.com/avatar1.jpg'
    }
  ]

  const mockRepositories = [
    {
      id: 1,
      name: 'main-project',
      description: 'Main project repository',
      visibility: 'public',
      size: 1024000,
      created_at: '2024-01-05T00:00:00Z'
    }
  ]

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
    adminService.getOrganizations.mockResolvedValue(mockOrganizationsResponse)
    adminService.getOrganizationStats.mockResolvedValue(mockOrganizationStats)
    adminService.getOrganizationMembers.mockResolvedValue(mockMembers)
    adminService.getOrganizationRepositories.mockResolvedValue(mockRepositories)
    adminService.deleteOrganization.mockResolvedValue({})

    wrapper = mount(OrganizationOverview, {
      global: {
        plugins: [store],
        mocks: {
          $router: {
            push: jest.fn()
          }
        },
        stubs: {
          'router-link': {
            template: '<a><slot /></a>',
            props: ['to']
          }
        }
      }
    })
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  it('renders organization overview header correctly', () => {
    expect(wrapper.find('h1').text()).toBe('Organization Overview')
    expect(wrapper.find('.page-subtitle').text()).toBe('Monitor and manage all organizations in the system')
  })

  it('displays organization statistics cards', async () => {
    await wrapper.vm.$nextTick()

    const statCards = wrapper.findAll('.stat-card')
    expect(statCards).toHaveLength(4)

    // Check organization stats
    expect(wrapper.text()).toContain('50')
    expect(wrapper.text()).toContain('Total Organizations')
    expect(wrapper.text()).toContain('+12% this month')

    // Check member stats
    expect(wrapper.text()).toContain('200')
    expect(wrapper.text()).toContain('Total Members')

    // Check repository stats
    expect(wrapper.text()).toContain('150')
    expect(wrapper.text()).toContain('Organization Repositories')

    // Check invitation stats
    expect(wrapper.text()).toContain('5')
    expect(wrapper.text()).toContain('Pending Invitations')
  })

  it('displays search and filter controls', () => {
    expect(wrapper.find('.search-input').exists()).toBe(true)
    expect(wrapper.find('.search-input').attributes('placeholder')).toContain('Search organizations')

    const filterSelects = wrapper.findAll('.filter-select')
    expect(filterSelects).toHaveLength(2) // Size and Activity filters
  })

  it('displays organizations table with correct data', async () => {
    await wrapper.vm.$nextTick()

    const orgRows = wrapper.findAll('.org-row')
    expect(orgRows).toHaveLength(2)

    // Check first organization data
    expect(wrapper.text()).toContain('ACME Corporation')
    expect(wrapper.text()).toContain('A test organization')
    expect(wrapper.text()).toContain('15')
    expect(wrapper.text()).toContain('2 owners, 13 members')
    expect(wrapper.text()).toContain('25')
    expect(wrapper.text()).toContain('10 public, 15 private')

    // Check second organization data
    expect(wrapper.text()).toContain('Tech Startup')
    expect(wrapper.text()).toContain('No description')
    expect(wrapper.text()).toContain('5')
    expect(wrapper.text()).toContain('1 owners, 4 members')
  })

  it('handles organization search', async () => {
    const searchInput = wrapper.find('.search-input')
    await searchInput.setValue('acme')
    await searchInput.trigger('input')

    expect(adminService.getOrganizations).toHaveBeenCalledWith(
      expect.objectContaining({
        search: 'acme',
        page: 1
      })
    )
  })

  it('handles size filter', async () => {
    const sizeFilter = wrapper.findAll('.filter-select')[0]
    await sizeFilter.setValue('large')
    await sizeFilter.trigger('change')

    expect(adminService.getOrganizations).toHaveBeenCalledWith(
      expect.objectContaining({
        size_filter: 'large',
        page: 1
      })
    )
  })

  it('handles activity filter', async () => {
    const activityFilter = wrapper.findAll('.filter-select')[1]
    await activityFilter.setValue('inactive')
    await activityFilter.trigger('change')

    expect(adminService.getOrganizations).toHaveBeenCalledWith(
      expect.objectContaining({
        activity_filter: 'inactive',
        page: 1
      })
    )
  })

  it('handles sorting', async () => {
    const nameHeader = wrapper.findAll('th')[0]
    await nameHeader.trigger('click')

    expect(adminService.getOrganizations).toHaveBeenCalledWith(
      expect.objectContaining({
        sort_field: 'name',
        sort_direction: 'asc'
      })
    )
  })

  it('opens members modal and loads data', async () => {
    await wrapper.vm.$nextTick()

    // Click view members button for first organization
    const membersButton = wrapper.findAll('.btn-icon')[1]
    await membersButton.trigger('click')

    expect(wrapper.vm.showMembersModal).toBe(true)
    expect(wrapper.vm.selectedOrg).toEqual(mockOrganizations[0])
    expect(adminService.getOrganizationMembers).toHaveBeenCalledWith(1)

    await wrapper.vm.$nextTick()
    expect(wrapper.find('.modal h3').text()).toBe('ACME Corporation Members')
  })

  it('opens repositories modal and loads data', async () => {
    await wrapper.vm.$nextTick()

    // Click view repositories button for first organization
    const reposButton = wrapper.findAll('.btn-icon')[2]
    await reposButton.trigger('click')

    expect(wrapper.vm.showRepositoriesModal).toBe(true)
    expect(wrapper.vm.selectedOrg).toEqual(mockOrganizations[0])
    expect(adminService.getOrganizationRepositories).toHaveBeenCalledWith(1)

    await wrapper.vm.$nextTick()
    expect(wrapper.find('.modal h3').text()).toBe('ACME Corporation Repositories')
  })

  it('handles organization deletion with confirmation', async () => {
    // Mock window.confirm
    const originalConfirm = window.confirm
    window.confirm = jest.fn(() => true)

    await wrapper.vm.$nextTick()

    // Click delete button for first organization
    const deleteButton = wrapper.findAll('.btn-icon')[3]
    await deleteButton.trigger('click')

    expect(window.confirm).toHaveBeenCalledWith(
      expect.stringContaining('Are you sure you want to delete organization "ACME Corporation"?')
    )
    expect(adminService.deleteOrganization).toHaveBeenCalledWith(1)

    // Restore window.confirm
    window.confirm = originalConfirm
  })

  it('formats activity status correctly', () => {
    const now = Date.now()
    const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString()
    const thirtyDaysAgo = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString()
    const sixtyDaysAgo = new Date(now - 60 * 24 * 60 * 60 * 1000).toISOString()

    expect(wrapper.vm.getActivityStatus(sevenDaysAgo)).toBe('Very active')
    expect(wrapper.vm.getActivityStatus(thirtyDaysAgo)).toBe('Active')
    expect(wrapper.vm.getActivityStatus(sixtyDaysAgo)).toBe('Inactive')
    expect(wrapper.vm.getActivityStatus(null)).toBe('No activity')
  })

  it('formats activity class correctly', () => {
    const now = Date.now()
    const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString()
    const thirtyDaysAgo = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString()
    const sixtyDaysAgo = new Date(now - 60 * 24 * 60 * 60 * 1000).toISOString()

    expect(wrapper.vm.getActivityClass(sevenDaysAgo)).toBe('active')
    expect(wrapper.vm.getActivityClass(thirtyDaysAgo)).toBe('moderate')
    expect(wrapper.vm.getActivityClass(sixtyDaysAgo)).toBe('inactive')
    expect(wrapper.vm.getActivityClass(null)).toBe('inactive')
  })

  it('formats role correctly', () => {
    expect(wrapper.vm.formatRole('owner')).toBe('Owner')
    expect(wrapper.vm.formatRole('admin')).toBe('Admin')
    expect(wrapper.vm.formatRole('developer')).toBe('Developer')
  })

  it('formats size correctly', () => {
    expect(wrapper.vm.formatSize(1024)).toBe('1 KB')
    expect(wrapper.vm.formatSize(1048576)).toBe('1 MB')
    expect(wrapper.vm.formatSize(1073741824)).toBe('1 GB')
    expect(wrapper.vm.formatSize(0)).toBe('0 B')
    expect(wrapper.vm.formatSize(null)).toBe('0 B')
  })

  it('formats date correctly', () => {
    const date = '2024-01-15T10:30:00Z'
    const formatted = wrapper.vm.formatDate(date)
    expect(formatted).toMatch(/\d{1,2}\/\d{1,2}\/\d{4}/)

    expect(wrapper.vm.formatDate(null)).toBe('Never')
  })

  it('closes members modal correctly', () => {
    wrapper.vm.showMembersModal = true
    wrapper.vm.selectedOrg = mockOrganizations[0]
    wrapper.vm.orgMembers = mockMembers

    wrapper.vm.closeMembersModal()

    expect(wrapper.vm.showMembersModal).toBe(false)
    expect(wrapper.vm.selectedOrg).toBe(null)
    expect(wrapper.vm.orgMembers).toEqual([])
  })

  it('closes repositories modal correctly', () => {
    wrapper.vm.showRepositoriesModal = true
    wrapper.vm.selectedOrg = mockOrganizations[0]
    wrapper.vm.orgRepositories = mockRepositories

    wrapper.vm.closeRepositoriesModal()

    expect(wrapper.vm.showRepositoriesModal).toBe(false)
    expect(wrapper.vm.selectedOrg).toBe(null)
    expect(wrapper.vm.orgRepositories).toEqual([])
  })

  it('handles clear filters', async () => {
    // Set some filters
    wrapper.vm.searchQuery = 'test'
    wrapper.vm.selectedSizeFilter = 'large'
    wrapper.vm.selectedActivityFilter = 'active'

    await wrapper.vm.clearFilters()

    expect(wrapper.vm.searchQuery).toBe('')
    expect(wrapper.vm.selectedSizeFilter).toBe('')
    expect(wrapper.vm.selectedActivityFilter).toBe('')
    expect(wrapper.vm.currentPage).toBe(1)
  })

  it('shows active filters indicator', async () => {
    wrapper.vm.searchQuery = 'test'
    await wrapper.vm.$nextTick()

    expect(wrapper.vm.hasActiveFilters).toBe(true)
    expect(wrapper.find('.btn-secondary').text()).toContain('Clear Filters')
  })

  it('handles loading state', () => {
    wrapper.vm.loading = true
    expect(wrapper.find('.loading-state').exists()).toBe(true)
    expect(wrapper.find('.spinner').exists()).toBe(true)
  })

  it('handles empty state', async () => {
    adminService.getOrganizations.mockResolvedValue({
      organizations: [],
      total_pages: 0
    })

    await wrapper.vm.loadOrganizations()
    await wrapper.vm.$nextTick()

    expect(wrapper.find('.empty-state').exists()).toBe(true)
    expect(wrapper.text()).toContain('No organizations found')
  })

  it('handles API errors gracefully', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation()
    adminService.getOrganizations.mockRejectedValue(new Error('API Error'))

    await wrapper.vm.loadOrganizations()

    expect(consoleError).toHaveBeenCalledWith('Failed to load organizations:', expect.any(Error))
    consoleError.mockRestore()
  })

  it('displays member information in modal', async () => {
    wrapper.vm.showMembersModal = true
    wrapper.vm.selectedOrg = mockOrganizations[0]
    wrapper.vm.orgMembers = mockMembers
    wrapper.vm.loadingMembers = false

    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('john_doe')
    expect(wrapper.text()).toContain('John Doe')
    expect(wrapper.text()).toContain('john@example.com')
    expect(wrapper.text()).toContain('Owner')
  })

  it('displays repository information in modal', async () => {
    wrapper.vm.showRepositoriesModal = true
    wrapper.vm.selectedOrg = mockOrganizations[0]
    wrapper.vm.orgRepositories = mockRepositories
    wrapper.vm.loadingRepositories = false

    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('main-project')
    expect(wrapper.text()).toContain('Main project repository')
    expect(wrapper.text()).toContain('public')
  })
})
