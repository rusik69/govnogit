import { mount } from '@vue/test-utils'
import { createStore } from 'vuex'
import CommitHistory from '@/components/repository/CommitHistory.vue'

// Mock store
const createMockStore = (mockCommits = []) => {
  const mockAction = jest.fn(() => Promise.resolve({
    success: true,
    data: {
      commits: mockCommits,
      total: mockCommits.length,
      has_more: false,
      limit: 20,
      offset: 0
    }
  }))

  return {
    store: createStore({
      state: {},
      actions: {
        fetchRepositoryCommits: mockAction
      }
    }),
    mockAction
  }
}

// Mock commit data
const mockCommits = [
  {
    hash: 'abc123def456789',
    message: 'Initial commit',
    author: 'John Doe',
    email: 'john@example.com',
    timestamp: '2023-12-01T10:00:00Z',
    parents: []
  },
  {
    hash: 'def456ghi789012',
    message: 'Add new feature',
    author: 'Jane Smith',
    email: 'jane@example.com',
    timestamp: '2023-12-02T14:30:00Z',
    parents: ['abc123def456789']
  },
  {
    hash: 'ghi789jkl012345',
    message: 'Fix bug in authentication',
    author: 'Bob Johnson',
    email: 'bob@example.com',
    timestamp: '2023-12-03T09:15:00Z',
    parents: ['def456ghi789012']
  }
]

describe('CommitHistory.vue', () => {
  let wrapper
  let store
  let mockAction

  beforeEach(() => {
    const mockStore = createMockStore(mockCommits)
    store = mockStore.store
    mockAction = mockStore.mockAction

    wrapper = mount(CommitHistory, {
      props: {
        repositoryId: 1
      },
      global: {
        plugins: [store]
      }
    })
  })

  afterEach(() => {
    wrapper.unmount()
  })

  describe('Component Rendering', () => {
    it('renders commit history header', () => {
      expect(wrapper.find('.commit-history-header h3').text()).toBe('Commit History')
      expect(wrapper.find('.btn-refresh').exists()).toBe(true)
    })

    it('renders loading state initially', () => {
      // Create a new wrapper that hasn't finished loading yet
      const loadingWrapper = mount(CommitHistory, {
        props: { repositoryId: 1 },
        global: { plugins: [store] }
      })

      // Check loading state before commits are loaded (synchronously)
      expect(loadingWrapper.vm.loading).toBe(true)
    })

    it('renders commit list when commits are loaded', async () => {
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      expect(wrapper.find('.commit-list').exists()).toBe(true)
      expect(wrapper.findAll('.commit-item')).toHaveLength(mockCommits.length)
    })

    it('renders empty state when no commits', async () => {
      const emptyMockStore = createMockStore([])
      const emptyWrapper = mount(CommitHistory, {
        props: { repositoryId: 1 },
        global: { plugins: [emptyMockStore.store] }
      })

      await emptyWrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      expect(emptyWrapper.find('.empty-state').exists()).toBe(true)
      expect(emptyWrapper.find('.empty-state p').text()).toBe('No commits found in this repository.')
    })
  })

  describe('Commit Display', () => {
    beforeEach(async () => {
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))
    })

    it('displays commit information correctly', () => {
      const firstCommit = wrapper.find('.commit-item')

      expect(firstCommit.find('.commit-message').text()).toBe(mockCommits[0].message)
      expect(firstCommit.find('.commit-author').text()).toBe(mockCommits[0].author)
      expect(firstCommit.find('.commit-hash').text()).toBe(mockCommits[0].hash.substring(0, 7))
    })

    it('displays author initials in avatar', () => {
      const firstCommit = wrapper.find('.commit-item')
      const avatar = firstCommit.find('.avatar-placeholder')

      expect(avatar.text()).toBe('JD') // John Doe -> JD
    })

    it('formats commit dates correctly', () => {
      const commitItems = wrapper.findAll('.commit-item')
      const dateElements = commitItems.map(item => item.find('.commit-date'))

      dateElements.forEach(dateEl => {
        expect(dateEl.text()).toBeTruthy()
        expect(dateEl.text()).not.toBe('Unknown date')
      })
    })

    it('displays commit hash with tooltip', () => {
      const firstCommit = wrapper.find('.commit-item')
      const hashElement = firstCommit.find('.commit-hash')

      expect(hashElement.attributes('title')).toBe(mockCommits[0].hash)
    })
  })

  describe('User Interactions', () => {
    beforeEach(async () => {
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))
    })

    it('selects commit when clicked', async () => {
      const firstCommit = wrapper.find('.commit-item')

      await firstCommit.trigger('click')

      expect(firstCommit.classes()).toContain('selected')
      expect(wrapper.vm.selectedCommit).toEqual(mockCommits[0])
    })

    it('emits commit-selected event when commit is clicked', async () => {
      const firstCommit = wrapper.find('.commit-item')

      await firstCommit.trigger('click')

      expect(wrapper.emitted('commit-selected')).toBeTruthy()
      expect(wrapper.emitted('commit-selected')[0]).toEqual([mockCommits[0]])
    })

    it('emits view-diff event when view diff button is clicked', async () => {
      const viewDiffButton = wrapper.find('.btn-view-diff')

      await viewDiffButton.trigger('click')

      expect(wrapper.emitted('view-diff')).toBeTruthy()
      expect(wrapper.emitted('view-diff')[0]).toEqual([mockCommits[0]])
    })

    it('prevents event propagation when view diff button is clicked', async () => {
      const firstCommit = wrapper.find('.commit-item')
      const viewDiffButton = firstCommit.find('.btn-view-diff')

      await viewDiffButton.trigger('click')

      // Commit should not be selected when view diff button is clicked
      expect(firstCommit.classes()).not.toContain('selected')
    })

    it('refreshes commits when refresh button is clicked', async () => {
      const refreshButton = wrapper.find('.btn-refresh')

      await refreshButton.trigger('click')

      expect(mockAction).toHaveBeenCalledTimes(2) // Once on mount, once on refresh
    })
  })

  describe('Pagination', () => {
    it('shows load more button when hasMore is true', async () => {
      const mockStoreWithMore = createStore({
        state: {},
        actions: {
          fetchRepositoryCommits: jest.fn(() => Promise.resolve({
            success: true,
            data: {
              commits: mockCommits,
              total: 100,
              has_more: true,
              limit: 20,
              offset: 0
            }
          }))
        }
      })

      const wrapperWithMore = mount(CommitHistory, {
        props: { repositoryId: 1 },
        global: { plugins: [mockStoreWithMore] }
      })

      await wrapperWithMore.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      expect(wrapperWithMore.find('.btn-load-more').exists()).toBe(true)
    })

    it('hides load more button when hasMore is false', async () => {
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      expect(wrapper.find('.btn-load-more').exists()).toBe(false)
    })

    it('loads more commits when load more button is clicked', async () => {
      // Set up wrapper with hasMore = true
      wrapper.vm.hasMore = true
      await wrapper.vm.$nextTick()

      const loadMoreButton = wrapper.find('.btn-load-more')
      await loadMoreButton.trigger('click')

      expect(mockAction).toHaveBeenCalledWith(
        expect.any(Object), // Vuex context
        expect.objectContaining({
          id: 1,
          limit: 20,
          offset: 20
        })
      )
    })
  })

  describe('Error Handling', () => {
    it('displays error message when commit loading fails', async () => {
      const errorStore = createStore({
        state: {},
        actions: {
          fetchRepositoryCommits: jest.fn(() => Promise.resolve({
            success: false,
            error: 'Failed to load commits'
          }))
        }
      })

      const errorWrapper = mount(CommitHistory, {
        props: { repositoryId: 1 },
        global: { plugins: [errorStore] }
      })

      await errorWrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      expect(errorWrapper.find('.error-message').exists()).toBe(true)
      expect(errorWrapper.find('.error-message').text()).toBe('Failed to load commits')
    })
  })

  describe('Props and Watchers', () => {
    it('reloads commits when repositoryId changes', async () => {
      await wrapper.setProps({ repositoryId: 2 })

      expect(mockAction).toHaveBeenCalledWith(
        expect.any(Object), // Vuex context
        expect.objectContaining({
          id: 2
        })
      )
    })

    it('reloads commits when filePath changes', async () => {
      await wrapper.setProps({ filePath: 'src/main.js' })

      expect(mockAction).toHaveBeenCalledWith(
        expect.any(Object), // Vuex context
        expect.objectContaining({
          path: 'src/main.js'
        })
      )
    })
  })

  describe('Utility Methods', () => {
    it('generates correct author initials', () => {
      expect(wrapper.vm.getAuthorInitials('John Doe')).toBe('JD')
      expect(wrapper.vm.getAuthorInitials('Jane')).toBe('J')
      expect(wrapper.vm.getAuthorInitials('')).toBe('?')
      expect(wrapper.vm.getAuthorInitials(null)).toBe('?')
    })

    it('formats dates correctly', () => {
      const now = new Date()
      const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000)
      const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000)
      const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)

      expect(wrapper.vm.formatDate(oneHourAgo.toISOString())).toContain('hour')
      expect(wrapper.vm.formatDate(yesterday.toISOString())).toBe('Yesterday')
      expect(wrapper.vm.formatDate(oneWeekAgo.toISOString())).toContain('/')
      expect(wrapper.vm.formatDate(null)).toBe('Unknown date')
    })
  })
})
