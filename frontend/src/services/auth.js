import api, { handleApiError } from './api'

const AUTH_ENDPOINTS = {
  LOGIN: '/auth/login',
  REGISTER: '/auth/register',
  LOGOUT: '/auth/logout',
  PROFILE: '/api/profile',
  REFRESH: '/auth/refresh',
  CHANGE_PASSWORD: '/auth/password',
  FORGOT_PASSWORD: '/auth/forgot-password',
  RESET_PASSWORD: '/auth/reset-password',
  VERIFY_EMAIL: '/auth/verify-email'
}

class AuthService {
  constructor() {
    this.TOKEN_KEY = 'auth_token'
    this.REFRESH_TOKEN_KEY = 'refresh_token'
    this.USER_KEY = 'auth_user'
    this.TOKEN_EXPIRY_KEY = 'token_expiry'
  }

  async login(credentials) {
    try {
      const response = await api.post(AUTH_ENDPOINTS.LOGIN, {
        username: credentials.username.trim(),
        password: credentials.password
      })

      const { token, refreshToken, expiresIn, user } = response.data

      this.setTokens(token, refreshToken, expiresIn)
      this.setUser(user)

      // Fetch user organizations after login
      try {
        await this.fetchUserOrganizations()
      } catch (orgError) {
        console.warn('Failed to fetch user organizations:', orgError)
      }

      return {
        success: true,
        data: { token, refreshToken, expiresIn, user }
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message
      }
    }
  }

  async register(userData) {
    try {
      const response = await api.post(AUTH_ENDPOINTS.REGISTER, {
        username: userData.username.trim(),
        email: userData.email.trim(),
        password: userData.password
      })

      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message
      }
    }
  }

  async logout() {
    try {
      const token = this.getToken()
      if (token) {
        await api.post(AUTH_ENDPOINTS.LOGOUT)
      }
    } catch (error) {
      console.error('Logout request failed:', error)
    } finally {
      this.clearAuthData()
    }
  }

  async getCurrentUser() {
    // First try to get user from localStorage
    const cachedUser = this.getUser()
    if (cachedUser) {
      return cachedUser
    }

    // If not in cache, fetch from API
    try {
      const response = await api.get(AUTH_ENDPOINTS.PROFILE)
      this.setUser(response.data)

      // Fetch user organizations
      try {
        await this.fetchUserOrganizations()
      } catch (orgError) {
        console.warn('Failed to fetch user organizations:', orgError)
      }

      return response.data
    } catch (error) {
      console.error('Failed to fetch current user:', error)
      this.clearAuthData()
      throw error
    }
  }

  async refreshToken() {
    try {
      const refreshToken = this.getRefreshToken()
      if (!refreshToken) {
        throw new Error('No refresh token available')
      }

      const response = await api.post(AUTH_ENDPOINTS.REFRESH, {
        refresh_token: refreshToken
      })

      const { token, refreshToken: newRefreshToken, expiresIn } = response.data

      this.setTokens(token, newRefreshToken, expiresIn)

      return token
    } catch (error) {
      this.clearAuthData()
      throw error
    }
  }

  async changePassword(passwordData) {
    try {
      await api.put(AUTH_ENDPOINTS.CHANGE_PASSWORD, {
        current_password: passwordData.currentPassword,
        new_password: passwordData.newPassword
      })

      return {
        success: true
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message
      }
    }
  }

  async forgotPassword(email) {
    try {
      await api.post(AUTH_ENDPOINTS.FORGOT_PASSWORD, {
        email: email.trim()
      })

      return {
        success: true
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message
      }
    }
  }

  async resetPassword(token, newPassword) {
    try {
      await api.post(AUTH_ENDPOINTS.RESET_PASSWORD, {
        token,
        password: newPassword
      })

      return {
        success: true
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message
      }
    }
  }

  async verifyEmail(token) {
    try {
      const response = await api.post(AUTH_ENDPOINTS.VERIFY_EMAIL, {
        token
      })

      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message
      }
    }
  }

  setTokens(token, refreshToken = null, expiresIn = null) {
    localStorage.setItem(this.TOKEN_KEY, token)

    if (refreshToken) {
      localStorage.setItem(this.REFRESH_TOKEN_KEY, refreshToken)
    }

    if (expiresIn) {
      const expiryTime = new Date().getTime() + (expiresIn * 1000)
      localStorage.setItem(this.TOKEN_EXPIRY_KEY, expiryTime.toString())
    }

    api.defaults.headers.common['Authorization'] = `Bearer ${token}`
  }

  setUser(user) {
    localStorage.setItem(this.USER_KEY, JSON.stringify(user))
  }

  getToken() {
    return localStorage.getItem(this.TOKEN_KEY)
  }

  getRefreshToken() {
    return localStorage.getItem(this.REFRESH_TOKEN_KEY)
  }

  getUser() {
    const userStr = localStorage.getItem(this.USER_KEY)
    try {
      return userStr ? JSON.parse(userStr) : null
    } catch (error) {
      console.error('Failed to parse user data:', error)
      return null
    }
  }

  getTokenExpiry() {
    const expiry = localStorage.getItem(this.TOKEN_EXPIRY_KEY)
    return expiry ? parseInt(expiry, 10) : null
  }

  isAuthenticated() {
    const token = this.getToken()
    if (!token) return false

    const expiry = this.getTokenExpiry()
    if (expiry && new Date().getTime() > expiry) {
      this.clearAuthData()
      return false
    }

    return true
  }

  isTokenExpiringSoon(thresholdMinutes = 5) {
    const expiry = this.getTokenExpiry()
    if (!expiry) return false

    const threshold = thresholdMinutes * 60 * 1000
    return new Date().getTime() > (expiry - threshold)
  }

  clearAuthData() {
    localStorage.removeItem(this.TOKEN_KEY)
    localStorage.removeItem(this.REFRESH_TOKEN_KEY)
    localStorage.removeItem(this.USER_KEY)
    localStorage.removeItem(this.TOKEN_EXPIRY_KEY)
    delete api.defaults.headers.common['Authorization']
  }

  async fetchUserOrganizations() {
    try {
      const response = await api.get('/api/organizations')
      this.setUserOrganizations(response.data)
      return response.data
    } catch (error) {
      console.error('Failed to fetch user organizations:', error)
      throw error
    }
  }

  setUserOrganizations(organizations) {
    localStorage.setItem('user_organizations', JSON.stringify(organizations))
  }

  getUserOrganizations() {
    const orgsStr = localStorage.getItem('user_organizations')
    return orgsStr ? JSON.parse(orgsStr) : []
  }

  hasRole(role) {
    const user = this.getUser()
    return user && user.role === role
  }

  hasAnyRole(roles) {
    const user = this.getUser()
    return user && roles.includes(user.role)
  }

  isAdmin() {
    return this.hasAnyRole(['admin', 'root'])
  }

  isRoot() {
    return this.hasRole('root')
  }

  canManageUsers() {
    return this.isAdmin()
  }

  canManageSystem() {
    return this.isRoot()
  }

  hasOrganizationAccess(organizationId) {
    if (this.isAdmin()) {
      return true
    }

    const organizations = this.getUserOrganizations()
    return organizations.some(org => org.organization_id === organizationId)
  }

  hasOrganizationRole(organizationId, role) {
    if (this.isAdmin()) {
      return true
    }

    const organizations = this.getUserOrganizations()
    const membership = organizations.find(org => org.organization_id === organizationId)
    return membership && membership.role === role
  }

  canManageOrganization(organizationId) {
    return this.hasOrganizationRole(organizationId, 'owner') ||
           this.hasOrganizationRole(organizationId, 'admin') ||
           this.isAdmin()
  }


  initializeAuth() {
    const token = this.getToken()
    if (token) {
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`

      if (this.isTokenExpiringSoon()) {
        this.refreshToken().catch(error => {
          console.error('Failed to refresh token:', error)
        })
      }
    }
  }
}

const authService = new AuthService()

setInterval(() => {
  if (authService.isAuthenticated() && authService.isTokenExpiringSoon()) {
    authService.refreshToken().catch(error => {
      console.error('Background token refresh failed:', error)
    })
  }
}, 60000)

export default authService
