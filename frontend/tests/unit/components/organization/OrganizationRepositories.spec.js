import { mount } from '@vue/test-utils'
import OrganizationRepositories from '@/components/organization/OrganizationRepositories.vue'

describe('OrganizationRepositories.vue', () => {
  const mockOrganization = {
    id: 1,
    name: 'test-org',
    display_name: 'Test Organization'
  }

  const mockRepositories = [
    {
      id: 1,
      name: 'test-repo-1',
      description: 'First test repository',
      visibility: 'public',
      language: 'JavaScript',
      stars_count: 5,
      forks_count: 2,
      size: 1024000,
      is_archived: false,
      updated_at: '2023-12-01T10:00:00Z'
    },
    {
      id: 2,
      name: 'test-repo-2',
      description: 'Second test repository',
      visibility: 'private',
      language: 'Python',
      stars_count: 3,
      forks_count: 1,
      size: 2048000,
      is_archived: true,
      updated_at: '2023-11-15T10:00:00Z'
    }
  ]

  const mockStats = {
    total: 2,
    public: 1,
    private: 1,
    total_size: 3072000
  }

  const mockPagination = {
    current_page: 1,
    per_page: 20,
    total: 2
  }

  const defaultProps = {
    organization: mockOrganization,
    repositories: mockRepositories,
    stats: mockStats,
    pagination: mockPagination,
    userRole: 'owner'
  }

  it('renders repository management interface correctly', () => {
    const wrapper = mount(OrganizationRepositories, {
      props: defaultProps
    })

    expect(wrapper.find('h1').text()).toBe('Repositories')
    expect(wrapper.text()).toContain('Manage organization repositories and access')
  })

  it('displays repository statistics correctly', () => {
    const wrapper = mount(OrganizationRepositories, {
      props: defaultProps
    })

    expect(wrapper.text()).toContain('2') // total repositories
    expect(wrapper.text()).toContain('1') // public repositories
    expect(wrapper.text()).toContain('1') // private repositories
    expect(wrapper.text()).toContain('3.0 MB') // total size
  })

  it('shows new repository button for privileged users', () => {
    const wrapper = mount(OrganizationRepositories, {
      props: {
        ...defaultProps,
        userRole: 'developer'
      }
    })

    expect(wrapper.find('button:contains("New Repository")').exists()).toBe(true)
  })

  it('hides new repository button for guests', () => {
    const wrapper = mount(OrganizationRepositories, {
      props: {
        ...defaultProps,
        userRole: 'guest'
      }
    })

    expect(wrapper.find('button:contains("New Repository")').exists()).toBe(false)
  })

  it('displays repositories correctly', () => {
    const wrapper = mount(OrganizationRepositories, {
      props: defaultProps
    })

    expect(wrapper.text()).toContain('test-repo-1')
    expect(wrapper.text()).toContain('First test repository')
    expect(wrapper.text()).toContain('public')
    expect(wrapper.text()).toContain('JavaScript')
    expect(wrapper.text()).toContain('5') // stars
    expect(wrapper.text()).toContain('2') // forks

    expect(wrapper.text()).toContain('test-repo-2')
    expect(wrapper.text()).toContain('Second test repository')
    expect(wrapper.text()).toContain('private')
    expect(wrapper.text()).toContain('Python')
    expect(wrapper.text()).toContain('Archived')
  })

  it('filters repositories by search query', async () => {
    const wrapper = mount(OrganizationRepositories, {
      props: defaultProps
    })

    await wrapper.find('.search-input').setValue('test-repo-1')

    expect(wrapper.text()).toContain('test-repo-1')
    expect(wrapper.text()).not.toContain('test-repo-2')
  })

  it('filters repositories by visibility', async () => {
    const wrapper = mount(OrganizationRepositories, {
      props: defaultProps
    })

    await wrapper.find('select').setValue('public')

    expect(wrapper.text()).toContain('test-repo-1')
    expect(wrapper.text()).not.toContain('test-repo-2')
  })

  it('sorts repositories correctly', async () => {
    const wrapper = mount(OrganizationRepositories, {
      props: defaultProps
    })

    // Test name sorting
    await wrapper.findAll('select')[1].setValue('name')

    const repositoryItems = wrapper.findAll('.repository-item')
    expect(repositoryItems[0].text()).toContain('test-repo-1')
    expect(repositoryItems[1].text()).toContain('test-repo-2')
  })

  it('shows management buttons for privileged users', () => {
    const wrapper = mount(OrganizationRepositories, {
      props: {
        ...defaultProps,
        userRole: 'maintainer'
      }
    })

    expect(wrapper.find('button:contains("Settings")').exists()).toBe(true)
    expect(wrapper.find('.dropdown-toggle').exists()).toBe(true)
  })

  it('hides management buttons for non-privileged users', () => {
    const wrapper = mount(OrganizationRepositories, {
      props: {
        ...defaultProps,
        userRole: 'guest'
      }
    })

    expect(wrapper.find('button:contains("Settings")').exists()).toBe(false)
    expect(wrapper.find('.dropdown-toggle').exists()).toBe(false)
  })

  it('opens dropdown menu when clicked', async () => {
    const wrapper = mount(OrganizationRepositories, {
      props: defaultProps
    })

    await wrapper.find('.dropdown-toggle').trigger('click')

    expect(wrapper.find('.dropdown-menu').exists()).toBe(true)
    expect(wrapper.text()).toContain('Transfer')
    expect(wrapper.text()).toContain('Archive')
    expect(wrapper.text()).toContain('Delete')
  })

  it('shows different archive text for archived repositories', async () => {
    const wrapper = mount(OrganizationRepositories, {
      props: defaultProps
    })

    const dropdownToggles = wrapper.findAll('.dropdown-toggle')
    await dropdownToggles[1].trigger('click') // Second repo (archived)

    expect(wrapper.text()).toContain('Unarchive')
  })

  it('emits events when repository actions are triggered', async () => {
    const wrapper = mount(OrganizationRepositories, {
      props: defaultProps
    })

    // Test view repository
    await wrapper.find('.repository-item').trigger('click')
    expect(wrapper.emitted('view-repository')).toBeTruthy()

    // Test create repository
    await wrapper.find('button:contains("New Repository")').trigger('click')
    expect(wrapper.emitted('create-repository')).toBeTruthy()

    // Test edit repository
    await wrapper.find('button:contains("Settings")').trigger('click')
    expect(wrapper.emitted('edit-repository')).toBeTruthy()
  })

  it('shows delete confirmation modal', async () => {
    const wrapper = mount(OrganizationRepositories, {
      props: defaultProps
    })

    await wrapper.find('.dropdown-toggle').trigger('click')
    await wrapper.find('button:contains("Delete")').trigger('click')

    expect(wrapper.find('.modal-overlay').exists()).toBe(true)
    expect(wrapper.text()).toContain('Delete Repository')
    expect(wrapper.text()).toContain('test-repo-1')
  })

  it('enables delete button only when confirmation matches', async () => {
    const wrapper = mount(OrganizationRepositories, {
      props: defaultProps
    })

    await wrapper.find('.dropdown-toggle').trigger('click')
    await wrapper.find('button:contains("Delete")').trigger('click')

    const deleteButton = wrapper.find('.modal button:contains("Delete Repository")')
    expect(deleteButton.attributes('disabled')).toBeDefined()

    await wrapper.find('#delete_confirmation').setValue('test-repo-1')
    expect(deleteButton.attributes('disabled')).toBeUndefined()
  })

  it('shows pagination when needed', () => {
    const wrapper = mount(OrganizationRepositories, {
      props: {
        ...defaultProps,
        pagination: {
          current_page: 1,
          per_page: 1,
          total: 2
        }
      }
    })

    expect(wrapper.find('.pagination').exists()).toBe(true)
    expect(wrapper.text()).toContain('Page 1 of 2')
  })

  it('emits page change event', async () => {
    const wrapper = mount(OrganizationRepositories, {
      props: {
        ...defaultProps,
        pagination: {
          current_page: 1,
          per_page: 1,
          total: 2
        }
      }
    })

    await wrapper.find('button:contains("Next")').trigger('click')
    expect(wrapper.emitted('change-page')).toBeTruthy()
    expect(wrapper.emitted('change-page')[0][0]).toBe(2)
  })

  it('shows empty state when no repositories', () => {
    const wrapper = mount(OrganizationRepositories, {
      props: {
        ...defaultProps,
        repositories: []
      }
    })

    expect(wrapper.text()).toContain('No repositories found')
    expect(wrapper.text()).toContain('This organization doesn\'t have any repositories yet')
  })

  it('shows create repository button in empty state for privileged users', () => {
    const wrapper = mount(OrganizationRepositories, {
      props: {
        ...defaultProps,
        repositories: [],
        userRole: 'developer'
      }
    })

    expect(wrapper.find('button:contains("Create your first repository")').exists()).toBe(true)
  })

  it('formats file sizes correctly', () => {
    const wrapper = mount(OrganizationRepositories, {
      props: defaultProps
    })

    expect(wrapper.text()).toContain('1000.0 KB')
    expect(wrapper.text()).toContain('2.0 MB')
  })

  it('shows loading spinner when loading', () => {
    const wrapper = mount(OrganizationRepositories, {
      props: {
        ...defaultProps,
        loading: true
      }
    })

    expect(wrapper.findComponent({ name: 'LoadingSpinner' }).exists()).toBe(true)
  })

  it('emits filter updates when filters change', async () => {
    const wrapper = mount(OrganizationRepositories, {
      props: defaultProps
    })

    await wrapper.find('.search-input').setValue('test')

    expect(wrapper.emitted('update-filters')).toBeTruthy()
    expect(wrapper.emitted('update-filters')[0][0]).toEqual({
      search: 'test',
      visibility: '',
      sort: 'updated',
      order: 'desc'
    })
  })
})
