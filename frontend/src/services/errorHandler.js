/**
 * Centralized error handling service
 */
class ErrorHandlerService {
  constructor() {
    this.errorQueue = []
    this.maxQueueSize = 50
    this.isInitialized = false
  }

  /**
   * Initialize the error handler service
   */
  initialize() {
    if (this.isInitialized) return

    // Global error handler for unhandled JavaScript errors
    window.addEventListener('error', (event) => {
      this.handleError({
        type: 'javascript',
        error: event.error,
        message: event.message,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        timestamp: new Date().toISOString()
      })
    })

    // Global handler for unhandled promise rejections
    window.addEventListener('unhandledrejection', (event) => {
      this.handleError({
        type: 'promise',
        error: event.reason,
        message: event.reason?.message || 'Unhandled promise rejection',
        timestamp: new Date().toISOString()
      })
      event.preventDefault()
    })

    this.isInitialized = true
  }

  /**
   * Handle different types of errors
   * @param {Object} errorInfo - Error information object
   */
  handleError(errorInfo) {
    // Add to error queue
    this.addToQueue(errorInfo)

    // Log to console in development
    if (process.env.NODE_ENV === 'development') {
      console.error('Error handled by ErrorHandlerService:', errorInfo)
    }

    // Handle specific error types
    switch (errorInfo.type) {
    case 'component':
      this.handleComponentError(errorInfo)
      break
    case 'router':
      this.handleRouterError(errorInfo)
      break
    case 'api':
      this.handleApiError(errorInfo)
      break
    case 'javascript':
      this.handleJavaScriptError(errorInfo)
      break
    case 'promise':
      this.handlePromiseError(errorInfo)
      break
    default:
      this.handleGenericError(errorInfo)
    }
  }

  /**
   * Handle component-specific errors
   */
  handleComponentError(errorInfo) {
    const message = 'A component failed to load. Please refresh the page.'
    this.showUserNotification(message, 'error')
  }

  /**
   * Handle router-specific errors
   */
  handleRouterError(errorInfo) {
    const message = 'Failed to navigate to the requested page.'
    this.showUserNotification(message, 'error')
  }

  /**
   * Handle API-related errors
   */
  handleApiError(errorInfo) {
    let message = 'A network error occurred.'

    if (errorInfo.status === 401) {
      message = 'Your session has expired. Please log in again.'
    } else if (errorInfo.status === 403) {
      message = 'You do not have permission to perform this action.'
    } else if (errorInfo.status === 404) {
      message = 'The requested resource was not found.'
    } else if (errorInfo.status >= 500) {
      message = 'A server error occurred. Please try again later.'
    }

    this.showUserNotification(message, 'error')
  }

  /**
   * Handle JavaScript runtime errors
   */
  handleJavaScriptError(errorInfo) {
    const message = 'An unexpected error occurred.'
    this.showUserNotification(message, 'error')
  }

  /**
   * Handle promise rejection errors
   */
  handlePromiseError(errorInfo) {
    const message = 'A processing error occurred.'
    this.showUserNotification(message, 'error')
  }

  /**
   * Handle generic errors
   */
  handleGenericError(errorInfo) {
    const message = 'An error occurred. Please try again.'
    this.showUserNotification(message, 'error')
  }

  /**
   * Add error to queue for potential reporting
   */
  addToQueue(errorInfo) {
    this.errorQueue.push(errorInfo)

    // Keep queue size manageable
    if (this.errorQueue.length > this.maxQueueSize) {
      this.errorQueue.shift()
    }
  }

  /**
   * Show notification to user
   */
  showUserNotification(message, type = 'error') {
    // Use global toast function if available
    if (window.showToast && typeof window.showToast === 'function') {
      window.showToast(message, type)
    } else {
      // Fallback to console log
      console.error('Error notification:', message)
    }
  }

  /**
   * Get recent errors for debugging
   */
  getRecentErrors(limit = 10) {
    return this.errorQueue.slice(-limit)
  }

  /**
   * Clear error queue
   */
  clearErrors() {
    this.errorQueue = []
  }

  /**
   * Create error info object for component errors
   */
  createComponentError(error, component, info) {
    return {
      type: 'component',
      error,
      component: component?.$options?.name || 'Unknown',
      message: error?.message || 'Component error',
      stack: error?.stack,
      info,
      timestamp: new Date().toISOString()
    }
  }

  /**
   * Create error info object for router errors
   */
  createRouterError(error, route) {
    return {
      type: 'router',
      error,
      route: route?.path || 'Unknown',
      message: error?.message || 'Router error',
      stack: error?.stack,
      timestamp: new Date().toISOString()
    }
  }

  /**
   * Create error info object for API errors
   */
  createApiError(error, request) {
    return {
      type: 'api',
      error,
      url: request?.url || 'Unknown',
      method: request?.method || 'Unknown',
      status: error?.response?.status,
      message: error?.message || 'API error',
      timestamp: new Date().toISOString()
    }
  }
}

// Create singleton instance
const errorHandler = new ErrorHandlerService()

export default errorHandler
