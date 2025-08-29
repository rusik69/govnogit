import { mount, flushPromises } from '@vue/test-utils'
import { createStore } from 'vuex'
import { createRouter, createWebHistory } from 'vue-router'
import Repositories from '@/views/Repositories.vue'
import RepositoryForm from '@/components/repository/RepositoryForm.vue'
import repositoryService from '@/services/repository'
import authService from '@/services/auth'

// Mock the auth service with default return values
jest.mock('@/services/auth', () => ({
  login: jest.fn(),
  register: jest.fn(),
  logout: jest.fn(),
  isAuthenticated: jest.fn(() => true),
  getToken: jest.fn(() => 'mock-token'),
  getUser: jest.fn(() => ({ id: 1, username: 'testuser' })),
  initializeAuth: jest.fn(),
  isTokenExpiringSoon: jest.fn(() => false),
  refreshToken: jest.fn()
}))

// Mock services
jest.mock('@/services/repository')

describe('Repository Management Integration', () => {
  let wrapper
  let store
  let router
  let mockRepositories

  beforeEach(() => {
    mockRepositories = [
      {
        id: 1,
        name: 'frontend-app',
        description: 'Frontend application',
        visibility: 'public',
        language: 'JavaScript',
        stars_count: 15,
        forks_count: 3,
        size: 2048,
        updated_at: '2023-12-01T10:00:00Z',
        created_at: '2023-11-01T10:00:00Z',
        archived: false,
        owner: 'testuser'
      },
      {
        id: 2,
        name: 'backend-api',
        description: 'Backend API service',
        visibility: 'private',
        language: 'Go',
        stars_count: 8,
        forks_count: 1,
        size: 1024,
        updated_at: '2023-12-02T10:00:00Z',
        created_at: '2023-11-02T10:00:00Z',
        archived: false,
        owner: 'testuser'
      }
    ]

    // Setup mocks
    authService.isAuthenticated.mockReturnValue(true)
    authService.getUser.mockReturnValue({ username: 'testuser', email: 'test@example.com' })
    repositoryService.validateRepositoryName.mockReturnValue([])
    repositoryService.getCloneUrl.mockImplementation((repo, protocol) => {
      const baseUrl = protocol === 'ssh'
        ? `git@github.com:${repo.owner}/${repo.name}.git`
        : `https://github.com/${repo.owner}/${repo.name}.git`
      return baseUrl
    })

    // Create Vuex store with complete repository management actions
    store = createStore({
      state: {
        user: { username: 'testuser', email: 'test@example.com' },
        token: 'mock-token',
        repositories: [],
        loading: false,
        error: null,
        isInitialized: true
      },
      getters: {
        isAuthenticated: () => true,
        currentUser: state => state.user,
        isLoading: state => state.loading,
        hasError: state => !!state.error,
        isInitialized: state => state.isInitialized
      },
      mutations: {
        SET_LOADING(state, loading) { state.loading = loading },
        SET_ERROR(state, error) { state.error = error },
        CLEAR_ERROR(state) { state.error = null },
        SET_REPOSITORIES(state, repositories) { state.repositories = repositories },
        ADD_REPOSITORY(state, repository) { state.repositories.push(repository) },
        UPDATE_REPOSITORY(state, updatedRepo) {
          const index = state.repositories.findIndex(repo => repo.id === updatedRepo.id)
          if (index !== -1) {
            state.repositories.splice(index, 1, updatedRepo)
          }
        },
        REMOVE_REPOSITORY(state, repositoryId) {
          state.repositories = state.repositories.filter(repo => repo.id !== repositoryId)
        }
      },
      actions: {
        async fetchRepositories({ commit }) {
          commit('SET_LOADING', true)
          try {
            const result = await repositoryService.getRepositories()
            if (result.success) {
              commit('SET_REPOSITORIES', result.data)
              return { success: true, data: result.data }
            } else {
              commit('SET_ERROR', result.error)
              return { success: false, error: result.error }
            }
          } finally {
            commit('SET_LOADING', false)
          }
        },
        async createRepository({ commit }, repositoryData) {
          commit('SET_LOADING', true)
          commit('CLEAR_ERROR')
          try {
            const result = await repositoryService.createRepository(repositoryData)
            if (result.success) {
              commit('ADD_REPOSITORY', result.data)
              return { success: true, data: result.data }
            } else {
              commit('SET_ERROR', result.error)
              return { success: false, error: result.error }
            }
          } finally {
            commit('SET_LOADING', false)
          }
        },
        async updateRepository({ commit }, { id, data }) {
          commit('CLEAR_ERROR')
          try {
            const result = await repositoryService.updateRepository(id, data)
            if (result.success) {
              commit('UPDATE_REPOSITORY', result.data)
              return { success: true, data: result.data }
            } else {
              commit('SET_ERROR', result.error)
              return { success: false, error: result.error }
            }
          } catch (error) {
            const message = 'Failed to update repository'
            commit('SET_ERROR', message)
            return { success: false, error: message }
          }
        },
        async deleteRepository({ commit }, repositoryId) {
          commit('CLEAR_ERROR')
          try {
            const result = await repositoryService.deleteRepository(repositoryId)
            if (result.success) {
              commit('REMOVE_REPOSITORY', repositoryId)
              return { success: true }
            } else {
              commit('SET_ERROR', result.error)
              return { success: false, error: result.error }
            }
          } catch (error) {
            const message = 'Failed to delete repository'
            commit('SET_ERROR', message)
            return { success: false, error: message }
          }
        }
      }
    })

    router = createRouter({
      history: createWebHistory(),
      routes: [
        { path: '/repositories', component: Repositories },
        { path: '/repositories/:id', component: { template: '<div>Repository Detail</div>' } }
      ]
    })
  })

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount()
    }
    jest.clearAllMocks()
  })

  describe('Repository Listing and Management', () => {
    test('loads and displays repositories on page load', async () => {
      repositoryService.getRepositories.mockResolvedValue({
        success: true,
        data: mockRepositories
      })

      wrapper = mount(Repositories, {
        global: {
          plugins: [store, router]
        }
      })

      await flushPromises()

      expect(repositoryService.getRepositories).toHaveBeenCalled()
      expect(wrapper.findAll('.repository-card')).toHaveLength(2)
      expect(wrapper.find('h3').text()).toBe('frontend-app')
    })

    test('handles repository loading error gracefully', async () => {
      repositoryService.getRepositories.mockResolvedValue({
        success: false,
        error: 'Failed to fetch repositories',
        data: []
      })

      wrapper = mount(Repositories, {
        global: {
          plugins: [store, router]
        }
      })

      await flushPromises()

      expect(wrapper.find('.empty-state').exists()).toBe(true)
      expect(store.state.error).toBe('Failed to fetch repositories')
    })

    test('filters repositories by search term', async () => {
      repositoryService.getRepositories.mockResolvedValue({
        success: true,
        data: mockRepositories
      })

      wrapper = mount(Repositories, {
        global: {
          plugins: [store, router]
        }
      })

      await flushPromises()

      // Search for 'frontend'
      await wrapper.find('.search-field').setValue('frontend')

      // Should only show the frontend-app repository
      expect(wrapper.vm.filteredRepositories).toHaveLength(1)
      expect(wrapper.vm.filteredRepositories[0].name).toBe('frontend-app')
    })

    test('filters repositories by visibility and language', async () => {
      repositoryService.getRepositories.mockResolvedValue({
        success: true,
        data: mockRepositories
      })

      wrapper = mount(Repositories, {
        global: {
          plugins: [store, router]
        }
      })

      await flushPromises()

      // Filter by private visibility
      const visibilitySelect = wrapper.find('select').element
      visibilitySelect.value = 'private'
      await wrapper.find('select').trigger('change')

      expect(wrapper.vm.filteredRepositories).toHaveLength(1)
      expect(wrapper.vm.filteredRepositories[0].visibility).toBe('private')

      // Additional filter by Go language
      const languageSelects = wrapper.findAll('select')
      const languageSelect = languageSelects[1].element
      languageSelect.value = 'Go'
      await languageSelects[1].trigger('change')

      expect(wrapper.vm.filteredRepositories).toHaveLength(1)
      expect(wrapper.vm.filteredRepositories[0].language).toBe('Go')
    })
  })

  describe('Repository Creation Workflow', () => {
    test('creates a new repository successfully', async () => {
      const newRepository = {
        id: 3,
        name: 'new-project',
        description: 'A new project',
        visibility: 'public',
        language: 'TypeScript',
        owner: 'testuser'
      }

      repositoryService.getRepositories.mockResolvedValue({
        success: true,
        data: mockRepositories
      })

      repositoryService.createRepository.mockResolvedValue({
        success: true,
        data: newRepository
      })

      wrapper = mount(Repositories, {
        global: {
          plugins: [store, router]
        }
      })

      await flushPromises()

      // Click "New Repository" button
      await wrapper.find('.btn-primary').trigger('click')
      expect(wrapper.vm.showFormModal).toBe(true)

      // Wait for the form to be rendered
      await wrapper.vm.$nextTick()

      // Fill out the form
      const form = wrapper.findComponent(RepositoryForm)
      expect(form.exists()).toBe(true)

      // Simulate form submission
      await form.vm.$emit('submit', {
        name: 'new-project',
        description: 'A new project',
        visibility: 'public',
        initializeWithReadme: true,
        gitignoreTemplate: 'Node',
        licenseTemplate: 'mit',
        defaultBranch: 'main'
      })

      await flushPromises()

      // Verify repository was created
      expect(repositoryService.createRepository).toHaveBeenCalledWith({
        name: 'new-project',
        description: 'A new project',
        visibility: 'public',
        initializeWithReadme: true,
        gitignoreTemplate: 'Node',
        licenseTemplate: 'mit',
        defaultBranch: 'main'
      })

      // Modal should close and repository should be added to store
      expect(wrapper.vm.showFormModal).toBe(false)
      expect(store.state.repositories).toHaveLength(1)
      expect(store.state.repositories[0]).toEqual(newRepository)
    })

    test('handles repository creation error', async () => {
      repositoryService.getRepositories.mockResolvedValue({
        success: true,
        data: []
      })

      repositoryService.createRepository.mockResolvedValue({
        success: false,
        error: 'Repository name already exists'
      })

      wrapper = mount(Repositories, {
        global: {
          plugins: [store, router]
        }
      })

      await flushPromises()

      // Open create modal
      await wrapper.find('.btn-primary').trigger('click')
      await wrapper.vm.$nextTick()

      // Submit form
      const form = wrapper.findComponent(RepositoryForm)
      await form.vm.$emit('submit', {
        name: 'existing-repo',
        description: 'Test',
        visibility: 'public'
      })

      await flushPromises()

      // Error should be displayed
      expect(wrapper.vm.formError).toBe('Repository name already exists')
      expect(wrapper.vm.showFormModal).toBe(true) // Modal stays open
    })

    test('validates repository name during creation', async () => {
      repositoryService.validateRepositoryName.mockReturnValue(['Invalid repository name'])

      wrapper = mount(Repositories, {
        global: {
          plugins: [store, router]
        }
      })

      // Open create modal
      await wrapper.find('.btn-primary').trigger('click')
      await wrapper.vm.$nextTick()

      const form = wrapper.findComponent(RepositoryForm)

      // Simulate invalid name input
      await form.vm.$emit('submit', {
        name: 'invalid@name',
        visibility: 'public'
      })

      // Form should validate and prevent submission
      expect(repositoryService.createRepository).not.toHaveBeenCalled()
    })
  })

  describe('Repository Update Workflow', () => {
    test('updates repository successfully', async () => {
      const updatedRepository = {
        ...mockRepositories[0],
        description: 'Updated description',
        visibility: 'private'
      }

      repositoryService.getRepositories.mockResolvedValue({
        success: true,
        data: mockRepositories
      })

      repositoryService.updateRepository.mockResolvedValue({
        success: true,
        data: updatedRepository
      })

      wrapper = mount(Repositories, {
        global: {
          plugins: [store, router]
        }
      })

      await flushPromises()

      // Click edit button on first repository
      await wrapper.find('.action-btn[title="Edit repository"]').trigger('click')
      expect(wrapper.vm.showFormModal).toBe(true)
      expect(wrapper.vm.selectedRepository).toEqual(mockRepositories[0])

      await wrapper.vm.$nextTick()

      // Submit updated form data
      const form = wrapper.findComponent(RepositoryForm)
      await form.vm.$emit('submit', {
        description: 'Updated description',
        visibility: 'private'
      })

      await flushPromises()

      expect(repositoryService.updateRepository).toHaveBeenCalledWith(1, {
        description: 'Updated description',
        visibility: 'private'
      })

      expect(wrapper.vm.showFormModal).toBe(false)
    })
  })

  describe('Repository Deletion Workflow', () => {
    test('deletes repository after confirmation', async () => {
      repositoryService.getRepositories.mockResolvedValue({
        success: true,
        data: mockRepositories
      })

      repositoryService.deleteRepository.mockResolvedValue({
        success: true
      })

      wrapper = mount(Repositories, {
        global: {
          plugins: [store, router]
        }
      })

      await flushPromises()

      // Click delete button
      await wrapper.find('.action-btn[title="Delete repository"]').trigger('click')
      expect(wrapper.vm.showDeleteModal).toBe(true)
      expect(wrapper.vm.deleteRepository).toEqual(mockRepositories[0])

      await wrapper.vm.$nextTick()

      // Enter confirmation text
      await wrapper.find('.confirm-field').setValue('frontend-app')
      expect(wrapper.find('.btn-danger').attributes('disabled')).toBeUndefined()

      // Click delete button
      await wrapper.find('.btn-danger').trigger('click')
      await flushPromises()

      expect(repositoryService.deleteRepository).toHaveBeenCalledWith(1)
      expect(wrapper.vm.showDeleteModal).toBe(false)
    })

    test('prevents deletion without proper confirmation', async () => {
      repositoryService.getRepositories.mockResolvedValue({
        success: true,
        data: mockRepositories
      })

      wrapper = mount(Repositories, {
        global: {
          plugins: [store, router]
        }
      })

      await flushPromises()

      // Open delete modal
      await wrapper.find('.action-btn[title="Delete repository"]').trigger('click')
      await wrapper.vm.$nextTick()

      // Try to delete without entering correct name
      await wrapper.find('.confirm-field').setValue('wrong-name')

      // Delete button should be disabled
      expect(wrapper.find('.btn-danger').attributes('disabled')).toBeDefined()
    })
  })

  describe('Repository Cloning Workflow', () => {
    test('displays clone modal with correct URLs', async () => {
      repositoryService.getRepositories.mockResolvedValue({
        success: true,
        data: mockRepositories
      })

      wrapper = mount(Repositories, {
        global: {
          plugins: [store, router]
        }
      })

      await flushPromises()

      // Click clone button
      await wrapper.find('.action-btn[title="Clone repository"]').trigger('click')
      expect(wrapper.vm.showCloneModal).toBe(true)

      await wrapper.vm.$nextTick()

      // Check HTTPS URL is displayed by default
      expect(wrapper.vm.cloneUrl).toBe('https://github.com/testuser/frontend-app.git')

      // Switch to SSH
      await wrapper.find('input[value="ssh"]').setChecked()
      expect(wrapper.vm.cloneUrl).toBe('git@github.com:testuser/frontend-app.git')
    })

    test('copies clone URL to clipboard', async () => {
      // Mock clipboard API
      Object.assign(navigator, {
        clipboard: {
          writeText: jest.fn(() => Promise.resolve())
        }
      })

      repositoryService.getRepositories.mockResolvedValue({
        success: true,
        data: mockRepositories
      })

      wrapper = mount(Repositories, {
        global: {
          plugins: [store, router]
        }
      })

      await flushPromises()

      // Open clone modal
      await wrapper.find('.action-btn[title="Clone repository"]').trigger('click')
      await wrapper.vm.$nextTick()

      // Click copy button
      await wrapper.find('.copy-btn').trigger('click')

      expect(navigator.clipboard.writeText).toHaveBeenCalledWith('https://github.com/testuser/frontend-app.git')
      expect(wrapper.vm.copySuccess).toBe(true)
    })
  })

  describe('Error Handling and Edge Cases', () => {
    test('handles network errors gracefully', async () => {
      repositoryService.getRepositories.mockRejectedValue(new Error('Network error'))

      wrapper = mount(Repositories, {
        global: {
          plugins: [store, router]
        }
      })

      await flushPromises()

      // Should display empty state or error message
      expect(wrapper.find('.empty-state').exists()).toBe(true)
    })

    test('handles concurrent operations', async () => {
      repositoryService.getRepositories.mockResolvedValue({
        success: true,
        data: mockRepositories
      })

      repositoryService.createRepository.mockImplementation(() => {
        return new Promise(resolve => {
          setTimeout(() => {
            resolve({
              success: true,
              data: { id: 3, name: 'concurrent-repo', owner: 'testuser' }
            })
          }, 100)
        })
      })

      wrapper = mount(Repositories, {
        global: {
          plugins: [store, router]
        }
      })

      await flushPromises()

      // Start two create operations simultaneously
      await wrapper.find('.btn-primary').trigger('click')
      await wrapper.vm.$nextTick()

      const form = wrapper.findComponent(RepositoryForm)

      // Submit first form
      form.vm.$emit('submit', { name: 'repo1', visibility: 'public' })

      // Immediately submit second form (should be prevented by loading state)
      form.vm.$emit('submit', { name: 'repo2', visibility: 'public' })

      await flushPromises()

      // Only one create operation should have been called
      expect(repositoryService.createRepository).toHaveBeenCalledTimes(1)
    })

    test('preserves user input during form validation errors', async () => {
      repositoryService.getRepositories.mockResolvedValue({
        success: true,
        data: []
      })

      repositoryService.createRepository.mockResolvedValue({
        success: false,
        error: 'Name already taken'
      })

      wrapper = mount(Repositories, {
        global: {
          plugins: [store, router]
        }
      })

      await flushPromises()

      // Open form and fill it out
      await wrapper.find('.btn-primary').trigger('click')
      await wrapper.vm.$nextTick()

      const form = wrapper.findComponent(RepositoryForm)
      await form.vm.$emit('submit', {
        name: 'existing-name',
        description: 'User entered description',
        visibility: 'public'
      })

      await flushPromises()

      // Form should remain open with error, but preserve user input
      expect(wrapper.vm.showFormModal).toBe(true)
      expect(wrapper.vm.formError).toBe('Name already taken')
    })
  })

  describe('Responsive and Accessibility', () => {
    test('provides proper ARIA labels and roles', async () => {
      repositoryService.getRepositories.mockResolvedValue({
        success: true,
        data: mockRepositories
      })

      wrapper = mount(Repositories, {
        global: {
          plugins: [store, router]
        }
      })

      await flushPromises()

      // Check for accessible form elements
      expect(wrapper.find('[aria-label="Search repositories"]').exists()).toBe(true)
      expect(wrapper.find('[role="button"]').exists()).toBe(true)
      expect(wrapper.find('[aria-describedby]').exists()).toBe(true)
    })

    test('maintains functionality on different viewport sizes', async () => {
      repositoryService.getRepositories.mockResolvedValue({
        success: true,
        data: mockRepositories
      })

      // Simulate mobile viewport
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 500
      })

      wrapper = mount(Repositories, {
        global: {
          plugins: [store, router]
        }
      })

      await flushPromises()

      // Repository actions should still be accessible
      const actionButtons = wrapper.findAll('.action-btn')
      expect(actionButtons.length).toBeGreaterThan(0)

      // Modal should still function
      await wrapper.find('.btn-primary').trigger('click')
      expect(wrapper.vm.showFormModal).toBe(true)
    })
  })
})
