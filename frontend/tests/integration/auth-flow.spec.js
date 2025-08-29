import { mount, flushPromises } from '@vue/test-utils'
import { createStore } from 'vuex'
import { createRouter, createWebHistory } from 'vue-router'
import Login from '@/views/Login.vue'
import Dashboard from '@/views/Dashboard.vue'
import authService from '@/services/auth'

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

jest.mock('@/services/api')

const createMockStore = () => {
  return createStore({
    state: {
      user: null,
      token: null,
      repositories: [],
      loading: false,
      error: null,
      isInitialized: true
    },
    getters: {
      isAuthenticated: () => authService.isAuthenticated(),
      currentUser: state => state.user,
      isLoading: state => state.loading,
      isInitialized: state => state.isInitialized
    },
    mutations: {
      SET_TOKEN(state, token) { state.token = token },
      SET_USER(state, user) { state.user = user },
      SET_LOADING(state, loading) { state.loading = loading },
      SET_ERROR(state, error) { state.error = error },
      CLEAR_ERROR(state) { state.error = null },
      SET_REPOSITORIES(state, repositories) { state.repositories = repositories }
    },
    actions: {
      async initializeAuth({ commit }) {
        commit('SET_TOKEN', authService.getToken())
        commit('SET_USER', authService.getUser())
      },
      async login({ commit }, credentials) {
        commit('SET_LOADING', true)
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
        } finally {
          commit('SET_LOADING', false)
        }
      },
      async register({ commit }, userData) {
        commit('SET_LOADING', true)
        try {
          const result = await authService.register(userData)
          if (result.success) {
            return { success: true, data: result.data }
          } else {
            commit('SET_ERROR', result.error)
            return { success: false, error: result.error }
          }
        } finally {
          commit('SET_LOADING', false)
        }
      },
      async logout({ commit }) {
        await authService.logout()
        commit('SET_TOKEN', null)
        commit('SET_USER', null)
        commit('SET_REPOSITORIES', [])
      },
      async fetchRepositories({ commit }) {
        commit('SET_REPOSITORIES', [])
      }
    }
  })
}

const createMockRouter = () => {
  return createRouter({
    history: createWebHistory(),
    routes: [
      { path: '/', name: 'Dashboard', component: Dashboard, meta: { requiresAuth: true } },
      { path: '/login', name: 'Login', component: Login, meta: { requiresAuth: false } }
    ]
  })
}

describe('Authentication Flow Integration', () => {
  let store
  let router
  let wrapper

  beforeEach(() => {
    jest.clearAllMocks()
    store = createMockStore()
    router = createMockRouter()

    // Mock authService default behavior
    authService.isAuthenticated.mockReturnValue(false)
    authService.getToken.mockReturnValue(null)
    authService.getUser.mockReturnValue(null)
    authService.initializeAuth.mockImplementation(() => {})
  })

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount()
    }
  })

  describe('Login Flow', () => {
    test('successful login flow', async () => {
      // Mock successful login
      authService.login.mockResolvedValue({
        success: true,
        data: {
          token: 'test-token',
          user: { id: 1, username: 'testuser' }
        }
      })

      // Start at login page
      await router.push('/login')
      wrapper = mount(Login, {
        global: {
          plugins: [store, router]
        }
      })

      await flushPromises()

      // Fill in login form
      await wrapper.find('#username').setValue('testuser')
      await wrapper.find('#password').setValue('password123')

      // Submit form
      await wrapper.find('form').trigger('submit.prevent')
      await flushPromises()

      // Verify login was called with correct credentials
      expect(authService.login).toHaveBeenCalledWith({
        username: 'testuser',
        password: 'password123'
      })

      // Verify store state was updated
      expect(store.state.token).toBe('test-token')
      expect(store.state.user).toEqual({ id: 1, username: 'testuser' })
    })

    test('failed login shows error message', async () => {
      // Mock failed login
      authService.login.mockResolvedValue({
        success: false,
        error: 'Invalid credentials'
      })

      await router.push('/login')
      wrapper = mount(Login, {
        global: {
          plugins: [store, router]
        }
      })

      await flushPromises()

      // Fill in login form
      await wrapper.find('#username').setValue('wronguser')
      await wrapper.find('#password').setValue('wrongpassword')

      // Submit form
      await wrapper.find('form').trigger('submit.prevent')
      await flushPromises()

      // Check that error is displayed
      expect(wrapper.find('.alert-error').text()).toBe('Invalid credentials')
      expect(store.state.error).toBe('Invalid credentials')
    })

    test('login form validation prevents submission', async () => {
      await router.push('/login')
      wrapper = mount(Login, {
        global: {
          plugins: [store, router]
        }
      })

      await flushPromises()

      // Try to submit empty form
      await wrapper.find('form').trigger('submit.prevent')
      await flushPromises()

      // Verify login was not called
      expect(authService.login).not.toHaveBeenCalled()

      // Verify validation errors are shown
      expect(wrapper.vm.hasError('username')).toBe(true)
      expect(wrapper.vm.hasError('password')).toBe(true)
    })
  })

  describe('Registration Flow', () => {
    test('successful registration flow', async () => {
      // Mock successful registration
      authService.register.mockResolvedValue({
        success: true,
        data: { message: 'Registration successful' }
      })

      await router.push('/login')
      wrapper = mount(Login, {
        global: {
          plugins: [store, router]
        }
      })

      await flushPromises()

      // Open registration modal
      await wrapper.find('.login-footer a').trigger('click')
      await flushPromises()

      // Wait for RegisterForm to be rendered
      const registerForm = wrapper.findComponent({ name: 'RegisterForm' })
      expect(registerForm.exists()).toBe(true)

      // Fill in registration form
      await registerForm.find('#register-username').setValue('newuser')
      await registerForm.find('#register-email').setValue('test@example.com')
      await registerForm.find('#register-password').setValue('Password123')
      await registerForm.find('#register-confirm-password').setValue('Password123')
      await registerForm.find('input[type="checkbox"]').setChecked(true)

      // Submit registration form
      await registerForm.find('form').trigger('submit.prevent')
      await flushPromises()

      // Verify registration was called
      expect(authService.register).toHaveBeenCalledWith({
        username: 'newuser',
        email: 'test@example.com',
        password: 'Password123'
      })
    })

    test('failed registration shows error message', async () => {
      // Mock failed registration
      authService.register.mockResolvedValue({
        success: false,
        error: 'Username already exists'
      })

      await router.push('/login')
      wrapper = mount(Login, {
        global: {
          plugins: [store, router]
        }
      })

      await flushPromises()

      // Open registration modal and try to register
      await wrapper.find('.login-footer a').trigger('click')
      await flushPromises()

      const registerForm = wrapper.findComponent({ name: 'RegisterForm' })

      // Fill form with existing username
      await registerForm.find('#register-username').setValue('existinguser')
      await registerForm.find('#register-email').setValue('test@example.com')
      await registerForm.find('#register-password').setValue('Password123')
      await registerForm.find('#register-confirm-password').setValue('Password123')
      await registerForm.find('input[type="checkbox"]').setChecked(true)

      await registerForm.find('form').trigger('submit.prevent')
      await flushPromises()

      // Check error is shown in registration form
      expect(registerForm.props('error')).toBe('Username already exists')
    })
  })

  describe('Authentication State Management', () => {
    test('authentication state persists after successful login', async () => {
      // Mock authenticated state
      authService.isAuthenticated.mockReturnValue(true)
      authService.getToken.mockReturnValue('stored-token')
      authService.getUser.mockReturnValue({ id: 1, username: 'testuser' })

      // Initialize store with auth state
      await store.dispatch('initializeAuth')

      expect(store.state.token).toBe('stored-token')
      expect(store.state.user).toEqual({ id: 1, username: 'testuser' })
    })

    test('logout clears authentication state', async () => {
      // Set up authenticated state
      store.state.token = 'test-token'
      store.state.user = { id: 1, username: 'testuser' }
      store.state.repositories = [{ id: 1, name: 'test-repo' }]

      // Mock logout
      authService.logout.mockResolvedValue()

      await store.dispatch('logout')

      expect(store.state.token).toBeNull()
      expect(store.state.user).toBeNull()
      expect(store.state.repositories).toEqual([])
      expect(authService.logout).toHaveBeenCalled()
    })
  })

  describe('Route Guards', () => {
    test('redirects to login when accessing protected route without authentication', async () => {
      // Mock unauthenticated state
      authService.isAuthenticated.mockReturnValue(false)

      // Set up router guard (simplified version)
      router.beforeEach((to, from, next) => {
        if (to.meta.requiresAuth && !authService.isAuthenticated()) {
          next('/login')
        } else {
          next()
        }
      })

      await router.push('/')

      expect(router.currentRoute.value.path).toBe('/login')
    })

    test('allows access to protected route when authenticated', async () => {
      // Mock authenticated state
      authService.isAuthenticated.mockReturnValue(true)

      // Set up router guard
      router.beforeEach((to, from, next) => {
        if (to.meta.requiresAuth && !authService.isAuthenticated()) {
          next('/login')
        } else {
          next()
        }
      })

      await router.push('/')

      expect(router.currentRoute.value.path).toBe('/')
    })
  })

  describe('Error Handling', () => {
    test('handles network errors gracefully', async () => {
      // Mock network error
      authService.login.mockRejectedValue(new Error('Network error'))

      await router.push('/login')
      wrapper = mount(Login, {
        global: {
          plugins: [store, router]
        }
      })

      await flushPromises()

      await wrapper.find('#username').setValue('testuser')
      await wrapper.find('#password').setValue('password123')
      await wrapper.find('form').trigger('submit.prevent')
      await flushPromises()

      expect(wrapper.vm.error).toBe('Network error')
    })

    test('handles server errors appropriately', async () => {
      // Mock server error
      authService.login.mockResolvedValue({
        success: false,
        error: 'Server temporarily unavailable'
      })

      await router.push('/login')
      wrapper = mount(Login, {
        global: {
          plugins: [store, router]
        }
      })

      await flushPromises()

      await wrapper.find('#username').setValue('testuser')
      await wrapper.find('#password').setValue('password123')
      await wrapper.find('form').trigger('submit.prevent')
      await flushPromises()

      expect(wrapper.find('.alert-error').text()).toBe('Server temporarily unavailable')
    })
  })

  describe('Loading States', () => {
    test('shows loading state during login', async () => {
      let resolveLogin
      const loginPromise = new Promise(resolve => {
        resolveLogin = resolve
      })
      authService.login.mockReturnValue(loginPromise)

      await router.push('/login')
      wrapper = mount(Login, {
        global: {
          plugins: [store, router]
        }
      })

      await flushPromises()

      await wrapper.find('#username').setValue('testuser')
      await wrapper.find('#password').setValue('password123')

      // Start login process
      wrapper.find('form').trigger('submit.prevent')
      await flushPromises()

      // Check loading state
      expect(store.state.loading).toBe(true)
      expect(wrapper.find('button[type="submit"]').text()).toBe('Signing in...')
      expect(wrapper.find('button[type="submit"]').attributes('disabled')).toBeDefined()

      // Complete login
      resolveLogin({ success: true, data: { token: 'token', user: { id: 1 } } })
      await flushPromises()

      expect(store.state.loading).toBe(false)
    })
  })
})
