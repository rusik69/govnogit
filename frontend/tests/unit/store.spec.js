import store from '@/store'
import authService from '@/services/auth'

// Mock the auth service
jest.mock('@/services/auth', () => ({
  isAuthenticated: jest.fn(),
  login: jest.fn(),
  logout: jest.fn()
}))

describe('Vuex Store', () => {
  beforeEach(() => {
    // Reset store state before each test
    store.replaceState({
      user: null,
      token: null,
      loading: false,
      error: null
    })
    jest.clearAllMocks()
  })

  describe('initial state', () => {
    it('has correct initial state', () => {
      expect(store.state.user).toBeNull()
      expect(store.state.token).toBeNull()
      expect(store.state.loading).toBe(false)
      expect(store.state.error).toBeNull()
    })
  })

  describe('getters', () => {
    it('isAuthenticated calls authService.isAuthenticated', () => {
      authService.isAuthenticated.mockReturnValue(true)

      const result = store.getters.isAuthenticated
      expect(result).toBe(true)
      expect(authService.isAuthenticated).toHaveBeenCalled()
    })

    it('currentUser returns user from state', () => {
      const mockUser = { id: 1, username: 'testuser' }
      store.state.user = mockUser

      expect(store.getters.currentUser).toEqual(mockUser)
    })

    it('isLoading returns loading state', () => {
      store.state.loading = true
      expect(store.getters.isLoading).toBe(true)

      store.state.loading = false
      expect(store.getters.isLoading).toBe(false)
    })

    it('hasError returns boolean based on error state', () => {
      store.state.error = null
      expect(store.getters.hasError).toBe(false)

      store.state.error = 'Some error'
      expect(store.getters.hasError).toBe(true)
    })
  })

  describe('mutations', () => {
    it('SET_LOADING sets loading state', () => {
      store.commit('SET_LOADING', true)
      expect(store.state.loading).toBe(true)

      store.commit('SET_LOADING', false)
      expect(store.state.loading).toBe(false)
    })

    it('SET_ERROR sets error state', () => {
      const error = 'Test error'
      store.commit('SET_ERROR', error)
      expect(store.state.error).toBe(error)
    })

    it('CLEAR_ERROR clears error state', () => {
      store.state.error = 'Some error'
      store.commit('CLEAR_ERROR')
      expect(store.state.error).toBeNull()
    })

    it('SET_TOKEN sets token state', () => {
      const token = 'test-token'
      store.commit('SET_TOKEN', token)
      expect(store.state.token).toBe(token)
    })

    it('SET_USER sets user state', () => {
      const user = { id: 1, username: 'testuser' }
      store.commit('SET_USER', user)
      expect(store.state.user).toEqual(user)
    })
  })

  describe('actions', () => {
    describe('login', () => {
      it('successfully logs in user', async () => {
        const mockUser = { id: 1, username: 'testuser' }
        const mockToken = 'test-token'
        const credentials = { username: 'testuser', password: 'testpass' }

        authService.login.mockResolvedValue({
          success: true,
          data: {
            token: mockToken,
            user: mockUser
          }
        })

        const result = await store.dispatch('login', credentials)

        expect(result).toEqual({ success: true })
        expect(store.state.token).toBe(mockToken)
        expect(store.state.user).toEqual(mockUser)
        expect(store.state.loading).toBe(false)
        expect(store.state.error).toBeNull()
      })

      it('handles login failure', async () => {
        const credentials = { username: 'testuser', password: 'wrongpass' }
        const errorMessage = 'Invalid credentials'

        authService.login.mockResolvedValue({
          success: false,
          error: errorMessage
        })

        const result = await store.dispatch('login', credentials)

        expect(result).toEqual({ success: false, error: errorMessage })
        expect(store.state.error).toBe(errorMessage)
        expect(store.state.user).toBeNull()
        expect(store.state.token).toBeNull()
        expect(store.state.loading).toBe(false)
      })

      it('handles login exception', async () => {
        const credentials = { username: 'testuser', password: 'testpass' }

        authService.login.mockRejectedValue(new Error('Network error'))

        const result = await store.dispatch('login', credentials)

        expect(result).toEqual({ success: false, error: 'Login failed' })
        expect(store.state.error).toBe('Login failed')
        expect(store.state.loading).toBe(false)
      })

      it('sets loading state during login', async () => {
        const credentials = { username: 'testuser', password: 'testpass' }

        // Create a promise that we can control
        let resolveLogin
        const loginPromise = new Promise(resolve => {
          resolveLogin = resolve
        })
        authService.login.mockReturnValue(loginPromise)

        // Start login
        const loginAction = store.dispatch('login', credentials)

        // Check loading state is true
        expect(store.state.loading).toBe(true)

        // Resolve login
        resolveLogin({ success: true, data: { token: 'test', user: {} } })
        await loginAction

        // Check loading state is false
        expect(store.state.loading).toBe(false)
      })
    })

    describe('logout', () => {
      it('successfully logs out user', async () => {
        // Set initial state
        store.state.user = { id: 1, username: 'testuser' }
        store.state.token = 'test-token'

        authService.logout.mockResolvedValue()

        await store.dispatch('logout')

        expect(authService.logout).toHaveBeenCalled()
        expect(store.state.user).toBeNull()
        expect(store.state.token).toBeNull()
        expect(store.state.loading).toBe(false)
      })

      it('clears state even if logout service fails', async () => {
        // Set initial state
        store.state.user = { id: 1, username: 'testuser' }
        store.state.token = 'test-token'

        authService.logout.mockRejectedValue(new Error('Service unavailable'))

        await store.dispatch('logout')

        expect(store.state.user).toBeNull()
        expect(store.state.token).toBeNull()
        expect(store.state.loading).toBe(false)
      })
    })

    describe('clearError', () => {
      it('clears error state', () => {
        store.state.error = 'Some error'

        store.dispatch('clearError')

        expect(store.state.error).toBeNull()
      })
    })
  })

  describe('integration', () => {
    it('handles complete login/logout flow', async () => {
      const credentials = { username: 'testuser', password: 'testpass' }
      const mockUser = { id: 1, username: 'testuser' }
      const mockToken = 'test-token'

      // Mock successful login
      authService.login.mockResolvedValue({
        success: true,
        data: { token: mockToken, user: mockUser }
      })

      // Login
      const loginResult = await store.dispatch('login', credentials)
      expect(loginResult.success).toBe(true)
      expect(store.state.user).toBe(mockUser)
      expect(store.state.token).toBe(mockToken)

      // Mock logout
      authService.logout.mockResolvedValue()

      // Logout
      await store.dispatch('logout')
      expect(store.state.user).toBeNull()
      expect(store.state.token).toBeNull()
    })
  })
})
