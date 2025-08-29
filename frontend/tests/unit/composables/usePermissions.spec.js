import { usePermissions } from '@/composables/usePermissions'

// Mock the store
const mockStore = {
  getters: {
    isAuthenticated: true,
    currentUser: { id: 1, username: 'testuser' }
  }
}

// Mock useStore
jest.mock('vuex', () => ({
  useStore: () => mockStore
}))

describe('usePermissions', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('basic authentication', () => {
    it('should return authentication status', () => {
      const permissions = usePermissions()

      expect(permissions.isAuthenticated.value).toBe(true)
    })

    it('should return current user', () => {
      const permissions = usePermissions()

      expect(permissions.currentUser.value).toEqual({ id: 1, username: 'testuser' })
    })

    it('should handle unauthenticated state', () => {
      mockStore.getters.isAuthenticated = false
      mockStore.getters.currentUser = null

      const permissions = usePermissions()

      expect(permissions.isAuthenticated.value).toBe(false)
      expect(permissions.currentUser.value).toBe(null)
    })
  })
})
