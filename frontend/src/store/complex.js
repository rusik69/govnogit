import { createStore } from 'vuex'
import authService from '@/services/auth'
import repositoryService from '@/services/repository'
import api from '@/services/api'

export default createStore({
  state: {
    user: authService.getUser(),
    token: authService.getToken(),
    repositories: [],
    organizations: [],
    currentOrganization: null,
    loading: false,
    error: null,
    userStats: null,
    userActivity: [],
    isInitialized: false,
    toasts: [],
    darkTheme: localStorage.getItem('darkTheme') === 'true' || false
  },
  getters: {
    isAuthenticated: () => authService.isAuthenticated(),
    currentUser: state => state.user,
    isLoading: state => state.loading,
    hasError: state => !!state.error,
    isInitialized: state => state.isInitialized,
    toasts: state => state.toasts,
    // Enhanced authentication getters
    userRole: state => state.user?.role,
    isAdmin: () => authService.isAdmin(),
    isRoot: () => authService.isRoot(),
    canManageUsers: () => authService.canManageUsers(),
    canManageSystem: () => authService.canManageSystem(),
    userOrganizations: state => state.organizations,
    currentOrganization: state => state.currentOrganization,
    // Permission helpers
    hasRole: () => (role) => authService.hasRole(role),
    hasAnyRole: () => (roles) => authService.hasAnyRole(roles),
    hasOrganizationAccess: () => (orgId) => authService.hasOrganizationAccess(orgId),
    canManageOrganization: () => (orgId) => authService.canManageOrganization(orgId),
    isDarkTheme: state => state.darkTheme
  },
  mutations: {
    SET_LOADING(state, loading) {
      state.loading = loading
    },
    SET_ERROR(state, error) {
      state.error = error
    },
    CLEAR_ERROR(state) {
      state.error = null
    },
    SET_TOKEN(state, token) {
      state.token = token
    },
    SET_USER(state, user) {
      state.user = user
    },
    SET_INITIALIZED(state, initialized = true) {
      state.isInitialized = initialized
    },
    SET_REPOSITORIES(state, repositories) {
      state.repositories = repositories || []
    },
    ADD_REPOSITORY(state, repository) {
      if (!state.repositories) state.repositories = []
      state.repositories.push(repository)
    },
    UPDATE_REPOSITORY(state, updatedRepo) {
      if (!state.repositories) state.repositories = []
      const index = state.repositories.findIndex(repo => repo.id === updatedRepo.id)
      if (index !== -1) {
        state.repositories.splice(index, 1, updatedRepo)
      }
    },
    REMOVE_REPOSITORY(state, repositoryId) {
      if (!state.repositories) state.repositories = []
      state.repositories = state.repositories.filter(repo => repo.id !== repositoryId)
    },
    SET_USER_STATS(state, stats) {
      state.userStats = stats
    },
    SET_USER_ACTIVITY(state, activity) {
      state.userActivity = activity
    },
    SET_ORGANIZATIONS(state, organizations) {
      state.organizations = organizations
    },
    ADD_ORGANIZATION(state, organization) {
      state.organizations.push(organization)
    },
    UPDATE_ORGANIZATION(state, updatedOrg) {
      const index = state.organizations.findIndex(org => org.id === updatedOrg.id)
      if (index !== -1) {
        state.organizations.splice(index, 1, updatedOrg)
      }
    },
    REMOVE_ORGANIZATION(state, organizationId) {
      state.organizations = state.organizations.filter(org => org.id !== organizationId)
    },
    SET_CURRENT_ORGANIZATION(state, organization) {
      state.currentOrganization = organization
    },
    ADD_TOAST(state, toast) {
      state.toasts.push({
        id: Date.now() + Math.random(),
        type: 'info',
        dismissible: true,
        duration: 5000,
        ...toast
      })
    },
    REMOVE_TOAST(state, id) {
      const index = state.toasts.findIndex(toast => toast.id === id)
      if (index > -1) {
        state.toasts.splice(index, 1)
      }
    },
    CLEAR_TOASTS(state) {
      state.toasts = []
    },
    SET_DARK_THEME(state, isDark) {
      state.darkTheme = isDark
      localStorage.setItem('darkTheme', isDark.toString())
      if (isDark) {
        document.body.classList.add('dark-theme')
      } else {
        document.body.classList.remove('dark-theme')
      }
    }
  },
  actions: {
    async initializeAuth({ commit, dispatch }) {
      authService.initializeAuth()

      if (authService.isAuthenticated()) {
        try {
          await dispatch('fetchCurrentUser')
          await dispatch('fetchRepositories')
          await dispatch('fetchUserOrganizations')
        } catch (error) {
          console.error('Failed to initialize authenticated session:', error)
        }
      }

      commit('SET_INITIALIZED', true)
    },

    async login({ commit, dispatch }, credentials) {
      commit('SET_LOADING', true)
      commit('CLEAR_ERROR')

      try {
        const result = await authService.login(credentials)

        if (result.success) {
          commit('SET_TOKEN', result.data.token)
          commit('SET_USER', result.data.user)

          await dispatch('fetchRepositories')
          await dispatch('fetchUserOrganizations')

          return { success: true }
        } else {
          commit('SET_ERROR', result.error)
          return { success: false, error: result.error }
        }
      } catch (error) {
        const message = 'An unexpected error occurred during login'
        commit('SET_ERROR', message)
        return { success: false, error: message }
      } finally {
        commit('SET_LOADING', false)
      }
    },

    async register({ commit }, userData) {
      commit('SET_LOADING', true)
      commit('CLEAR_ERROR')

      try {
        const result = await authService.register(userData)

        if (result.success) {
          return { success: true, data: result.data }
        } else {
          commit('SET_ERROR', result.error)
          return { success: false, error: result.error }
        }
      } catch (error) {
        const message = 'An unexpected error occurred during registration'
        commit('SET_ERROR', message)
        return { success: false, error: message }
      } finally {
        commit('SET_LOADING', false)
      }
    },

    async logout({ commit }) {
      commit('SET_LOADING', true)

      try {
        await authService.logout()
      } catch (error) {
        console.error('Logout request failed:', error)
      } finally {
        commit('SET_TOKEN', null)
        commit('SET_USER', null)
        commit('SET_REPOSITORIES', [])
        commit('SET_USER_STATS', null)
        commit('SET_USER_ACTIVITY', [])
        commit('SET_ORGANIZATIONS', [])
        commit('SET_CURRENT_ORGANIZATION', null)
        commit('SET_LOADING', false)
      }
    },

    async fetchCurrentUser({ commit }) {
      if (!authService.isAuthenticated()) return

      try {
        const user = await authService.getCurrentUser()
        commit('SET_USER', user)
        return user
      } catch (error) {
        console.error('Failed to fetch current user:', error)
        commit('SET_TOKEN', null)
        commit('SET_USER', null)
        throw error
      }
    },

    async changePassword({ commit }, passwordData) {
      commit('SET_LOADING', true)
      commit('CLEAR_ERROR')

      try {
        const result = await authService.changePassword(passwordData)

        if (result.success) {
          return { success: true }
        } else {
          commit('SET_ERROR', result.error)
          return { success: false, error: result.error }
        }
      } catch (error) {
        const message = 'Failed to change password'
        commit('SET_ERROR', message)
        return { success: false, error: message }
      } finally {
        commit('SET_LOADING', false)
      }
    },

    async forgotPassword({ commit }, email) {
      commit('SET_LOADING', true)
      commit('CLEAR_ERROR')

      try {
        const result = await authService.forgotPassword(email)

        if (result.success) {
          return { success: true }
        } else {
          commit('SET_ERROR', result.error)
          return { success: false, error: result.error }
        }
      } catch (error) {
        const message = 'Failed to send password reset email'
        commit('SET_ERROR', message)
        return { success: false, error: message }
      } finally {
        commit('SET_LOADING', false)
      }
    },

    async fetchRepositories({ commit }, params = {}) {
      commit('SET_LOADING', true)
      commit('CLEAR_ERROR')

      try {
        const result = await repositoryService.getRepositories(params)

        if (result.success) {
          commit('SET_REPOSITORIES', result.data)
          return { success: true, data: result.data }
        } else {
          commit('SET_ERROR', result.error)
          return { success: false, error: result.error }
        }
      } catch (error) {
        const message = 'Failed to fetch repositories'
        commit('SET_ERROR', message)
        return { success: false, error: message }
      } finally {
        commit('SET_LOADING', false)
      }
    },

    async fetchRepository({ commit }, repositoryId) {
      commit('CLEAR_ERROR')

      try {
        const result = await repositoryService.getRepository(repositoryId)

        if (result.success) {
          return { success: true, data: result.data }
        } else {
          commit('SET_ERROR', result.error)
          return { success: false, error: result.error }
        }
      } catch (error) {
        const message = 'Failed to fetch repository'
        commit('SET_ERROR', message)
        return { success: false, error: message }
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
      } catch (error) {
        const message = 'Failed to create repository'
        commit('SET_ERROR', message)
        return { success: false, error: message }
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
    },

    async searchRepositories({ commit }, { query, filters = {} }) {
      commit('SET_LOADING', true)
      commit('CLEAR_ERROR')

      try {
        const result = await repositoryService.searchRepositories(query, filters)

        if (result.success) {
          return { success: true, data: result.data }
        } else {
          commit('SET_ERROR', result.error)
          return { success: false, error: result.error, data: [] }
        }
      } catch (error) {
        const message = 'Failed to search repositories'
        commit('SET_ERROR', message)
        return { success: false, error: message, data: [] }
      } finally {
        commit('SET_LOADING', false)
      }
    },

    async fetchRepositoryFiles(_, { id, path = '', ref = 'HEAD' }) {
      try {
        const result = await repositoryService.getRepositoryFiles(id, path, ref)
        return result
      } catch (error) {
        console.error('Failed to fetch repository files:', error)
        return { success: false, error: 'Failed to fetch files', data: [] }
      }
    },

    async fetchRepositoryFileContent(_, { id, filePath, ref = 'HEAD' }) {
      try {
        const result = await repositoryService.getRepositoryFileContent(id, filePath, ref)
        return result
      } catch (error) {
        console.error('Failed to fetch repository file content:', error)
        return { success: false, error: 'Failed to fetch file content' }
      }
    },

    async fetchRepositoryCommits(_, { id, limit = 20, offset = 0, path = null }) {
      try {
        const result = await repositoryService.getRepositoryCommits(id, limit, offset, path)
        return result
      } catch (error) {
        console.error('Failed to fetch repository commits:', error)
        return { success: false, error: 'Failed to fetch commits', data: { commits: [], total: 0, has_more: false } }
      }
    },

    async fetchRepositoryCommit(_, { id, commitHash }) {
      try {
        const result = await repositoryService.getRepositoryCommit(id, commitHash)
        return result
      } catch (error) {
        console.error('Failed to fetch repository commit:', error)
        return { success: false, error: 'Failed to fetch commit' }
      }
    },

    async fetchRepositoryCommitDiff(_, { id, commitHash }) {
      try {
        const result = await repositoryService.getRepositoryCommitDiff(id, commitHash)
        return result
      } catch (error) {
        console.error('Failed to fetch repository commit diff:', error)
        return { success: false, error: 'Failed to fetch commit diff' }
      }
    },

    async fetchRepositoryBranches(_, repositoryId) {
      try {
        const result = await repositoryService.getRepositoryBranches(repositoryId)
        return result
      } catch (error) {
        console.error('Failed to fetch repository branches:', error)
        return { success: false, error: 'Failed to fetch branches', data: [] }
      }
    },

    async cloneRepository({ commit }, { id, targetPath = null }) {
      commit('CLEAR_ERROR')

      try {
        const result = await repositoryService.cloneRepository(id, targetPath)

        if (result.success) {
          return { success: true, data: result.data }
        } else {
          commit('SET_ERROR', result.error)
          return { success: false, error: result.error }
        }
      } catch (error) {
        const message = 'Failed to clone repository'
        commit('SET_ERROR', message)
        return { success: false, error: message }
      }
    },

    async updateUserProfile({ commit }, profileData) {
      commit('SET_LOADING', true)

      try {
        const response = await api.put('/auth/profile', profileData)
        commit('SET_USER', response.data)
        return response.data
      } catch (error) {
        const message = error.response?.data?.message || 'Failed to update profile'
        commit('SET_ERROR', message)
        throw error
      } finally {
        commit('SET_LOADING', false)
      }
    },

    async changeUserPassword({ commit }, passwordData) {
      try {
        await api.put('/auth/password', passwordData)
      } catch (error) {
        const message = error.response?.data?.message || 'Failed to change password'
        commit('SET_ERROR', message)
        throw error
      }
    },

    async fetchUserStats({ commit }) {
      try {
        const response = await api.get('/auth/stats')
        commit('SET_USER_STATS', response.data)
        return response.data
      } catch (error) {
        console.error('Failed to fetch user stats:', error)
      }
    },

    async fetchUserActivity({ commit }) {
      try {
        const response = await api.get('/auth/activity')
        commit('SET_USER_ACTIVITY', response.data)
        return response.data
      } catch (error) {
        console.error('Failed to fetch user activity:', error)
      }
    },

    showToast({ commit }, toast) {
      const toastData = typeof toast === 'string' ? { message: toast } : toast
      commit('ADD_TOAST', toastData)

      // Auto-dismiss toast if duration is set
      if (toastData.duration && toastData.duration > 0) {
        setTimeout(() => {
          commit('REMOVE_TOAST', toastData.id)
        }, toastData.duration)
      }
    },

    showSuccessToast({ dispatch }, message) {
      dispatch('showToast', {
        type: 'success',
        message,
        duration: 4000
      })
    },

    showErrorToast({ dispatch }, message) {
      dispatch('showToast', {
        type: 'error',
        message,
        duration: 6000
      })
    },

    showWarningToast({ dispatch }, message) {
      dispatch('showToast', {
        type: 'warning',
        message,
        duration: 5000
      })
    },

    showInfoToast({ dispatch }, message) {
      dispatch('showToast', {
        type: 'info',
        message,
        duration: 4000
      })
    },

    dismissToast({ commit }, id) {
      commit('REMOVE_TOAST', id)
    },

    clearAllToasts({ commit }) {
      commit('CLEAR_TOASTS')
    },

    async fetchUserOrganizations({ commit }) {
      try {
        const organizationService = (await import('@/services/organization')).default
        const result = await organizationService.getUserOrganizations()

        if (result.success) {
          commit('SET_ORGANIZATIONS', result.data)
          return { success: true, data: result.data }
        } else {
          return { success: false, error: result.error }
        }
      } catch (error) {
        console.error('Failed to fetch user organizations:', error)
        return { success: false, error: 'Failed to fetch organizations' }
      }
    },

    async createOrganization({ commit }, organizationData) {
      try {
        const organizationService = (await import('@/services/organization')).default
        const result = await organizationService.createOrganization(organizationData)

        if (result.success) {
          commit('ADD_ORGANIZATION', result.data)
          return { success: true, data: result.data }
        } else {
          return { success: false, error: result.error }
        }
      } catch (error) {
        console.error('Failed to create organization:', error)
        return { success: false, error: 'Failed to create organization' }
      }
    },

    async updateOrganization({ commit }, { id, data }) {
      try {
        const organizationService = (await import('@/services/organization')).default
        const result = await organizationService.updateOrganization(id, data)

        if (result.success) {
          commit('UPDATE_ORGANIZATION', result.data)
          return { success: true, data: result.data }
        } else {
          return { success: false, error: result.error }
        }
      } catch (error) {
        console.error('Failed to update organization:', error)
        return { success: false, error: 'Failed to update organization' }
      }
    },

    async deleteOrganization({ commit }, organizationId) {
      try {
        const organizationService = (await import('@/services/organization')).default
        const result = await organizationService.deleteOrganization(organizationId)

        if (result.success) {
          commit('REMOVE_ORGANIZATION', organizationId)
          return { success: true }
        } else {
          return { success: false, error: result.error }
        }
      } catch (error) {
        console.error('Failed to delete organization:', error)
        return { success: false, error: 'Failed to delete organization' }
      }
    },

    toggleDarkTheme({ commit, state }) {
      commit('SET_DARK_THEME', !state.darkTheme)
    },

    setDarkTheme({ commit }, isDark) {
      commit('SET_DARK_THEME', isDark)
    }
  }
})
