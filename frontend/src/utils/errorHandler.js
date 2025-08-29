/**
 * Enhanced error handling utilities for user management system
 */

// Error types that match backend error types
export const ERROR_TYPES = {
  VALIDATION: 'validation',
  AUTHENTICATION: 'authentication',
  AUTHORIZATION: 'authorization',
  NOT_FOUND: 'not_found',
  CONFLICT: 'conflict',
  INTERNAL: 'internal',
  RATE_LIMIT: 'rate_limit',
  NETWORK: 'network'
}

// Permission-based error messages
export const PERMISSION_MESSAGES = {
  INSUFFICIENT_PERMISSIONS: 'You do not have sufficient permissions to perform this action.',
  ADMIN_REQUIRED: 'Administrator privileges are required for this action.',
  ORGANIZATION_OWNER_REQUIRED: 'Organization owner privileges are required for this action.',
  ORGANIZATION_ADMIN_REQUIRED: 'Organization administrator privileges are required for this action.',
  REPOSITORY_ACCESS_DENIED: 'You do not have access to this repository.',
  USER_MANAGEMENT_DENIED: 'You do not have permission to manage users.',
  ORGANIZATION_MANAGEMENT_DENIED: 'You do not have permission to manage this organization.'
}

// User-friendly error messages
export const USER_FRIENDLY_MESSAGES = {
  [ERROR_TYPES.NETWORK]: 'Unable to connect to the server. Please check your internet connection and try again.',
  [ERROR_TYPES.INTERNAL]: 'An unexpected error occurred. Please try again later.',
  [ERROR_TYPES.AUTHENTICATION]: 'Please log in to continue.',
  [ERROR_TYPES.AUTHORIZATION]: 'You do not have permission to perform this action.',
  [ERROR_TYPES.NOT_FOUND]: 'The requested resource was not found.',
  [ERROR_TYPES.CONFLICT]: 'This action conflicts with existing data.',
  [ERROR_TYPES.RATE_LIMIT]: 'Too many requests. Please wait a moment before trying again.'
}

/**
 * Enhanced error class for application errors
 */
export class AppError extends Error {
  constructor(message, type = ERROR_TYPES.INTERNAL, details = null, statusCode = 500) {
    super(message)
    this.name = 'AppError'
    this.type = type
    this.details = details
    this.statusCode = statusCode
    this.timestamp = new Date().toISOString()
  }

  /**
   * Get user-friendly error message
   */
  getUserFriendlyMessage() {
    return USER_FRIENDLY_MESSAGES[this.type] || this.message
  }

  /**
   * Check if error is permission-related
   */
  isPermissionError() {
    return this.type === ERROR_TYPES.AUTHORIZATION || this.type === ERROR_TYPES.AUTHENTICATION
  }

  /**
   * Check if error is validation-related
   */
  isValidationError() {
    return this.type === ERROR_TYPES.VALIDATION
  }

  /**
   * Get validation errors for specific fields
   */
  getFieldErrors() {
    if (this.isValidationError() && this.details && this.details.fields) {
      return this.details.fields
    }
    return {}
  }
}

/**
 * Parse error response from API
 */
export function parseApiError(error) {
  // Network error
  if (!error.response) {
    return new AppError(
      'Network error occurred',
      ERROR_TYPES.NETWORK,
      null,
      0
    )
  }

  const { status, data } = error.response

  // Parse structured error response
  if (data && typeof data === 'object') {
    const { error: message, type, details } = data
    return new AppError(
      message || 'An error occurred',
      type || getErrorTypeFromStatus(status),
      details,
      status
    )
  }

  // Fallback for non-structured responses
  return new AppError(
    getDefaultMessageForStatus(status),
    getErrorTypeFromStatus(status),
    null,
    status
  )
}

/**
 * Get error type from HTTP status code
 */
function getErrorTypeFromStatus(status) {
  switch (status) {
  case 400:
    return ERROR_TYPES.VALIDATION
  case 401:
    return ERROR_TYPES.AUTHENTICATION
  case 403:
    return ERROR_TYPES.AUTHORIZATION
  case 404:
    return ERROR_TYPES.NOT_FOUND
  case 409:
    return ERROR_TYPES.CONFLICT
  case 429:
    return ERROR_TYPES.RATE_LIMIT
  case 500:
  case 502:
  case 503:
  case 504:
    return ERROR_TYPES.INTERNAL
  default:
    return ERROR_TYPES.INTERNAL
  }
}

/**
 * Get default error message for HTTP status code
 */
function getDefaultMessageForStatus(status) {
  switch (status) {
  case 400:
    return 'Invalid request data'
  case 401:
    return 'Authentication required'
  case 403:
    return 'Access denied'
  case 404:
    return 'Resource not found'
  case 409:
    return 'Resource conflict'
  case 429:
    return 'Too many requests'
  case 500:
    return 'Internal server error'
  case 502:
    return 'Bad gateway'
  case 503:
    return 'Service unavailable'
  case 504:
    return 'Gateway timeout'
  default:
    return 'An unexpected error occurred'
  }
}

/**
 * Get permission-specific error message
 */
export function getPermissionErrorMessage(action, resource, userRole = null) {
  const key = `${action.toUpperCase()}_${resource.toUpperCase()}_DENIED`

  if (PERMISSION_MESSAGES[key]) {
    return PERMISSION_MESSAGES[key]
  }

  // Fallback messages based on action and resource
  if (action === 'manage' && resource === 'users') {
    return PERMISSION_MESSAGES.USER_MANAGEMENT_DENIED
  }

  if (action === 'manage' && resource === 'organization') {
    return PERMISSION_MESSAGES.ORGANIZATION_MANAGEMENT_DENIED
  }

  if (action === 'access' && resource === 'repository') {
    return PERMISSION_MESSAGES.REPOSITORY_ACCESS_DENIED
  }

  return PERMISSION_MESSAGES.INSUFFICIENT_PERMISSIONS
}

/**
 * Format validation errors for display
 */
export function formatValidationErrors(fieldErrors) {
  const formatted = {}

  for (const [field, errors] of Object.entries(fieldErrors)) {
    formatted[field] = Array.isArray(errors) ? errors.join(', ') : errors
  }

  return formatted
}

/**
 * Check if user should be redirected based on error
 */
export function shouldRedirectOnError(error) {
  if (error.type === ERROR_TYPES.AUTHENTICATION) {
    return { path: '/login', message: 'Please log in to continue' }
  }

  if (error.type === ERROR_TYPES.AUTHORIZATION && error.statusCode === 403) {
    return { path: '/dashboard', message: 'Access denied' }
  }

  return null
}

/**
 * Get retry configuration for different error types
 */
export function getRetryConfig(error) {
  switch (error.type) {
  case ERROR_TYPES.NETWORK:
    return { shouldRetry: true, maxRetries: 3, delay: 1000 }
  case ERROR_TYPES.RATE_LIMIT:
    return { shouldRetry: true, maxRetries: 2, delay: 5000 }
  case ERROR_TYPES.INTERNAL:
    return { shouldRetry: true, maxRetries: 1, delay: 2000 }
  default:
    return { shouldRetry: false, maxRetries: 0, delay: 0 }
  }
}

/**
 * Log error for debugging and monitoring
 */
export function logError(error, context = {}) {
  const errorInfo = {
    message: error.message,
    type: error.type || 'unknown',
    statusCode: error.statusCode,
    timestamp: error.timestamp || new Date().toISOString(),
    context,
    stack: error.stack
  }

  // In development, log to console
  if (process.env.NODE_ENV === 'development') {
    console.error('Application Error:', errorInfo)
  }

  // In production, send to error tracking service
  if (process.env.NODE_ENV === 'production') {
    // TODO: Integrate with error tracking service (e.g., Sentry)
    // errorTrackingService.captureError(errorInfo)
  }
}

/**
 * Create error handler for async operations
 */
export function createErrorHandler(context = {}) {
  return (error) => {
    const appError = error instanceof AppError ? error : parseApiError(error)
    logError(appError, context)
    return appError
  }
}

export default {
  AppError,
  ERROR_TYPES,
  PERMISSION_MESSAGES,
  USER_FRIENDLY_MESSAGES,
  parseApiError,
  getPermissionErrorMessage,
  formatValidationErrors,
  shouldRedirectOnError,
  getRetryConfig,
  logError,
  createErrorHandler
}
