import authService from '@/services/auth'
import api from '@/services/api'

jest.mock('@/services/api')

describe('AuthService', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    localStorage.clear()
    delete api.defaults.headers.common['Authorization']
  })

  afterEach(() => {
    localStorage.clear()
  })

  describe('login', () => {
    test('successful login stores tokens and user data', async () => {
      const mockResponse = {
        data: {
          token: 'test-token',
          refreshToken: 'refresh-token',
          user: { id: 1, username: 'testuser' },
          expiresIn: 3600
        }
      }
      api.post.mockResolvedValue(mockResponse)

      const result = await authService.login({ username: 'testuser', password: 'password' })

      expect(result.success).toBe(true)
      expect(result.data.token).toBe('test-token')
      expect(result.data.user).toEqual({ id: 1, username: 'testuser' })
      expect(localStorage.getItem('auth_token')).toBe('test-token')
      expect(localStorage.getItem('refresh_token')).toBe('refresh-token')
      expect(localStorage.getItem('auth_user')).toBe(JSON.stringify({ id: 1, username: 'testuser' }))
      expect(api.defaults.headers.common['Authorization']).toBe('Bearer test-token')
    })

    test('failed login returns error message', async () => {
      const mockError = {
        response: {
          status: 401,
          data: { message: 'Invalid credentials' }
        }
      }
      api.post.mockRejectedValue(mockError)

      const result = await authService.login({ username: 'invalid', password: 'invalid' })

      expect(result.success).toBe(false)
      expect(result.error).toBe('Invalid credentials')
      expect(localStorage.getItem('auth_token')).toBeNull()
    })

    test('trims username before sending', async () => {
      const mockResponse = {
        data: {
          token: 'test-token',
          user: { id: 1, username: 'testuser' }
        }
      }
      api.post.mockResolvedValue(mockResponse)

      await authService.login({ username: '  testuser  ', password: 'password' })

      expect(api.post).toHaveBeenCalledWith('/auth/login', {
        username: 'testuser',
        password: 'password'
      })
    })
  })

  describe('register', () => {
    test('successful registration', async () => {
      const mockResponse = {
        data: { message: 'Registration successful' }
      }
      api.post.mockResolvedValue(mockResponse)

      const result = await authService.register({
        username: 'newuser',
        email: 'test@example.com',
        password: 'password123'
      })

      expect(result.success).toBe(true)
      expect(result.data).toEqual({ message: 'Registration successful' })
    })

    test('failed registration returns error', async () => {
      const mockError = {
        response: {
          status: 409,
          data: { message: 'Username already exists' }
        }
      }
      api.post.mockRejectedValue(mockError)

      const result = await authService.register({
        username: 'existing',
        email: 'test@example.com',
        password: 'password123'
      })

      expect(result.success).toBe(false)
      expect(result.error).toBe('Username already exists')
    })
  })

  describe('token management', () => {
    test('setTokens stores all token data', () => {
      const expiresIn = 3600
      const expiryTime = new Date().getTime() + (expiresIn * 1000)

      authService.setTokens('test-token', 'refresh-token', expiresIn)

      expect(localStorage.getItem('auth_token')).toBe('test-token')
      expect(localStorage.getItem('refresh_token')).toBe('refresh-token')
      const storedExpiry = parseInt(localStorage.getItem('token_expiry'), 10)
      expect(storedExpiry).toBeCloseTo(expiryTime, -2) // Within 100ms
      expect(api.defaults.headers.common['Authorization']).toBe('Bearer test-token')
    })

    test('getToken returns stored token', () => {
      localStorage.setItem('auth_token', 'stored-token')
      expect(authService.getToken()).toBe('stored-token')
    })

    test('getUser returns parsed user object', () => {
      const user = { id: 1, username: 'testuser' }
      localStorage.setItem('auth_user', JSON.stringify(user))
      expect(authService.getUser()).toEqual(user)
    })

    test('getUser returns null for invalid JSON', () => {
      localStorage.setItem('auth_user', 'invalid-json')
      expect(authService.getUser()).toBeNull()
    })

    test('clearAuthData removes all stored data', () => {
      localStorage.setItem('auth_token', 'test-token')
      localStorage.setItem('refresh_token', 'refresh-token')
      localStorage.setItem('auth_user', '{"id":1}')
      localStorage.setItem('token_expiry', '123456789')
      api.defaults.headers.common['Authorization'] = 'Bearer test-token'

      authService.clearAuthData()

      expect(localStorage.getItem('auth_token')).toBeNull()
      expect(localStorage.getItem('refresh_token')).toBeNull()
      expect(localStorage.getItem('auth_user')).toBeNull()
      expect(localStorage.getItem('token_expiry')).toBeNull()
      expect(api.defaults.headers.common['Authorization']).toBeUndefined()
    })
  })

  describe('authentication state', () => {
    test('isAuthenticated returns true for valid token', () => {
      const futureExpiry = new Date().getTime() + 3600000 // 1 hour from now
      localStorage.setItem('auth_token', 'test-token')
      localStorage.setItem('token_expiry', futureExpiry.toString())

      expect(authService.isAuthenticated()).toBe(true)
    })

    test('isAuthenticated returns false for missing token', () => {
      expect(authService.isAuthenticated()).toBe(false)
    })

    test('isAuthenticated returns false and clears expired token', () => {
      const pastExpiry = new Date().getTime() - 3600000 // 1 hour ago
      localStorage.setItem('auth_token', 'test-token')
      localStorage.setItem('token_expiry', pastExpiry.toString())

      expect(authService.isAuthenticated()).toBe(false)
      expect(localStorage.getItem('auth_token')).toBeNull()
    })

    test('isTokenExpiringSoon returns true when token expires soon', () => {
      const soonExpiry = new Date().getTime() + 240000 // 4 minutes from now
      localStorage.setItem('token_expiry', soonExpiry.toString())

      expect(authService.isTokenExpiringSoon(5)).toBe(true)
    })

    test('isTokenExpiringSoon returns false for far future expiry', () => {
      const futureExpiry = new Date().getTime() + 3600000 // 1 hour from now
      localStorage.setItem('token_expiry', futureExpiry.toString())

      expect(authService.isTokenExpiringSoon(5)).toBe(false)
    })
  })

  describe('logout', () => {
    test('logout calls API and clears local data', async () => {
      localStorage.setItem('auth_token', 'test-token')
      api.post.mockResolvedValue({})

      await authService.logout()

      expect(api.post).toHaveBeenCalledWith('/auth/logout')
      expect(localStorage.getItem('auth_token')).toBeNull()
    })

    test('logout clears local data even if API call fails', async () => {
      localStorage.setItem('auth_token', 'test-token')
      api.post.mockRejectedValue(new Error('Network error'))

      await authService.logout()

      expect(localStorage.getItem('auth_token')).toBeNull()
    })
  })

  describe('getCurrentUser', () => {
    test('fetches and stores current user', async () => {
      const user = { id: 1, username: 'testuser', email: 'test@example.com' }
      api.get.mockResolvedValue({ data: user })

      const result = await authService.getCurrentUser()

      expect(result).toEqual(user)
      expect(api.get).toHaveBeenCalledWith('/auth/me')
      expect(localStorage.getItem('auth_user')).toBe(JSON.stringify(user))
    })

    test('clears auth data on API error', async () => {
      localStorage.setItem('auth_token', 'test-token')
      api.get.mockRejectedValue(new Error('Unauthorized'))

      await expect(authService.getCurrentUser()).rejects.toThrow()
      expect(localStorage.getItem('auth_token')).toBeNull()
    })
  })

  describe('refreshToken', () => {
    test('refreshes token successfully', async () => {
      localStorage.setItem('refresh_token', 'old-refresh-token')
      const mockResponse = {
        data: {
          token: 'new-token',
          refreshToken: 'new-refresh-token',
          expiresIn: 3600
        }
      }
      api.post.mockResolvedValue(mockResponse)

      const result = await authService.refreshToken()

      expect(result).toBe('new-token')
      expect(api.post).toHaveBeenCalledWith('/auth/refresh', {
        refresh_token: 'old-refresh-token'
      })
      expect(localStorage.getItem('auth_token')).toBe('new-token')
    })

    test('clears auth data when refresh fails', async () => {
      localStorage.setItem('auth_token', 'test-token')
      localStorage.setItem('refresh_token', 'old-refresh-token')
      api.post.mockRejectedValue(new Error('Invalid refresh token'))

      await expect(authService.refreshToken()).rejects.toThrow()
      expect(localStorage.getItem('auth_token')).toBeNull()
      expect(localStorage.getItem('refresh_token')).toBeNull()
    })

    test('throws error when no refresh token available', async () => {
      await expect(authService.refreshToken()).rejects.toThrow('No refresh token available')
    })
  })

  describe('changePassword', () => {
    test('changes password successfully', async () => {
      api.put.mockResolvedValue({})

      const result = await authService.changePassword({
        currentPassword: 'old',
        newPassword: 'new'
      })

      expect(result.success).toBe(true)
      expect(api.put).toHaveBeenCalledWith('/auth/password', {
        current_password: 'old',
        new_password: 'new'
      })
    })

    test('returns error on password change failure', async () => {
      const mockError = {
        response: {
          status: 400,
          data: { message: 'Current password is incorrect' }
        }
      }
      api.put.mockRejectedValue(mockError)

      const result = await authService.changePassword({
        currentPassword: 'wrong',
        newPassword: 'new'
      })

      expect(result.success).toBe(false)
      expect(result.error).toBe('Current password is incorrect')
    })
  })

  describe('initializeAuth', () => {
    test('sets authorization header for existing token', () => {
      localStorage.setItem('auth_token', 'existing-token')

      authService.initializeAuth()

      expect(api.defaults.headers.common['Authorization']).toBe('Bearer existing-token')
    })

    test('does not set header when no token exists', () => {
      authService.initializeAuth()

      expect(api.defaults.headers.common['Authorization']).toBeUndefined()
    })
  })
})
