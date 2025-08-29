import { mount } from '@vue/test-utils'
import OrganizationDashboard from '@/components/organization/OrganizationDashboard.vue'

describe('OrganizationDashboard.vue', () => {
  const mockOrganization = {
    id: 1,
    name: 'test-org',
    display_name: 'Test Organization',
    description: 'A test organization',
    avatar_url: 'https://example.com/avatar.jpg',
    location: 'San Francisco, CA',
    website: 'https://example.com',
    created_at: '2023-01-01T00:00:00Z'
  }

  const mockStats = {
    members_count: 5,
    repositories_count: 10,
    commits_count: 100,
    total_size: 1024000
  }

  const mockRecentActivity = [
    {
      id: 1,
      user: { username: 'testuser', avatar_url: null },
      description: 'created repository test-repo',
      created_at: '2023-12-01T10:00:00Z'
    }
  ]

  const mockTopRepositories = [
    {
      id: 1,
      name: 'test-repo',
      description: 'A test repository',
      visibility: 'public',
      stars_count: 5,
      forks_count: 2,
      updated_at: '2023-12-01T10:00:00Z'
    }
  ]

  const mockRecentMembers = [
    {
      id: 1,
      user: { username: 'testuser', full_name: 'Test User', avatar_url: null },
      role: 'owner'
    }
  ]

  const defaultProps = {
    organization: mockOrganization,
    stats: mockStats,
    recentActivity: mockRecentActivity,
    topRepositories: mockTopRepositories,
    recentMembers: mockRecentMembers,
    userRole: 'owner'
  }

  it('renders organization information correctly', () => {
    const wrapper = mount(OrganizationDashboard, {
      props: defaultProps
    })

    expect(wrapper.find('.organization-name').text()).toBe('Test Organization')
    expect(wrapper.find('.organization-description').text()).toBe('A test organization')
    expect(wrapper.text()).toContain('San Francisco, CA')
    expect(wrapper.text()).toContain('https://example.com')
  })

  it('displays organization stats correctly', () => {
    const wrapper = mount(OrganizationDashboard, {
      props: defaultProps
    })

    const statCards = wrapper.findAll('.stat-card')
    expect(statCards).toHaveLength(4)

    expect(wrapper.text()).toContain('5') // members count
    expect(wrapper.text()).toContain('10') // repositories count
    expect(wrapper.text()).toContain('100') // commits count
    expect(wrapper.text()).toContain('1000.0 KB') // total size
  })

  it('shows management buttons for owners and admins', () => {
    const wrapper = mount(OrganizationDashboard, {
      props: {
        ...defaultProps,
        userRole: 'owner'
      }
    })

    const buttons = wrapper.findAll('button')
    const settingsButton = buttons.find(btn => btn.text().includes('Settings'))
    const manageMembersButton = buttons.find(btn => btn.text().includes('Manage Members'))

    expect(settingsButton).toBeTruthy()
    expect(manageMembersButton).toBeTruthy()
  })

  it('hides management buttons for non-privileged users', () => {
    const wrapper = mount(OrganizationDashboard, {
      props: {
        ...defaultProps,
        userRole: 'guest'
      }
    })

    const buttons = wrapper.findAll('button')
    const settingsButton = buttons.find(btn => btn.text().includes('Settings'))
    const manageMembersButton = buttons.find(btn => btn.text().includes('Manage Members'))

    expect(settingsButton).toBeFalsy()
    expect(manageMembersButton).toBeFalsy()
  })

  it('displays recent activity correctly', () => {
    const wrapper = mount(OrganizationDashboard, {
      props: defaultProps
    })

    expect(wrapper.text()).toContain('testuser')
    expect(wrapper.text()).toContain('created repository test-repo')
  })

  it('displays top repositories correctly', () => {
    const wrapper = mount(OrganizationDashboard, {
      props: defaultProps
    })

    expect(wrapper.text()).toContain('test-repo')
    expect(wrapper.text()).toContain('A test repository')
    expect(wrapper.text()).toContain('public')
  })

  it('displays recent members correctly', () => {
    const wrapper = mount(OrganizationDashboard, {
      props: defaultProps
    })

    expect(wrapper.text()).toContain('Test User')
    expect(wrapper.text()).toContain('@testuser')
    expect(wrapper.text()).toContain('owner')
  })

  it('emits events when buttons are clicked', async () => {
    const wrapper = mount(OrganizationDashboard, {
      props: {
        ...defaultProps,
        userRole: 'owner'
      }
    })

    const buttons = wrapper.findAll('button')
    const settingsButton = buttons.find(btn => btn.text().includes('Settings'))
    const manageMembersButton = buttons.find(btn => btn.text().includes('Manage Members'))

    await settingsButton.trigger('click')
    expect(wrapper.emitted('edit-organization')).toBeTruthy()

    await manageMembersButton.trigger('click')
    expect(wrapper.emitted('manage-members')).toBeTruthy()
  })

  it('shows loading spinner when loading', () => {
    const wrapper = mount(OrganizationDashboard, {
      props: {
        ...defaultProps,
        loading: true
      }
    })

    expect(wrapper.findComponent({ name: 'LoadingSpinner' }).exists()).toBe(true)
  })

  it('formats dates correctly', () => {
    const wrapper = mount(OrganizationDashboard, {
      props: defaultProps
    })

    expect(wrapper.text()).toContain('Created January 1, 2023')
  })

  it('formats file sizes correctly', () => {
    const wrapper = mount(OrganizationDashboard, {
      props: {
        ...defaultProps,
        stats: { ...mockStats, total_size: 1073741824 } // 1GB
      }
    })

    expect(wrapper.text()).toContain('1.0 GB')
  })

  it('shows empty states when no data is available', () => {
    const wrapper = mount(OrganizationDashboard, {
      props: {
        ...defaultProps,
        recentActivity: [],
        topRepositories: [],
        recentMembers: []
      }
    })

    expect(wrapper.text()).toContain('No recent activity')
    expect(wrapper.text()).toContain('No repositories yet')
    expect(wrapper.text()).toContain('No members yet')
  })

  it('shows create repository button for users with permission', () => {
    const wrapper = mount(OrganizationDashboard, {
      props: {
        ...defaultProps,
        topRepositories: [],
        userRole: 'developer'
      }
    })

    const buttons = wrapper.findAll('button')
    const createRepoButton = buttons.find(btn => btn.text().includes('Create Repository'))
    expect(createRepoButton).toBeTruthy()
  })
})
