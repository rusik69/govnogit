import { mount } from '@vue/test-utils'
import { createStore } from 'vuex'
import { createRouter, createWebHistory } from 'vue-router'
import Repositories from '@/views/Repositories.vue'
import RepositoryForm from '@/components/repository/RepositoryForm.vue'
import repositoryService from '@/services/repository'

// Mock the repository service
jest.mock('@/services/repository')

describe('Repositories View', () => {
  let wrapper
  let store
  let router

  const mockRepositories = [
    {
      id: 1,
      name: 'repo-1',
      description: 'First repository',
      visibility: 'public',
      language: 'JavaScript',
      stars_count: 5,
      forks_count: 2,
      size: 1024,
      updated_at: '2023-12-01T10:00:00Z',
      created_at: '2023-11-01T10:00:00Z',
      archived: false,
      owner: 'testuser'
    },
    {
      id: 2,
      name: 'repo-2',
      description: 'Second repository',
      visibility: 'private',
      language: 'Python',
      stars_count: 10,
      forks_count: 5,
      size: 2048,
      updated_at: '2023-12-02T10:00:00Z',
      created_at: '2023-11-02T10:00:00Z',
      archived: false,
      owner: 'testuser'
    },
    {
      id: 3,
      name: 'archived-repo',
      description: 'Archived repository',
      visibility: 'public',
      language: 'Go',
      stars_count: 3,
      forks_count: 1,
      size: 512,
      updated_at: '2023-10-01T10:00:00Z',
      created_at: '2023-09-01T10:00:00Z',
      archived: true,
      owner: 'testuser'
    }
  ]

  const createWrapper = (storeState = {}) => {
    store = createStore({
      state: {
        repositories: mockRepositories,
        loading: false,
        error: null,
        user: { username: 'testuser' },
        ...storeState
      },
      getters: {
        currentUser: state => state.user
      },
      actions: {
        fetchRepositories: jest.fn(() => Promise.resolve()),
        createRepository: jest.fn(() => Promise.resolve({ success: true, data: { id: 4 } })),
        updateRepository: jest.fn(() => Promise.resolve({ success: true })),
        deleteRepository: jest.fn(() => Promise.resolve({ success: true }))
      }
    })

    router = createRouter({
      history: createWebHistory(),
      routes: [
        { path: '/repositories', component: Repositories },
        { path: '/repositories/:id', component: { template: '<div>Repository Detail</div>' } }
      ]
    })

    return mount(Repositories, {
      global: {
        plugins: [store, router],
        stubs: {
          RepositoryForm: true
        }
      }
    })
  }

  beforeEach(() => {
    jest.clearAllMocks()
    repositoryService.getCloneUrl.mockReturnValue('https://example.com/testuser/repo.git')
  })

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount()
    }
  })

  describe('rendering', () => {
    test('renders page header correctly', () => {
      wrapper = createWrapper()

      expect(wrapper.find('h1').text()).toBe('Repositories')
      expect(wrapper.find('.header-content p').text()).toBe('Manage your source code repositories')
      expect(wrapper.find('.btn-primary').text()).toContain('New Repository')
    })

    test('displays repository list', () => {
      wrapper = createWrapper()

      const repoCards = wrapper.findAll('.repository-card')
      expect(repoCards).toHaveLength(3)

      expect(repoCards[0].find('h3').text()).toBe('repo-1')
      expect(repoCards[1].find('h3').text()).toBe('repo-2')
      expect(repoCards[2].find('h3').text()).toBe('archived-repo')
    })

    test('displays repository stats', () => {
      wrapper = createWrapper()

      const statsBar = wrapper.find('.stats-bar')
      expect(statsBar.exists()).toBe(true)

      const statItems = statsBar.findAll('.stat-item')
      expect(statItems[0].find('.stat-number').text()).toBe('3') // Total
      expect(statItems[1].find('.stat-number').text()).toBe('2') // Public
      expect(statItems[2].find('.stat-number').text()).toBe('1') // Private
      expect(statItems[3].find('.stat-number').text()).toBe('1') // Archived
    })

    test('shows loading state', () => {
      wrapper = createWrapper({ loading: true })

      expect(wrapper.find('.loading-state').exists()).toBe(true)
      expect(wrapper.find('.spinner').exists()).toBe(true)
      expect(wrapper.find('.repository-list').exists()).toBe(false)
    })

    test('shows empty state when no repositories', () => {
      wrapper = createWrapper({ repositories: [] })

      expect(wrapper.find('.empty-state').exists()).toBe(true)
      expect(wrapper.find('h3').text()).toBe('No repositories yet')
      expect(wrapper.find('.btn-primary').text()).toBe('Create your first repository')
    })

    test('shows filtered empty state', async () => {
      wrapper = createWrapper()

      await wrapper.find('.search-field').setValue('nonexistent')

      expect(wrapper.find('.empty-state').exists()).toBe(true)
      expect(wrapper.find('h3').text()).toBe('No repositories match your criteria')
      expect(wrapper.find('.btn-secondary').text()).toBe('Clear filters')
    })

    test('displays repository badges correctly', () => {
      wrapper = createWrapper()

      const repoCards = wrapper.findAll('.repository-card')

      expect(repoCards[0].find('.badge-public').text()).toBe('public')
      expect(repoCards[1].find('.badge-private').text()).toBe('private')
      expect(repoCards[2].find('.badge-archived').text()).toBe('archived')
    })

    test('shows repository actions on hover', async () => {
      wrapper = createWrapper()

      const repoCard = wrapper.find('.repository-card')
      await repoCard.trigger('mouseenter')

      const actionBtns = repoCard.findAll('.action-btn')
      expect(actionBtns).toHaveLength(3) // Clone, Edit, Delete
    })
  })

  describe('search and filtering', () => {
    test('filters repositories by search query', async () => {
      wrapper = createWrapper()

      await wrapper.find('.search-field').setValue('repo-1')

      expect(wrapper.vm.filteredRepositories).toHaveLength(1)
      expect(wrapper.vm.filteredRepositories[0].name).toBe('repo-1')
    })

    test('filters by visibility', async () => {
      wrapper = createWrapper()

      await wrapper.find('select[aria-label="visibility-filter"]').setValue('public')

      expect(wrapper.vm.filteredRepositories).toHaveLength(2)
      expect(wrapper.vm.filteredRepositories.every(repo => repo.visibility === 'public' || repo.archived)).toBe(true)
    })

    test('filters by language', async () => {
      wrapper = createWrapper()

      await wrapper.find('select[aria-label="language-filter"]').setValue('JavaScript')

      expect(wrapper.vm.filteredRepositories).toHaveLength(1)
      expect(wrapper.vm.filteredRepositories[0].language).toBe('JavaScript')
    })

    test('sorts repositories correctly', async () => {
      wrapper = createWrapper()

      await wrapper.find('select[aria-label="sort-filter"]').setValue('name')
      await wrapper.find('select[aria-label="order-filter"]').setValue('asc')

      const names = wrapper.vm.filteredRepositories.map(repo => repo.name)
      expect(names).toEqual(['archived-repo', 'repo-1', 'repo-2'])
    })

    test('clears search when clear button clicked', async () => {
      wrapper = createWrapper()

      await wrapper.find('.search-field').setValue('test query')
      expect(wrapper.vm.searchQuery).toBe('test query')

      await wrapper.find('.clear-search').trigger('click')
      expect(wrapper.vm.searchQuery).toBe('')
    })

    test('clears all filters when clear filters button clicked', async () => {
      wrapper = createWrapper()

      await wrapper.find('.search-field').setValue('test')
      await wrapper.find('select[aria-label="visibility-filter"]').setValue('public')
      await wrapper.find('select[aria-label="language-filter"]').setValue('JavaScript')

      await wrapper.find('.btn-secondary').trigger('click')

      expect(wrapper.vm.searchQuery).toBe('')
      expect(wrapper.vm.filters.visibility).toBe('')
      expect(wrapper.vm.filters.language).toBe('')
    })
  })

  describe('repository actions', () => {
    test('opens create modal when new repository button clicked', async () => {
      wrapper = createWrapper()

      await wrapper.find('.btn-primary').trigger('click')

      expect(wrapper.vm.showFormModal).toBe(true)
      expect(wrapper.vm.selectedRepository).toBeNull()
    })

    test('opens edit modal when edit button clicked', async () => {
      wrapper = createWrapper()

      await wrapper.find('.action-btn[title="Edit repository"]').trigger('click')

      expect(wrapper.vm.showFormModal).toBe(true)
      expect(wrapper.vm.selectedRepository).toEqual(mockRepositories[0])
    })

    test('opens clone modal when clone button clicked', async () => {
      wrapper = createWrapper()

      await wrapper.find('.action-btn[title="Clone repository"]').trigger('click')

      expect(wrapper.vm.showCloneModal).toBe(true)
      expect(wrapper.vm.cloneRepository).toEqual(mockRepositories[0])
    })

    test('opens delete confirmation when delete button clicked', async () => {
      wrapper = createWrapper()

      await wrapper.find('.action-btn[title="Delete repository"]').trigger('click')

      expect(wrapper.vm.showDeleteModal).toBe(true)
      expect(wrapper.vm.deleteRepository).toEqual(mockRepositories[0])
    })

    test('navigates to repository detail when title clicked', async () => {
      wrapper = createWrapper()
      const pushSpy = jest.spyOn(wrapper.vm.$router, 'push')

      await wrapper.find('.repo-title').trigger('click')

      expect(pushSpy).toHaveBeenCalledWith('/repositories/1')
    })
  })

  describe('repository form modal', () => {
    test('handles repository creation successfully', async () => {
      wrapper = createWrapper()

      await wrapper.find('.btn-primary').trigger('click')

      const repositoryForm = wrapper.findComponent(RepositoryForm)
      await repositoryForm.vm.$emit('submit', {
        name: 'new-repo',
        description: 'New repository',
        visibility: 'public'
      })

      expect(store.dispatch).toHaveBeenCalledWith('createRepository', {
        name: 'new-repo',
        description: 'New repository',
        visibility: 'public'
      })
    })

    test('handles repository update successfully', async () => {
      wrapper = createWrapper()

      // Open edit modal
      wrapper.vm.selectedRepository = mockRepositories[0]
      wrapper.vm.showFormModal = true
      await wrapper.vm.$nextTick()

      const repositoryForm = wrapper.findComponent(RepositoryForm)
      await repositoryForm.vm.$emit('submit', {
        name: 'updated-repo',
        description: 'Updated repository'
      })

      expect(store.dispatch).toHaveBeenCalledWith('updateRepository', {
        id: 1,
        data: {
          name: 'updated-repo',
          description: 'Updated repository'
        }
      })
    })

    test('closes modal when cancel emitted', async () => {
      wrapper = createWrapper()

      wrapper.vm.showFormModal = true
      await wrapper.vm.$nextTick()

      const repositoryForm = wrapper.findComponent(RepositoryForm)
      await repositoryForm.vm.$emit('cancel')

      expect(wrapper.vm.showFormModal).toBe(false)
    })
  })

  describe('clone modal', () => {
    test('generates correct clone URL', () => {
      wrapper = createWrapper()
      wrapper.vm.cloneRepository = mockRepositories[0]
      wrapper.vm.cloneProtocol = 'https'

      expect(wrapper.vm.cloneUrl).toBe('https://example.com/testuser/repo.git')
    })

    test('copies clone URL to clipboard', async () => {
      // Mock clipboard API
      Object.assign(navigator, {
        clipboard: {
          writeText: jest.fn(() => Promise.resolve())
        }
      })

      wrapper = createWrapper()
      wrapper.vm.cloneRepository = mockRepositories[0]
      wrapper.vm.showCloneModal = true
      await wrapper.vm.$nextTick()

      await wrapper.find('.copy-btn').trigger('click')

      expect(navigator.clipboard.writeText).toHaveBeenCalledWith('https://example.com/testuser/repo.git')
      expect(wrapper.vm.copySuccess).toBe(true)
    })

    test('switches between HTTPS and SSH protocols', async () => {
      wrapper = createWrapper()
      wrapper.vm.cloneRepository = mockRepositories[0]
      wrapper.vm.showCloneModal = true
      await wrapper.vm.$nextTick()

      await wrapper.find('input[value="ssh"]').setChecked()

      expect(wrapper.vm.cloneProtocol).toBe('ssh')
    })
  })

  describe('delete modal', () => {
    test('requires correct repository name for deletion', async () => {
      wrapper = createWrapper()
      wrapper.vm.deleteRepository = mockRepositories[0]
      wrapper.vm.showDeleteModal = true
      await wrapper.vm.$nextTick()

      const deleteButton = wrapper.find('.btn-danger')
      expect(deleteButton.attributes('disabled')).toBeDefined()

      await wrapper.find('.confirm-field').setValue('repo-1')
      expect(deleteButton.attributes('disabled')).toBeUndefined()
    })

    test('deletes repository when confirmed', async () => {
      wrapper = createWrapper()
      wrapper.vm.deleteRepository = mockRepositories[0]
      wrapper.vm.deleteConfirmation = 'repo-1'
      wrapper.vm.showDeleteModal = true
      await wrapper.vm.$nextTick()

      await wrapper.find('.btn-danger').trigger('click')

      expect(store.dispatch).toHaveBeenCalledWith('deleteRepository', 1)
    })
  })

  describe('utility functions', () => {
    test('formats file sizes correctly', () => {
      wrapper = createWrapper()

      expect(wrapper.vm.formatFileSize(0)).toBe('0 B')
      expect(wrapper.vm.formatFileSize(1024)).toBe('1.0 KB')
      expect(wrapper.vm.formatFileSize(1048576)).toBe('1.0 MB')
      expect(wrapper.vm.formatFileSize(1073741824)).toBe('1.0 GB')
    })

    test('formats relative dates correctly', () => {
      wrapper = createWrapper()

      const now = new Date()
      const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000)
      const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000)

      expect(wrapper.vm.formatRelativeDate(oneHourAgo.toISOString())).toBe('1 hours ago')
      expect(wrapper.vm.formatRelativeDate(oneDayAgo.toISOString())).toBe('1 days ago')
    })

    test('returns correct language colors', () => {
      wrapper = createWrapper()

      expect(wrapper.vm.getLanguageColor('JavaScript')).toBe('#f1e05a')
      expect(wrapper.vm.getLanguageColor('Python')).toBe('#3572A5')
      expect(wrapper.vm.getLanguageColor('UnknownLanguage')).toBe('#586069')
    })
  })

  describe('lifecycle', () => {
    test('fetches repositories on mount', () => {
      wrapper = createWrapper()

      expect(store.dispatch).toHaveBeenCalledWith('fetchRepositories')
    })

    test('cleans up timers on unmount', () => {
      wrapper = createWrapper()
      wrapper.vm.searchTimer = setTimeout(() => {}, 1000)
      const timerId = wrapper.vm.searchTimer

      wrapper.unmount()

      // Timer should be cleared
      expect(clearTimeout).toHaveBeenCalledWith(timerId)
    })
  })

  describe('responsive behavior', () => {
    test('shows repository actions on mobile', () => {
      // Simulate mobile viewport
      global.innerWidth = 500
      wrapper = createWrapper()

      const repoCard = wrapper.find('.repository-card')
      const actions = repoCard.find('.repo-actions')

      // On mobile, actions should always be visible
      expect(actions.classes()).toContain('mobile-visible')
    })
  })

  describe('error handling', () => {
    test('displays error message when repository operations fail', async () => {
      const errorStore = createStore({
        state: { repositories: [], loading: false, error: null, user: { username: 'testuser' } },
        getters: { currentUser: state => state.user },
        actions: {
          fetchRepositories: jest.fn(() => Promise.resolve()),
          createRepository: jest.fn(() => Promise.resolve({ success: false, error: 'Creation failed' })),
          updateRepository: jest.fn(() => Promise.resolve({ success: true })),
          deleteRepository: jest.fn(() => Promise.resolve({ success: true }))
        }
      })

      wrapper = mount(Repositories, {
        global: {
          plugins: [errorStore, router],
          stubs: { RepositoryForm: true }
        }
      })

      await wrapper.find('.btn-primary').trigger('click')

      const repositoryForm = wrapper.findComponent(RepositoryForm)
      await repositoryForm.vm.$emit('submit', { name: 'test-repo' })

      expect(wrapper.vm.formError).toBe('Creation failed')
    })
  })
})
