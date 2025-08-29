import { createStore } from 'vuex'
import authService from '@/services/auth'
import theme from './modules/theme'

export default createStore({
  modules: {
    theme
  },
  state: {
    user: null,
    token: null,
    loading: false,
    error: null,
    // Network and error handling state
    networkStatus: {
      isOnline: navigator.onLine,
      lastChecked: null,
      retryCount: 0
    },
    toast: {
      show: false,
      message: '',
      type: 'info',
      timeout: null
    },
    routerError: {
      hasError: false,
      error: null,
      timestamp: null
    }
  },

  getters: {
    isAuthenticated: () => authService.isAuthenticated(),
    currentUser: state => state.user,
    isLoading: state => state.loading,
    hasError: state => !!state.error,
    isOnline: state => state.networkStatus.isOnline,
    networkStatus: state => state.networkStatus,
    toast: state => state.toast,
    routerError: state => state.routerError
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
    // Network status mutations
    SET_NETWORK_STATUS(state, isOnline) {
      state.networkStatus.isOnline = isOnline
      state.networkStatus.lastChecked = new Date().toISOString()
      if (isOnline) {
        state.networkStatus.retryCount = 0
      }
    },
    INCREMENT_NETWORK_RETRY(state) {
      state.networkStatus.retryCount++
    },
    RESET_NETWORK_RETRY(state) {
      state.networkStatus.retryCount = 0
    },
    // Toast mutations
    SHOW_TOAST(state, { message, type = 'info', duration = 3000 }) {
      // Clear existing timeout
      if (state.toast.timeout) {
        clearTimeout(state.toast.timeout)
      }
      
      state.toast.show = true
      state.toast.message = message
      state.toast.type = type
      
      // Set auto-hide timeout
      state.toast.timeout = setTimeout(() => {
        state.toast.show = false
        state.toast.timeout = null
      }, duration)
    },
    HIDE_TOAST(state) {
      if (state.toast.timeout) {
        clearTimeout(state.toast.timeout)
        state.toast.timeout = null
      }
      state.toast.show = false
    },
    // Router error mutations
    SET_ROUTER_ERROR(state, errorInfo) {
      state.routerError = {
        hasError: errorInfo.hasError,
        error: errorInfo.error,
        timestamp: errorInfo.timestamp
      }
    },
    CLEAR_ROUTER_ERROR(state) {
      state.routerError = {
        hasError: false,
        error: null,
        timestamp: null
      }
    }
  },

  actions: {
    async login({ commit }, credentials) {
      commit('SET_LOADING', true)
      commit('CLEAR_ERROR')

      try {
        const result = await authService.login(credentials)

        if (result.success) {
          commit('SET_TOKEN', result.data.token)
          commit('SET_USER', result.data.user)
          return { success: true }
        } else {
          commit('SET_ERROR', result.error)
          return { success: false, error: result.error }
        }
      } catch (error) {
        const message = 'Login failed'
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
      } finally {
        commit('SET_TOKEN', null)
        commit('SET_USER', null)
        commit('SET_LOADING', false)
      }
    },

    async initializeAuth({ commit }) {
      try {
        const token = authService.getToken()
        
        if (token && authService.isAuthenticated()) {
          // Get user from localStorage first
          const cachedUser = authService.getUser()
          if (cachedUser) {
            commit('SET_USER', cachedUser)
            commit('SET_TOKEN', token)
          }
          
          // Then try to fetch fresh user data from API
          try {
            const user = await authService.getCurrentUser()
            commit('SET_USER', user)
          } catch (error) {
            console.warn('Failed to fetch fresh user data, using cached data:', error)
            // If API call fails but we have cached user, that's okay
            if (!cachedUser) {
              throw error
            }
          }
        }
      } catch (error) {
        console.error('Failed to initialize auth:', error)
        // Clear any invalid auth data
        await authService.logout()
      }
    },

    clearError({ commit }) {
      commit('CLEAR_ERROR')
    },

    // Toast actions
    showToast({ commit }, { message, type = 'info', duration = 3000 }) {
      commit('SHOW_TOAST', { message, type, duration })
    },

    showSuccessToast({ dispatch }, message) {
      dispatch('showToast', { message, type: 'success' })
    },

    showErrorToast({ dispatch }, message) {
      dispatch('showToast', { message, type: 'error', duration: 5000 })
    },

    showWarningToast({ dispatch }, message) {
      dispatch('showToast', { message, type: 'warning', duration: 4000 })
    },

    showInfoToast({ dispatch }, message) {
      dispatch('showToast', { message, type: 'info' })
    },

    hideToast({ commit }) {
      commit('HIDE_TOAST')
    },

    clearAllToasts({ commit }) {
      commit('HIDE_TOAST')
    },

    // Network status actions
    updateNetworkStatus({ commit }, isOnline) {
      commit('SET_NETWORK_STATUS', isOnline)
    },

    incrementNetworkRetry({ commit }) {
      commit('INCREMENT_NETWORK_RETRY')
    },

    resetNetworkRetry({ commit }) {
      commit('RESET_NETWORK_RETRY')
    },

    // Router error actions
    setRouterError({ commit }, errorInfo) {
      commit('SET_ROUTER_ERROR', errorInfo)
    },

    clearRouterError({ commit }) {
      commit('CLEAR_ROUTER_ERROR')
    }
  }
})
