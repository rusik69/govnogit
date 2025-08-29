import { mount } from '@vue/test-utils'
import { createStore } from 'vuex'
import AdminDashboard from '@/views/AdminDashboard.vue'
import adminService from '@/services/admin'

// Mock the admin service
jest.mock('@/services/admin')

describe('AdminDashboard.vue', () => {
  let wrapper
  let store

  const mockSystemStats = {
    totalUsers: 150,
    userGrowth: 12,
    totalOrganizations: 25,
    orgGrowth: 8,
    totalRepositories: 300,
    repoGrowth: 15,
    systemHealth: 'Excellent'
  }

  const mockRecentActivity = [
    {
      id: 1,
      type: 'user_created',
      description: 'New user "john_doe" registered',
      timestamp: '2024-01-15T10:30:00Z'
    },
    {
      id: 2,
      type: 'organization_created',
      description: 'Organization "acme-corp" was created',
      timestamp: '2024-01-15T09:15:00Z'
    }
  ]

  const mockSystemAlerts = [
    {
      id: 1,
      severity: 'warning',
      title: 'High Memory Usage',
      message: 'System memory usage is above 80%',
      timestamp: '2024-01-15T11:00:00Z'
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
    adminService.getSystemStats.mockResolvedValue(mockSystemStats)
    adminService.getRecentActivity.mockResolvedValue(mockRecentActivity)
    adminService.getSystemAlerts.mockResolvedValue(mockSystemAlerts)
    adminService.dismissAlert.mockResolvedValue({})

    wrapper = mount(AdminDashboard, {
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

  it('renders admin dashboard header correctly', () => {
    expect(wrapper.find('h1').text()).toBe('Admin Dashboard')
    expect(wrapper.find('.admin-subtitle').text()).toBe('System administration and monitoring')
  })

  it('displays system statistics cards', async () => {
    await wrapper.vm.$nextTick()

    const statCards = wrapper.findAll('.stat-card')
    expect(statCards).toHaveLength(4)

    // Check user stats
    expect(wrapper.text()).toContain('150')
    expect(wrapper.text()).toContain('Total Users')
    expect(wrapper.text()).toContain('+12% this month')

    // Check organization stats
    expect(wrapper.text()).toContain('25')
    expect(wrapper.text()).toContain('Organizations')

    // Check repository stats
    expect(wrapper.text()).toContain('300')
    expect(wrapper.text()).toContain('Repositories')

    // Check system health
    expect(wrapper.text()).toContain('Excellent')
    expect(wrapper.text()).toContain('System Health')
  })

  it('displays quick action buttons', () => {
    const actionButtons = wrapper.findAll('.action-btn')
    expect(actionButtons).toHaveLength(4)

    const buttonTexts = actionButtons.map(btn => btn.text())
    expect(buttonTexts).toContain('Manage Users')
    expect(buttonTexts).toContain('Manage Organizations')
    expect(buttonTexts).toContain('System Settings')
    expect(buttonTexts).toContain('Audit Logs')
  })

  it('displays recent activity', async () => {
    await wrapper.vm.$nextTick()

    expect(wrapper.find('.recent-activity h2').text()).toBe('Recent Activity')

    const activityItems = wrapper.findAll('.activity-item')
    expect(activityItems).toHaveLength(2)

    expect(wrapper.text()).toContain('New user "john_doe" registered')
    expect(wrapper.text()).toContain('Organization "acme-corp" was created')
  })

  it('displays system alerts', async () => {
    await wrapper.vm.$nextTick()

    expect(wrapper.find('.system-alerts h2').text()).toBe('System Alerts')

    const alertItems = wrapper.findAll('.alert-item')
    expect(alertItems).toHaveLength(1)

    expect(wrapper.text()).toContain('High Memory Usage')
    expect(wrapper.text()).toContain('System memory usage is above 80%')
  })

  it('handles alert dismissal', async () => {
    await wrapper.vm.$nextTick()

    const dismissButton = wrapper.find('.alert-dismiss')
    await dismissButton.trigger('click')

    expect(adminService.dismissAlert).toHaveBeenCalledWith(1)
  })

  it('handles loading state', async () => {
    // Create a new wrapper with pending promises
    const pendingPromise = new Promise(() => {}) // Never resolves
    adminService.getSystemStats.mockReturnValue(pendingPromise)
    adminService.getRecentActivity.mockReturnValue(pendingPromise)
    adminService.getSystemAlerts.mockReturnValue(pendingPromise)

    const loadingWrapper = mount(AdminDashboard, {
      global: {
        plugins: [store],
        stubs: {
          'router-link': {
            template: '<a><slot /></a>',
            props: ['to']
          }
        }
      }
    })

    expect(loadingWrapper.vm.loading).toBe(true)
  })

  it('handles API errors gracefully', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation()
    adminService.getSystemStats.mockRejectedValue(new Error('API Error'))

    const errorWrapper = mount(AdminDashboard, {
      global: {
        plugins: [store],
        stubs: {
          'router-link': {
            template: '<a><slot /></a>',
            props: ['to']
          }
        }
      }
    })

    await errorWrapper.vm.$nextTick()
    await new Promise(resolve => setTimeout(resolve, 0))

    expect(consoleError).toHaveBeenCalledWith('Failed to load dashboard data:', expect.any(Error))
    consoleError.mockRestore()
  })

  it('formats health status correctly', () => {
    expect(wrapper.vm.getHealthStatus('Excellent')).toBe('All systems operational')
    expect(wrapper.vm.getHealthStatus('Good')).toBe('Minor issues detected')
    expect(wrapper.vm.getHealthStatus('Warning')).toBe('Attention required')
    expect(wrapper.vm.getHealthStatus('Critical')).toBe('Immediate action needed')
    expect(wrapper.vm.getHealthStatus('Unknown')).toBe('Status unknown')
  })

  it('returns correct health class', () => {
    expect(wrapper.vm.getHealthClass('Excellent')).toBe('positive')
    expect(wrapper.vm.getHealthClass('Good')).toBe('positive')
    expect(wrapper.vm.getHealthClass('Warning')).toBe('warning')
    expect(wrapper.vm.getHealthClass('Critical')).toBe('negative')
    expect(wrapper.vm.getHealthClass('Unknown')).toBe('')
  })

  it('returns correct activity icon', () => {
    expect(wrapper.vm.getActivityIcon('user_created')).toBe('fas fa-user-plus')
    expect(wrapper.vm.getActivityIcon('organization_created')).toBe('fas fa-building')
    expect(wrapper.vm.getActivityIcon('repository_created')).toBe('fas fa-code-branch')
    expect(wrapper.vm.getActivityIcon('security_event')).toBe('fas fa-shield-alt')
    expect(wrapper.vm.getActivityIcon('unknown')).toBe('fas fa-info-circle')
  })

  it('returns correct alert icon', () => {
    expect(wrapper.vm.getAlertIcon('critical')).toBe('fas fa-exclamation-triangle')
    expect(wrapper.vm.getAlertIcon('warning')).toBe('fas fa-exclamation-circle')
    expect(wrapper.vm.getAlertIcon('info')).toBe('fas fa-info-circle')
    expect(wrapper.vm.getAlertIcon('unknown')).toBe('fas fa-bell')
  })

  it('formats time correctly', () => {
    const timestamp = '2024-01-15T10:30:00Z'
    const formatted = wrapper.vm.formatTime(timestamp)
    expect(formatted).toMatch(/\d{1,2}\/\d{1,2}\/\d{4}/)
  })
})
