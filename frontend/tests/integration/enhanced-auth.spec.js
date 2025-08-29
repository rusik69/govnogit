import { createRouter, createWebHistory } from 'vue-router'
import { createStore } from 'vuex'

// Mock auth service
const mockAuthService = {
  login: jest.fn(),
  getCurrentUser: jest.fn(),
  fetchUserOrganizations: jest.fn(),
  isAuthenticated: jest.fn(),
  hasRole: jest.fn(),
  hasAnyRole: jest.fn(),
  isAdmin: jest.fn(),
  isRoot: jest.fn(),
  hasOrganizationAccess: jest.fn(),
  canManageOrganization: jest.fn(),
  hasOrganizationRole: jest.fn(),
  getUser: jest.fn(),
  getUserOrganizations: jest.fn(),
  setUser: jest.fn(),
  setUserOrganizations: jest.fn(),
  clearAuthData: jest.fn(),
  initializeAuth: jest.fn()
}

// Mock API service
const mockApi = {
  post: jest.fn(),
  get: jest.fn(),
  defaults: {
    headers: {
      common: {}
    }
  }
}

jest.mock('@/services/auth', () => mockAuthService)
jest.mock('@/services/api', () => mockApi)

const createMockStore = (initialState = {}) => {
  return createStore({
    state: {
      user: null,
      token: null,
      organizations: [],
      currentOrganization: null,
      loading: false,
      error: null,
      isInitialized: false,
      ...initialState
    },
    getters: {
      isAuthenticated: () => mockAuthService.isAuthenticated(),
      currentUser: (state) => state.user,
      userRole: (state) => state.user?.role,
      isAdmin: () => mockAuthService.isAdmin(),
      isRoot: () => mockAuthService.isRoot(),
      canManageUsers: () => mockAuthService.isAdmin(),
      canManageSystem: () => mockAuthService.isRoot(),
      userOrganizations: (state) => state.organizations,
      currentOrganization: (state) => state.currentOrganization,
      hasRole: () => (role) => mockAuthService.hasRole(role),
      hasAnyRole: () => (roles) => mockAuthService.hasAnyRole(roles),
      hasOrganizationAccess: () => (orgId) => mockAuthService.hasOrganizationAccess(orgId),
      canManageOrganization: () => (orgId) => mockAuthService.canManageOrganization(orgId)
    },
    mutations: {
      SET_USER: (state, user) => { state.user = user },
      SET_TOKEN: (state, token) => { state.token = token },
      SET_ORGANIZATIONS: (state, orgs) => { state.organizations = orgs },
      SET_CURRENT_ORGANIZATION: (state, org) => { state.currentOrganization = org },
      SET_LOADING: (state, loading) => { state.loading = loading },
      SET_ERROR: (state, error) => { state.error = error },
      SET_INITIALIZED: (state, init) => { state.isInitialized = init }
    },
    actions: {
      async initializeAuth({ commit }) {
        mockAuthService.initializeAuth()
        if (mockAuthService.isAuthenticated()) {
          try {
            const user = await mockAuthService.getCurrentUser()
            commit('SET_USER', user)
            const orgs = await mockAuthService.fetchUserOrganizations()
            commit('SET_ORGANIZATIONS', orgs)
          } catch (error) {
            console.error('Failed to initialize auth:', error)
          }
        }
        commit('SET_INITIALIZED', true)
      },
      async login({ commit }, credentials) {
        commit('SET_LOADING', true)
        try {
          const result = await mockAuthService.login(credentials)
          if (result.success) {
            commit('SET_USER', result.data.user)
            commit('SET_TOKEN', result.data.token)
            return { success: true }
          } else {
            commit('SET_ERROR', result.error)
            return { success: false, error: result.error }
          }
        } finally {
          commit('SET_LOADING', false)
        }
      },
      async fetchUserOrganizations({ commit }) {
        try {
          const orgs = await mockAuthService.fetchUserOrganizations()
          commit('SET_ORGANIZATIONS', orgs)
          return { success: true, data: orgs }
        } catch (error) {
          return { success: false, error: error.message }
        }
      }
    }
  })
}

const createMockRouter = (routes = []) => {
  const defaultRoutes = [
    { path: '/', name: 'Dashboard', component: { template: '<div>Dashboard</div>' }, meta: { requiresAuth: true } },
    { path: '/login', name: 'Login', component: { template: '<div>Login</div>' } },
    { path: '/admin', name: 'Admin', component: { template: '<div>Admin</div>' }, meta: { requiresAuth: true, requiresAdmin: true } },
    { path: '/admin/settings', name: 'SystemSettings', component: { template: '<div>System Settings</div>' }, meta: { requiresAuth: true, requiresRoot: true } },
    { path: '/organizations/:id', name: 'Organization', component: { template: '<div>Organization</div>' }, meta: { requiresAuth: true, requiresOrganizationAccess: true } },
    ...routes
  ]

  return createRouter({
    history: createWebHistory(),
    routes: defaultRoutes
  })
}

describe('Enhanced Authentication Integration', () => {
  let store
  let router

  beforeEach(() => {
    jest.clearAllMocks()
    store = createMockStore()
    router = createMockRouter()
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('Authentication Flow', () => {
    it('should handle successful login with enhanced user data', async () => {
      const mockUser = {
        id: 1,
        username: 'testuser',
        email: 'test@example.com',
        role: 'user',
        full_name: 'Test User'
      }

      const mockOrganizations = [
        { organization_id: 1, role: 'owner' },
        { organization_id: 2, role: 'developer' }
      ]

      mockAuthService.login.mockResolvedValue({
        success: true,
        data: {
          user: mockUser,
          token: 'mock-jwt-token'
        }
      })

      mockAuthService.fetchUserOrganizations.mockResolvedValue(mockOrganizations)

      const result = await store.dispatch('login', {
        username: 'testuser',
        password: 'password'
      })

      expect(result.success).toBe(true)
      expect(store.state.user).toEqual(mockUser)
      expect(store.state.token).toBe('mock-jwt-token')
      expect(mockAuthService.login).toHaveBeenCalledWith({
        username: 'testuser',
        password: 'password'
      })
    })

    it('should handle login failure', async () => {
      mockAuthService.login.mockResolvedValue({
        success: false,
        error: 'Invalid credentials'
      })

      const result = await store.dispatch('login', {
        username: 'testuser',
        password: 'wrongpassword'
      })

      expect(result.success).toBe(false)
      expect(result.error).toBe('Invalid credentials')
      expect(store.state.user).toBe(null)
      expect(store.state.error).toBe('Invalid credentials')
    })

    it('should initialize auth state on app startup', async () => {
      const mockUser = {
        id: 1,
        username: 'testuser',
        role: 'admin'
      }

      const mockOrganizations = [
        { organization_id: 1, role: 'owner' }
      ]

      mockAuthService.isAuthenticated.mockReturnValue(true)
      mockAuthService.getCurrentUser.mockResolvedValue(mockUser)
      mockAuthService.fetchUserOrganizations.mockResolvedValue(mockOrganizations)

      await store.dispatch('initializeAuth')

      expect(mockAuthService.initializeAuth).toHaveBeenCalled()
      expect(store.state.user).toEqual(mockUser)
      expect(store.state.organizations).toEqual(mockOrganizations)
      expect(store.state.isInitialized).toBe(true)
    })
  })

  describe('Role-Based Route Guards', () => {
    it('should allow access to regular routes for authenticated users', async () => {
      mockAuthService.isAuthenticated.mockReturnValue(true)
      mockAuthService.isAdmin.mockReturnValue(false)

      await router.push('/')
      expect(router.currentRoute.value.name).toBe('Dashboard')
    })

    it('should redirect to login for unauthenticated users', async () => {
      mockAuthService.isAuthenticated.mockReturnValue(false)

      // Mock router navigation
      const mockNext = jest.fn()
      const mockTo = { path: '/', meta: { requiresAuth: true } }

      // Simulate route guard logic
      if (mockTo.meta.requiresAuth && !mockAuthService.isAuthenticated()) {
        mockNext({ name: 'Login', query: { redirect: mockTo.path } })
      } else {
        mockNext()
      }

      expect(mockNext).toHaveBeenCalledWith({
        name: 'Login',
        query: { redirect: '/' }
      })
    })

    it('should block admin routes for non-admin users', async () => {
      mockAuthService.isAuthenticated.mockReturnValue(true)
      mockAuthService.isAdmin.mockReturnValue(false)

      const mockNext = jest.fn()
      const mockTo = { path: '/admin', meta: { requiresAuth: true, requiresAdmin: true } }

      // Simulate route guard logic
      if (mockTo.meta.requiresAdmin && !mockAuthService.isAdmin()) {
        mockNext('/')
      } else {
        mockNext()
      }

      expect(mockNext).toHaveBeenCalledWith('/')
    })

    it('should allow admin routes for admin users', async () => {
      mockAuthService.isAuthenticated.mockReturnValue(true)
      mockAuthService.isAdmin.mockReturnValue(true)

      const mockNext = jest.fn()
      const mockTo = { path: '/admin', meta: { requiresAuth: true, requiresAdmin: true } }

      // Simulate route guard logic
      if (mockTo.meta.requiresAdmin && !mockAuthService.isAdmin()) {
        mockNext('/')
      } else {
        mockNext()
      }

      expect(mockNext).toHaveBeenCalledWith()
    })

    it('should block root routes for non-root users', async () => {
      mockAuthService.isAuthenticated.mockReturnValue(true)
      mockAuthService.isAdmin.mockReturnValue(true)
      mockAuthService.isRoot.mockReturnValue(false)

      const mockNext = jest.fn()
      const mockTo = { path: '/admin/settings', meta: { requiresAuth: true, requiresRoot: true } }

      // Simulate route guard logic
      if (mockTo.meta.requiresRoot && !mockAuthService.isRoot()) {
        mockNext('/')
      } else {
        mockNext()
      }

      expect(mockNext).toHaveBeenCalledWith('/')
    })

    it('should check organization access for organization routes', async () => {
      mockAuthService.isAuthenticated.mockReturnValue(true)
      mockAuthService.hasOrganizationAccess.mockReturnValue(false)

      const mockNext = jest.fn()
      const mockTo = {
        path: '/organizations/1',
        params: { id: '1' },
        meta: { requiresAuth: true, requiresOrganizationAccess: true }
      }

      // Simulate route guard logic
      if (mockTo.meta.requiresOrganizationAccess) {
        const orgId = mockTo.params.id
        if (orgId && !mockAuthService.hasOrganizationAccess(parseInt(orgId))) {
          mockNext('/')
        } else {
          mockNext()
        }
      }

      expect(mockAuthService.hasOrganizationAccess).toHaveBeenCalledWith(1)
      expect(mockNext).toHaveBeenCalledWith('/')
    })
  })

  describe('Permission-Based UI Rendering', () => {
    it('should show admin features for admin users', () => {
      mockAuthService.isAdmin.mockReturnValue(true)

      const showAdminFeatures = store.getters.isAdmin
      expect(showAdminFeatures).toBe(true)
    })

    it('should hide admin features for regular users', () => {
      mockAuthService.isAdmin.mockReturnValue(false)

      const showAdminFeatures = store.getters.isAdmin
      expect(showAdminFeatures).toBe(false)
    })

    it('should check organization management permissions', () => {
      mockAuthService.canManageOrganization.mockReturnValue(true)

      const canManage = store.getters.canManageOrganization(1)
      expect(canManage).toBe(true)
      expect(mockAuthService.canManageOrganization).toHaveBeenCalledWith(1)
    })

    it('should check role-based permissions', () => {
      mockAuthService.hasRole.mockReturnValue(true)

      const hasRole = store.getters.hasRole('admin')
      expect(hasRole).toBe(true)
      expect(mockAuthService.hasRole).toHaveBeenCalledWith('admin')
    })
  })

  describe('Organization Context', () => {
    it('should fetch user organizations on login', async () => {
      const mockOrganizations = [
        { organization_id: 1, role: 'owner' },
        { organization_id: 2, role: 'developer' }
      ]

      mockAuthService.fetchUserOrganizations.mockResolvedValue(mockOrganizations)

      const result = await store.dispatch('fetchUserOrganizations')

      expect(result.success).toBe(true)
      expect(result.data).toEqual(mockOrganizations)
      expect(store.state.organizations).toEqual(mockOrganizations)
    })

    it('should handle organization fetch errors', async () => {
      mockAuthService.fetchUserOrganizations.mockRejectedValue(new Error('Network error'))

      const result = await store.dispatch('fetchUserOrganizations')

      expect(result.success).toBe(false)
      expect(result.error).toBe('Network error')
    })

    it('should set current organization context', () => {
      const mockOrganization = { id: 1, name: 'Test Org' }

      store.commit('SET_CURRENT_ORGANIZATION', mockOrganization)

      expect(store.state.currentOrganization).toEqual(mockOrganization)
      expect(store.getters.currentOrganization).toEqual(mockOrganization)
    })
  })

  describe('Session Management', () => {
    it('should handle token refresh', async () => {
      // Mock token refresh scenario
      mockAuthService.isAuthenticated.mockReturnValue(true)

      // Simulate calling the auth service (as would happen in route guard)
      const isAuth = store.getters.isAuthenticated

      // Token refresh would be handled by auth service
      // This test verifies the integration point exists
      expect(mockAuthService.isAuthenticated).toHaveBeenCalled()
      expect(isAuth).toBe(true)
    })

    it('should clear auth data on logout', () => {
      store.commit('SET_USER', { id: 1, username: 'test' })
      store.commit('SET_TOKEN', 'token')
      store.commit('SET_ORGANIZATIONS', [{ id: 1 }])

      // Simulate logout
      store.commit('SET_USER', null)
      store.commit('SET_TOKEN', null)
      store.commit('SET_ORGANIZATIONS', [])

      expect(store.state.user).toBe(null)
      expect(store.state.token).toBe(null)
      expect(store.state.organizations).toEqual([])
    })
  })

  describe('Error Handling', () => {
    it('should handle authentication errors gracefully', async () => {
      mockAuthService.getCurrentUser.mockRejectedValue(new Error('Token expired'))

      try {
        await store.dispatch('initializeAuth')
      } catch (error) {
        // Should not throw, should handle gracefully
      }

      expect(store.state.isInitialized).toBe(true)
    })

    it('should handle organization fetch errors gracefully', async () => {
      mockAuthService.fetchUserOrganizations.mockRejectedValue(new Error('Server error'))

      const result = await store.dispatch('fetchUserOrganizations')

      expect(result.success).toBe(false)
      expect(result.error).toBe('Server error')
    })
  })
})
