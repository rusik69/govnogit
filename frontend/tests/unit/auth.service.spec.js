import authService from '@/services/auth'
import api, { handleApiError } from '@/services/api'

// Mock the API
const mockApi = {
  post: jest.fn(),
  get: jest.fn(),
  put: jest.fn(),
  defaults: {
    headers: {
      common: {}
    }
  }
}

const mockHandleApiError = jest.fn((error) => ({
  message: error.response?.data?.message || 'API error',
  status: error.response?.status,
  data: error.response?.data
}))

jest.mock('@/services/api', () => ({
  __esModule: true,
  default: mockApi,
  handleApiError: mockHandleApiError
}))

// Mock localStorage
const mockLocalStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn()
}
Object.defineProperty(window, 'localStorage', {
  value: mockLocalStorage
})

// Mock sessionStorage
const mockSessionStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn()
}
Object.defineProperty(window, 'sessionStorage', {
  value: mockSessionStorage
})

describe('AuthService', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    // Reset all localStorage/sessionStorage mocks
    mockLocalStorage.getItem.mockReturnValue(null)
    mockSessionStorage.getItem.mockReturnValue(null)
    // Clear API headers
    delete mockApi.defaults.headers.common['Authorization']
  })

  describe('login', () => {
    it('successfully logs in user', async () => {
      const mockResponse = {
        data: {
          token: 'test-token',
          refreshToken: 'test-refresh-token',
          expiresIn: 3600,
          user: { id: 1, username: 'testuser' }
        }
      }

      mockApi.post.mockResolvedValue(mockResponse)

      const credentials = { username: 'testuser', password: 'testpass' }
      const result = await authService.login(credentials)

      expect(mockApi.post).toHaveBeenCalledWith('/auth/login', {
        username: 'testuser',
        password: 'testpass'
      })

      expect(result.success).toBe(true)
      expect(result.data.token).toBe('test-token')
      expect(result.data.user.username).toBe('testuser')

      // Verify tokens are stored
      expect(mockLocalStorage.setItem).toHaveBeenCalledWith('auth_token', 'test-token')
      expect(mockLocalStorage.setItem).toHaveBeenCalledWith('refresh_token', 'test-refresh-token')
      expect(mockLocalStorage.setItem).toHaveBeenCalledWith('auth_user', JSON.stringify(mockResponse.data.user))

      // Verify authorization header is set
      expect(mockApi.defaults.headers.common['Authorization']).toBe('Bearer test-token')
    })

    it('handles login failure', async () => {
      const mockError = {
        response: {
          status: 401,
          data: { message: 'Invalid credentials' }
        }
      }

      mockApi.post.mockRejectedValue(mockError)

      const credentials = { username: 'testuser', password: 'wrongpass' }
      const result = await authService.login(credentials)

      expect(result.success).toBe(false)
      expect(result.error).toBe('Invalid credentials')
    })

    it('handles network errors', async () => {
      mockApi.post.mockRejectedValue(new Error('Network error'))

      const credentials = { username: 'testuser', password: 'testpass' }
      const result = await authService.login(credentials)

      expect(result.success).toBe(false)
      expect(result.error).toContain('Network error')
    })

    it('trims username before sending', async () => {
      const mockResponse = {
        data: {
          token: 'test-token',
          user: { id: 1, username: 'testuser' }
        }
      }

      mockApi.post.mockResolvedValue(mockResponse)

      const credentials = { username: '  testuser  ', password: 'testpass' }
      await authService.login(credentials)

      expect(mockApi.post).toHaveBeenCalledWith('/auth/login', {
        username: 'testuser',
        password: 'testpass'
      })
    })
  })

  describe('logout', () => {
    it('successfully logs out user', async () => {
      mockLocalStorage.getItem.mockReturnValue('test-token')
      mockApi.post.mockResolvedValue({})

      await authService.logout()

      expect(mockApi.post).toHaveBeenCalledWith('/auth/logout')
      expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('auth_token')
      expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('refresh_token')
      expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('auth_user')
      expect(mockApi.defaults.headers.common['Authorization']).toBeUndefined()
    })

    it('clears data even if API call fails', async () => {
      mockLocalStorage.getItem.mockReturnValue('test-token')
      mockApi.post.mockRejectedValue(new Error('Service unavailable'))

      await authService.logout()

      expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('auth_token')
      expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('refresh_token')
      expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('auth_user')
    })

    it('works when no token exists', async () => {
      mockLocalStorage.getItem.mockReturnValue(null)

      await authService.logout()

      expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('auth_token')
      expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('refresh_token')
      expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('auth_user')
    })
  })

  describe('token management', () => {
    it('gets token from localStorage', () => {
      mockLocalStorage.getItem.mockReturnValue('test-token')

      const token = authService.getToken()

      expect(token).toBe('test-token')
      expect(mockLocalStorage.getItem).toHaveBeenCalledWith('auth_token')
    })

    it('gets refresh token from localStorage', () => {
      mockLocalStorage.getItem.mockReturnValue('test-refresh-token')

      const refreshToken = authService.getRefreshToken()

      expect(refreshToken).toBe('test-refresh-token')
      expect(mockLocalStorage.getItem).toHaveBeenCalledWith('refresh_token')
    })

    it('sets tokens correctly', () => {
      authService.setTokens('access-token', 'refresh-token', 3600)

      expect(mockLocalStorage.setItem).toHaveBeenCalledWith('auth_token', 'access-token')
      expect(mockLocalStorage.setItem).toHaveBeenCalledWith('refresh_token', 'refresh-token')
      expect(mockLocalStorage.setItem).toHaveBeenCalledWith('token_expiry', expect.any(String))
      expect(mockApi.defaults.headers.common['Authorization']).toBe('Bearer access-token')
    })

    it('calculates expiry time correctly', () => {
      const beforeTime = Date.now()

      authService.setTokens('access-token', 'refresh-token', 3600)

      const expiryCall = mockLocalStorage.setItem.mock.calls.find(
        call => call[0] === 'token_expiry'
      )
      const expiryTime = parseInt(expiryCall[1])
      const expectedExpiry = beforeTime + (3600 * 1000)

      // Allow for small timing differences
      expect(Math.abs(expiryTime - expectedExpiry)).toBeLessThan(100)
    })
  })

  describe('user management', () => {
    it('gets user from localStorage', () => {
      const mockUser = { id: 1, username: 'testuser' }
      mockLocalStorage.getItem.mockReturnValue(JSON.stringify(mockUser))

      const user = authService.getUser()

      expect(user).toEqual(mockUser)
      expect(mockLocalStorage.getItem).toHaveBeenCalledWith('auth_user')
    })

    it('returns null when no user stored', () => {
      mockLocalStorage.getItem.mockReturnValue(null)

      const user = authService.getUser()

      expect(user).toBeNull()
    })

    it('handles invalid JSON in localStorage', () => {
      mockLocalStorage.getItem.mockReturnValue('invalid-json')

      const user = authService.getUser()

      expect(user).toBeNull()
    })

    it('sets user correctly', () => {
      const mockUser = { id: 1, username: 'testuser' }

      authService.setUser(mockUser)

      expect(mockLocalStorage.setItem).toHaveBeenCalledWith('auth_user', JSON.stringify(mockUser))
    })
  })

  describe('authentication status', () => {
    it('returns true when valid token exists', () => {
      mockLocalStorage.getItem.mockImplementation((key) => {
        if (key === 'auth_token') return 'valid-token'
        if (key === 'token_expiry') return (Date.now() + 3600000).toString()
        return null
      })

      const isAuth = authService.isAuthenticated()

      expect(isAuth).toBe(true)
    })

    it('returns false when no token exists', () => {
      mockLocalStorage.getItem.mockReturnValue(null)

      const isAuth = authService.isAuthenticated()

      expect(isAuth).toBe(false)
    })

    it('returns false when token is expired', () => {
      mockLocalStorage.getItem.mockImplementation((key) => {
        if (key === 'auth_token') return 'expired-token'
        if (key === 'token_expiry') return (Date.now() - 3600000).toString()
        return null
      })

      const isAuth = authService.isAuthenticated()

      expect(isAuth).toBe(false)
    })

    it('clears data when token is expired', () => {
      mockLocalStorage.getItem.mockImplementation((key) => {
        if (key === 'auth_token') return 'expired-token'
        if (key === 'token_expiry') return (Date.now() - 3600000).toString()
        return null
      })

      authService.isAuthenticated()

      expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('auth_token')
      expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('refresh_token')
      expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('auth_user')
    })
  })

  describe('token refresh', () => {
    it('successfully refreshes token', async () => {
      const mockResponse = {
        data: {
          token: 'new-access-token',
          refreshToken: 'new-refresh-token',
          expiresIn: 3600
        }
      }

      mockLocalStorage.getItem.mockReturnValue('current-refresh-token')
      mockApi.post.mockResolvedValue(mockResponse)

      const newToken = await authService.refreshToken()

      expect(mockApi.post).toHaveBeenCalledWith('/auth/refresh', {
        refresh_token: 'current-refresh-token'
      })
      expect(newToken).toBe('new-access-token')
      expect(mockLocalStorage.setItem).toHaveBeenCalledWith('auth_token', 'new-access-token')
    })

    it('throws error when no refresh token available', async () => {
      mockLocalStorage.getItem.mockReturnValue(null)

      await expect(authService.refreshToken()).rejects.toThrow('No refresh token available')
    })

    it('clears data when refresh fails', async () => {
      mockLocalStorage.getItem.mockReturnValue('invalid-refresh-token')
      mockApi.post.mockRejectedValue(new Error('Invalid refresh token'))

      await expect(authService.refreshToken()).rejects.toThrow()

      expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('auth_token')
      expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('refresh_token')
      expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('auth_user')
    })
  })

  describe('initialization', () => {
    it('sets authorization header when token exists', () => {
      mockLocalStorage.getItem.mockImplementation((key) => {
        if (key === 'auth_token') return 'existing-token'
        if (key === 'token_expiry') return (Date.now() + 3600000).toString()
        return null
      })

      authService.initializeAuth()

      expect(mockApi.defaults.headers.common['Authorization']).toBe('Bearer existing-token')
    })

    it('does not set authorization header when no token exists', () => {
      mockLocalStorage.getItem.mockReturnValue(null)

      authService.initializeAuth()

      expect(mockApi.defaults.headers.common['Authorization']).toBeUndefined()
    })
  })
})
