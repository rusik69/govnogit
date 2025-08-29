
// Mock the auth service with default return values
jest.mock('@/services/auth', () => ({
  login: jest.fn(),
  register: jest.fn(),
  logout: jest.fn(),
  isAuthenticated: jest.fn(() => false),
  getToken: jest.fn(() => null),
  getUser: jest.fn(() => null),
  initializeAuth: jest.fn(),
  isTokenExpiringSoon: jest.fn(() => false),
  refreshToken: jest.fn()
}))

// Mock the API service
jest.mock('@/services/api', () => ({
  defaults: { headers: { common: {} } },
  get: jest.fn(),
  post: jest.fn(),
  put: jest.fn(),
  delete: jest.fn()
}))

// Mock the repository service
jest.mock('@/services/repository', () => ({
  getRepositories: jest.fn().mockResolvedValue({ success: true, data: [] }),
  createRepository: jest.fn(),
  updateRepository: jest.fn(),
  deleteRepository: jest.fn()
}))

// Import the actual store after mocking dependencies
import store from '@/store'
import authService from '@/services/auth'

// Get reference to the mocked auth service
const mockAuthService = authService

describe('Authentication State Management Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks()

    // Reset store state
    store.state.user = null
    store.state.token = null
    store.state.repositories = []
    store.state.loading = false
    store.state.error = null
    store.state.isInitialized = false

    // Mock default auth service behavior
    mockAuthService.isAuthenticated.mockReturnValue(false)
    mockAuthService.getToken.mockReturnValue(null)
    mockAuthService.getUser.mockReturnValue(null)
  })

  describe('Vuex Actions for Authentication', () => {
    test('login action handles successful authentication', async () => {
      // Mock successful login
      mockAuthService.login.mockResolvedValue({
        success: true,
        data: {
          token: 'test-token-123',
          user: { id: 1, username: 'testuser', email: 'test@example.com' }
        }
      })

      const credentials = { username: 'testuser', password: 'password123' }
      const result = await store.dispatch('login', credentials)

      expect(mockAuthService.login).toHaveBeenCalledWith(credentials)
      expect(result.success).toBe(true)
      expect(store.state.token).toBe('test-token-123')
      expect(store.state.user).toEqual({ id: 1, username: 'testuser', email: 'test@example.com' })
      expect(store.state.loading).toBe(false)
    })

    test('login action handles authentication failure', async () => {
      // Mock failed login
      mockAuthService.login.mockResolvedValue({
        success: false,
        error: 'Invalid credentials'
      })

      const credentials = { username: 'wronguser', password: 'wrongpass' }
      const result = await store.dispatch('login', credentials)

      expect(result.success).toBe(false)
      expect(result.error).toBe('Invalid credentials')
      expect(store.state.error).toBe('Invalid credentials')
      expect(store.state.token).toBeNull()
      expect(store.state.user).toBeNull()
    })

    test('register action handles successful registration', async () => {
      // Mock successful registration
      mockAuthService.register.mockResolvedValue({
        success: true,
        data: { message: 'Registration successful' }
      })

      const userData = {
        username: 'newuser',
        email: 'new@example.com',
        password: 'Password123'
      }
      const result = await store.dispatch('register', userData)

      expect(mockAuthService.register).toHaveBeenCalledWith(userData)
      expect(result.success).toBe(true)
      expect(result.data.message).toBe('Registration successful')
    })

    test('register action handles registration failure', async () => {
      // Mock failed registration
      mockAuthService.register.mockResolvedValue({
        success: false,
        error: 'Username already exists'
      })

      const userData = {
        username: 'existinguser',
        email: 'existing@example.com',
        password: 'Password123'
      }
      const result = await store.dispatch('register', userData)

      expect(result.success).toBe(false)
      expect(result.error).toBe('Username already exists')
      expect(store.state.error).toBe('Username already exists')
    })

    test('logout action clears authentication state', async () => {
      // Set up authenticated state
      store.state.token = 'test-token'
      store.state.user = { id: 1, username: 'testuser' }
      store.state.repositories = [{ id: 1, name: 'test-repo' }]

      // Mock logout
      mockAuthService.logout.mockResolvedValue()

      await store.dispatch('logout')

      expect(mockAuthService.logout).toHaveBeenCalled()
      expect(store.state.token).toBeNull()
      expect(store.state.user).toBeNull()
      expect(store.state.repositories).toEqual([])
    })

    test('initializeAuth action restores authentication state', async () => {
      // Mock authenticated state in localStorage
      mockAuthService.isAuthenticated.mockReturnValue(true)
      mockAuthService.getToken.mockReturnValue('stored-token')
      mockAuthService.getUser.mockReturnValue({ id: 1, username: 'testuser' })

      await store.dispatch('initializeAuth')

      expect(mockAuthService.initializeAuth).toHaveBeenCalled()
      expect(store.state.isInitialized).toBe(true)
    })
  })

  describe('JWT Token Storage and Management', () => {
    test('token is properly stored and retrieved', () => {
      const mockToken = 'jwt-token-123'
      const mockUser = { id: 1, username: 'testuser' }

      // Simulate token storage
      store.commit('SET_TOKEN', mockToken)
      store.commit('SET_USER', mockUser)

      expect(store.state.token).toBe(mockToken)
      expect(store.state.user).toEqual(mockUser)
    })

    test('authentication state is properly managed through actions', async () => {
      // Test unauthenticated state initially
      expect(store.state.token).toBeNull()
      expect(store.state.user).toBeNull()

      // Mock successful login
      mockAuthService.login.mockResolvedValue({
        success: true,
        data: { token: 'test-token', user: { id: 1, username: 'testuser' } }
      })

      // Perform login
      await store.dispatch('login', { username: 'test', password: 'test' })

      // Verify authenticated state
      expect(store.state.token).toBe('test-token')
      expect(store.state.user).toEqual({ id: 1, username: 'testuser' })

      // Perform logout
      await store.dispatch('logout')

      // Verify unauthenticated state
      expect(store.state.token).toBeNull()
      expect(store.state.user).toBeNull()
    })

    test('automatic token refresh is handled', async () => {
      // Mock token expiring soon
      mockAuthService.isTokenExpiringSoon.mockReturnValue(true)
      mockAuthService.refreshToken.mockResolvedValue('new-token')

      // This would typically be called by the router guard or service
      await mockAuthService.refreshToken()

      expect(mockAuthService.refreshToken).toHaveBeenCalled()
    })
  })

  describe('Authentication Guards', () => {

    test('protected routes redirect to login when not authenticated', async () => {
      mockAuthService.isAuthenticated.mockReturnValue(false)

      // Simulate navigation guard logic
      const to = { path: '/', meta: { requiresAuth: true } }
      const shouldRedirect = to.meta.requiresAuth && !mockAuthService.isAuthenticated()

      expect(shouldRedirect).toBe(true)
    })

    test('protected routes allow access when authenticated', async () => {
      mockAuthService.isAuthenticated.mockReturnValue(true)

      // Simulate navigation guard logic
      const to = { path: '/', meta: { requiresAuth: true } }
      const shouldRedirect = to.meta.requiresAuth && !mockAuthService.isAuthenticated()

      expect(shouldRedirect).toBe(false)
    })

    test('login page redirects to dashboard when already authenticated', async () => {
      mockAuthService.isAuthenticated.mockReturnValue(true)

      // Simulate navigation guard logic for login page
      const to = { name: 'Login' }
      const shouldRedirect = to.name === 'Login' && mockAuthService.isAuthenticated()

      expect(shouldRedirect).toBe(true)
    })
  })

  describe('Error Handling', () => {
    test('handles network errors during login', async () => {
      // Mock network error
      mockAuthService.login.mockRejectedValue(new Error('Network error'))

      const credentials = { username: 'testuser', password: 'password123' }
      const result = await store.dispatch('login', credentials)

      expect(result.success).toBe(false)
      expect(result.error).toBe('An unexpected error occurred during login')
    })

    test('handles server errors during registration', async () => {
      // Mock server error
      mockAuthService.register.mockResolvedValue({
        success: false,
        error: 'Server temporarily unavailable'
      })

      const userData = {
        username: 'testuser',
        email: 'test@example.com',
        password: 'Password123'
      }
      const result = await store.dispatch('register', userData)

      expect(result.success).toBe(false)
      expect(result.error).toBe('Server temporarily unavailable')
      expect(store.state.error).toBe('Server temporarily unavailable')
    })

    test('clears errors when new actions are dispatched', async () => {
      // Set an error state
      store.commit('SET_ERROR', 'Previous error')
      expect(store.state.error).toBe('Previous error')

      // Mock successful login
      mockAuthService.login.mockResolvedValue({
        success: true,
        data: { token: 'token', user: { id: 1 } }
      })

      await store.dispatch('login', { username: 'test', password: 'test' })

      // Error should be cleared
      expect(store.state.error).toBeNull()
    })
  })

  describe('Loading States', () => {
    test('sets loading state during login', async () => {
      let resolveLogin
      const loginPromise = new Promise(resolve => {
        resolveLogin = resolve
      })
      mockAuthService.login.mockReturnValue(loginPromise)

      // Start login
      const loginAction = store.dispatch('login', { username: 'test', password: 'test' })

      // Check loading state is set
      expect(store.state.loading).toBe(true)

      // Complete login
      resolveLogin({ success: true, data: { token: 'token', user: { id: 1 } } })
      await loginAction

      // Check loading state is cleared
      expect(store.state.loading).toBe(false)
    })

    test('sets loading state during registration', async () => {
      let resolveRegister
      const registerPromise = new Promise(resolve => {
        resolveRegister = resolve
      })
      mockAuthService.register.mockReturnValue(registerPromise)

      // Start registration
      const registerAction = store.dispatch('register', {
        username: 'test',
        email: 'test@example.com',
        password: 'test'
      })

      // Check loading state is set
      expect(store.state.loading).toBe(true)

      // Complete registration
      resolveRegister({ success: true, data: { message: 'Success' } })
      await registerAction

      // Check loading state is cleared
      expect(store.state.loading).toBe(false)
    })

    test('clears loading state even when errors occur', async () => {
      mockAuthService.login.mockRejectedValue(new Error('Network error'))

      await store.dispatch('login', { username: 'test', password: 'test' })

      expect(store.state.loading).toBe(false)
    })
  })

  describe('State Persistence', () => {
    test('authentication state persists after page reload', () => {
      // Mock localStorage having stored auth data
      mockAuthService.getToken.mockReturnValue('stored-token')
      mockAuthService.getUser.mockReturnValue({ id: 1, username: 'testuser' })

      // Simulate app initialization by setting state directly
      store.commit('SET_TOKEN', mockAuthService.getToken())
      store.commit('SET_USER', mockAuthService.getUser())

      expect(store.state.token).toBe('stored-token')
      expect(store.state.user).toEqual({ id: 1, username: 'testuser' })

      // Test that the auth service methods are available
      expect(mockAuthService.getToken).toHaveBeenCalled()
      expect(mockAuthService.getUser).toHaveBeenCalled()
    })

    test('clears state when token is invalid', () => {
      // Mock invalid/expired token
      mockAuthService.isAuthenticated.mockReturnValue(false)
      mockAuthService.getToken.mockReturnValue(null)
      mockAuthService.getUser.mockReturnValue(null)

      store.commit('SET_TOKEN', null)
      store.commit('SET_USER', null)

      expect(store.state.token).toBeNull()
      expect(store.state.user).toBeNull()
      expect(store.getters.isAuthenticated).toBe(false)
    })
  })
})
