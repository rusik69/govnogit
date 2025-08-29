import {
  AppError,
  ERROR_TYPES,
  parseApiError,
  getPermissionErrorMessage,
  formatValidationErrors,
  shouldRedirectOnError,
  getRetryConfig,
  logError,
  createErrorHandler
} from '@/utils/errorHandler'

describe('errorHandler', () => {
  describe('AppError', () => {
    it('should create an AppError with default values', () => {
      const error = new AppError('Test error')

      expect(error.message).toBe('Test error')
      expect(error.type).toBe(ERROR_TYPES.INTERNAL)
      expect(error.statusCode).toBe(500)
      expect(error.details).toBeNull()
      expect(error.timestamp).toBeDefined()
    })

    it('should create an AppError with custom values', () => {
      const details = { field: 'username' }
      const error = new AppError('Validation error', ERROR_TYPES.VALIDATION, details, 400)

      expect(error.message).toBe('Validation error')
      expect(error.type).toBe(ERROR_TYPES.VALIDATION)
      expect(error.statusCode).toBe(400)
      expect(error.details).toEqual(details)
    })

    it('should return user-friendly message', () => {
      const error = new AppError('Technical error', ERROR_TYPES.NETWORK)
      const friendlyMessage = error.getUserFriendlyMessage()

      expect(friendlyMessage).toBe('Unable to connect to the server. Please check your internet connection and try again.')
    })

    it('should identify permission errors', () => {
      const authError = new AppError('Auth error', ERROR_TYPES.AUTHENTICATION)
      const authzError = new AppError('Authz error', ERROR_TYPES.AUTHORIZATION)
      const validationError = new AppError('Validation error', ERROR_TYPES.VALIDATION)

      expect(authError.isPermissionError()).toBe(true)
      expect(authzError.isPermissionError()).toBe(true)
      expect(validationError.isPermissionError()).toBe(false)
    })

    it('should identify validation errors', () => {
      const validationError = new AppError('Validation error', ERROR_TYPES.VALIDATION)
      const networkError = new AppError('Network error', ERROR_TYPES.NETWORK)

      expect(validationError.isValidationError()).toBe(true)
      expect(networkError.isValidationError()).toBe(false)
    })

    it('should return field errors for validation errors', () => {
      const details = {
        fields: {
          username: ['Username is required'],
          email: ['Invalid email format']
        }
      }
      const error = new AppError('Validation error', ERROR_TYPES.VALIDATION, details)
      const fieldErrors = error.getFieldErrors()

      expect(fieldErrors).toEqual(details.fields)
    })

    it('should return empty object for non-validation errors', () => {
      const error = new AppError('Network error', ERROR_TYPES.NETWORK)
      const fieldErrors = error.getFieldErrors()

      expect(fieldErrors).toEqual({})
    })
  })

  describe('parseApiError', () => {
    it('should parse network error', () => {
      const networkError = { request: {} }
      const appError = parseApiError(networkError)

      expect(appError.type).toBe(ERROR_TYPES.NETWORK)
      expect(appError.statusCode).toBe(0)
    })

    it('should parse structured API error', () => {
      const apiError = {
        response: {
          status: 400,
          data: {
            error: 'Validation failed',
            type: ERROR_TYPES.VALIDATION,
            details: { fields: { username: ['Required'] } }
          }
        }
      }
      const appError = parseApiError(apiError)

      expect(appError.message).toBe('Validation failed')
      expect(appError.type).toBe(ERROR_TYPES.VALIDATION)
      expect(appError.statusCode).toBe(400)
      expect(appError.details).toEqual(apiError.response.data.details)
    })

    it('should parse unstructured API error', () => {
      const apiError = {
        response: {
          status: 500,
          data: 'Internal server error'
        }
      }
      const appError = parseApiError(apiError)

      expect(appError.type).toBe(ERROR_TYPES.INTERNAL)
      expect(appError.statusCode).toBe(500)
    })

    it('should handle 401 status code', () => {
      const apiError = {
        response: {
          status: 401,
          data: {}
        }
      }
      const appError = parseApiError(apiError)

      expect(appError.type).toBe(ERROR_TYPES.AUTHENTICATION)
    })

    it('should handle 403 status code', () => {
      const apiError = {
        response: {
          status: 403,
          data: {}
        }
      }
      const appError = parseApiError(apiError)

      expect(appError.type).toBe(ERROR_TYPES.AUTHORIZATION)
    })

    it('should handle 404 status code', () => {
      const apiError = {
        response: {
          status: 404,
          data: {}
        }
      }
      const appError = parseApiError(apiError)

      expect(appError.type).toBe(ERROR_TYPES.NOT_FOUND)
    })
  })

  describe('getPermissionErrorMessage', () => {
    it('should return specific message for user management', () => {
      const message = getPermissionErrorMessage('manage', 'users')
      expect(message).toContain('manage users')
    })

    it('should return specific message for organization management', () => {
      const message = getPermissionErrorMessage('manage', 'organization')
      expect(message).toContain('organization')
    })

    it('should return specific message for repository access', () => {
      const message = getPermissionErrorMessage('access', 'repository')
      expect(message).toContain('repository')
    })

    it('should return generic message for unknown actions', () => {
      const message = getPermissionErrorMessage('unknown', 'resource')
      expect(message).toContain('sufficient permissions')
    })
  })

  describe('formatValidationErrors', () => {
    it('should format field errors correctly', () => {
      const fieldErrors = {
        username: ['Username is required', 'Username too short'],
        email: ['Invalid email format']
      }
      const formatted = formatValidationErrors(fieldErrors)

      expect(formatted.username).toBe('Username is required, Username too short')
      expect(formatted.email).toBe('Invalid email format')
    })

    it('should handle string errors', () => {
      const fieldErrors = {
        username: 'Username is required'
      }
      const formatted = formatValidationErrors(fieldErrors)

      expect(formatted.username).toBe('Username is required')
    })
  })

  describe('shouldRedirectOnError', () => {
    it('should redirect on authentication error', () => {
      const error = new AppError('Auth required', ERROR_TYPES.AUTHENTICATION)
      const redirect = shouldRedirectOnError(error)

      expect(redirect).toEqual({
        path: '/login',
        message: 'Please log in to continue'
      })
    })

    it('should redirect on authorization error', () => {
      const error = new AppError('Access denied', ERROR_TYPES.AUTHORIZATION, null, 403)
      const redirect = shouldRedirectOnError(error)

      expect(redirect).toEqual({
        path: '/dashboard',
        message: 'Access denied'
      })
    })

    it('should not redirect on other errors', () => {
      const error = new AppError('Validation error', ERROR_TYPES.VALIDATION)
      const redirect = shouldRedirectOnError(error)

      expect(redirect).toBeNull()
    })
  })

  describe('getRetryConfig', () => {
    it('should allow retry for network errors', () => {
      const error = new AppError('Network error', ERROR_TYPES.NETWORK)
      const config = getRetryConfig(error)

      expect(config.shouldRetry).toBe(true)
      expect(config.maxRetries).toBe(3)
      expect(config.delay).toBe(1000)
    })

    it('should allow retry for rate limit errors', () => {
      const error = new AppError('Rate limit', ERROR_TYPES.RATE_LIMIT)
      const config = getRetryConfig(error)

      expect(config.shouldRetry).toBe(true)
      expect(config.maxRetries).toBe(2)
      expect(config.delay).toBe(5000)
    })

    it('should not allow retry for validation errors', () => {
      const error = new AppError('Validation error', ERROR_TYPES.VALIDATION)
      const config = getRetryConfig(error)

      expect(config.shouldRetry).toBe(false)
      expect(config.maxRetries).toBe(0)
    })
  })

  describe('logError', () => {
    let consoleSpy

    beforeEach(() => {
      consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {})
    })

    afterEach(() => {
      consoleSpy.mockRestore()
    })

    it('should log error in development', () => {
      const originalEnv = process.env.NODE_ENV
      process.env.NODE_ENV = 'development'

      const error = new AppError('Test error')
      const context = { component: 'TestComponent' }

      logError(error, context)

      expect(consoleSpy).toHaveBeenCalledWith('Application Error:', expect.objectContaining({
        message: 'Test error',
        context
      }))

      process.env.NODE_ENV = originalEnv
    })
  })

  describe('createErrorHandler', () => {
    it('should create error handler with context', () => {
      const context = { component: 'TestComponent' }
      const handler = createErrorHandler(context)

      expect(typeof handler).toBe('function')

      const error = new Error('Test error')
      const result = handler(error)

      expect(result).toBeInstanceOf(AppError)
    })

    it('should handle AppError instances', () => {
      const handler = createErrorHandler()
      const appError = new AppError('Test error', ERROR_TYPES.VALIDATION)

      const result = handler(appError)

      expect(result).toBe(appError)
    })
  })
})
