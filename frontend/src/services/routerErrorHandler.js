/**
 * Router Error Handler Service
 * Handles router-level errors including missing components, navigation failures, and route errors
 */

import { AppError, ERROR_TYPES } from '@/utils/errorHandler'
import errorHandler from '@/services/errorHandler'

class RouterErrorHandlerService {
  constructor() {
    this.router = null
    this.store = null
    this.errorCount = 0
    this.maxErrors = 5
    this.errorResetTime = 60000 // 1 minute
    this.lastErrorTime = null
    this.fallbackRoutes = new Map()
    this.isInitialized = false
  }

  /**
   * Initialize the router error handler
   */
  initialize(router, store) {
    if (this.isInitialized) return

    this.router = router
    this.store = store
    this.setupErrorHandlers()
    this.setupFallbackRoutes()
    this.isInitialized = true

    console.log('Router error handler initialized')
  }

  /**
   * Setup router error handlers
   */
  setupErrorHandlers() {
    if (!this.router) return

    // Handle router errors (component loading failures, etc.)
    this.router.onError((error) => {
      this.handleRouterError(error)
    })

    // Enhanced navigation guard with error handling
    this.router.beforeEach(async (to, from, next) => {
      try {
        // Check if we're in an error loop
        if (this.isInErrorLoop()) {
          console.warn('Router error loop detected, redirecting to safe route')
          this.redirectToSafeRoute()
          return
        }

        // Validate route exists
        if (!this.validateRoute(to)) {
          const error = new AppError(
            `Route not found: ${to.path}`,
            ERROR_TYPES.NOT_FOUND,
            { route: to.path, from: from.path },
            404
          )
          this.handleNavigationError(error, to, from)
          return
        }

        next()
      } catch (error) {
        console.error('Navigation guard error:', error)
        this.handleNavigationError(error, to, from)
      }
    })

    // Handle navigation failures
    this.router.afterEach((to, from, failure) => {
      if (failure) {
        this.handleNavigationFailure(failure, to, from)
      } else {
        // Reset error count on successful navigation
        this.resetErrorCount()
      }
    })
  }

  /**
   * Setup fallback routes for different error scenarios
   */
  setupFallbackRoutes() {
    this.fallbackRoutes.set('component-load-error', '/error?type=component')
    this.fallbackRoutes.set('not-found', '/error?type=404')
    this.fallbackRoutes.set('permission-denied', '/dashboard')
    this.fallbackRoutes.set('authentication-required', '/login')
    this.fallbackRoutes.set('network-error', '/error?type=network')
    this.fallbackRoutes.set('generic-error', '/error?type=generic')
  }

  /**
   * Handle router-level errors
   */
  handleRouterError(error) {
    console.error('Router error occurred:', error)

    this.incrementErrorCount()

    let errorType = ERROR_TYPES.INTERNAL
    let fallbackRoute = 'generic-error'

    // Analyze error type
    if (error.message && error.message.includes("Can't resolve")) {
      errorType = ERROR_TYPES.NOT_FOUND
      fallbackRoute = 'component-load-error'
    } else if (error.message && error.message.includes('Loading chunk')) {
      errorType = ERROR_TYPES.NETWORK
      fallbackRoute = 'network-error'
    } else if (error.message && error.message.includes('Navigation cancelled')) {
      // Don't handle navigation cancellations as errors
      return
    }

    // Create structured error
    const structuredError = new AppError(
      error.message || 'Router error occurred',
      errorType,
      {
        originalError: error.message,
        stack: error.stack,
        route: this.router.currentRoute.value.path,
        timestamp: new Date().toISOString()
      },
      500
    )

    // Report to centralized error handler
    const errorInfo = errorHandler.createRouterError(error, this.router.currentRoute.value)
    errorHandler.handleError(errorInfo)

    // Handle component loading errors specifically
    if (fallbackRoute === 'component-load-error') {
      this.handleComponentLoadError(structuredError)
    } else {
      this.redirectToFallback(fallbackRoute, structuredError)
    }
  }

  /**
   * Handle component loading errors with retry mechanism
   */
  async handleComponentLoadError(error) {
    console.warn('Component loading failed, attempting recovery...')

    // Try to load a fallback error component
    try {
      const ErrorBoundary = await import('@/components/common/ErrorBoundary.vue')
      
      // Create a temporary route with the error boundary
      const errorRoute = {
        path: this.router.currentRoute.value.path,
        component: ErrorBoundary.default,
        props: {
          fallbackMessage: 'Failed to load page component. Please try refreshing.',
          showDetails: process.env.NODE_ENV === 'development',
          onRetry: () => {
            // Retry by reloading the current route
            window.location.reload()
          }
        }
      }

      // Show error in current location
      this.showInlineError(error)

    } catch (fallbackError) {
      console.error('Failed to load error boundary, using basic fallback:', fallbackError)
      this.showBasicErrorFallback(error)
    }
  }

  /**
   * Handle navigation errors
   */
  handleNavigationError(error, to, from) {
    console.error('Navigation error:', error, { to: to.path, from: from.path })

    this.incrementErrorCount()

    // Create structured error
    const structuredError = error instanceof AppError ? error : new AppError(
      error.message || 'Navigation failed',
      ERROR_TYPES.INTERNAL,
      { to: to.path, from: from.path, originalError: error },
      500
    )

    // Report error
    const errorInfo = errorHandler.createRouterError(error, to)
    errorHandler.handleError(errorInfo)

    // Determine appropriate fallback
    let fallbackRoute = 'generic-error'

    if (structuredError.type === ERROR_TYPES.AUTHENTICATION) {
      fallbackRoute = 'authentication-required'
    } else if (structuredError.type === ERROR_TYPES.AUTHORIZATION) {
      fallbackRoute = 'permission-denied'
    } else if (structuredError.type === ERROR_TYPES.NOT_FOUND) {
      fallbackRoute = 'not-found'
    }

    this.redirectToFallback(fallbackRoute, structuredError)
  }

  /**
   * Handle navigation failures
   */
  handleNavigationFailure(failure, to, from) {
    console.warn('Navigation failure:', failure, { to: to.path, from: from.path })

    // Don't treat all navigation failures as errors
    if (failure.type === 4) { // NavigationFailureType.cancelled
      return // User cancelled navigation, this is normal
    }

    if (failure.type === 8) { // NavigationFailureType.duplicated
      return // Duplicate navigation, this is normal
    }

    // Handle other navigation failures
    const error = new AppError(
      `Navigation failed: ${failure.message || 'Unknown failure'}`,
      ERROR_TYPES.INTERNAL,
      { failure, to: to.path, from: from.path },
      500
    )

    this.handleNavigationError(error, to, from)
  }

  /**
   * Validate if a route exists and is accessible
   */
  validateRoute(route) {
    // Check if route exists in router
    const matched = this.router.resolve(route.path)
    return matched.matched.length > 0
  }

  /**
   * Check if we're in an error loop
   */
  isInErrorLoop() {
    const now = Date.now()
    
    // Reset error count if enough time has passed
    if (this.lastErrorTime && (now - this.lastErrorTime) > this.errorResetTime) {
      this.resetErrorCount()
    }

    return this.errorCount >= this.maxErrors
  }

  /**
   * Increment error count
   */
  incrementErrorCount() {
    this.errorCount++
    this.lastErrorTime = Date.now()
  }

  /**
   * Reset error count
   */
  resetErrorCount() {
    this.errorCount = 0
    this.lastErrorTime = null
  }

  /**
   * Redirect to a safe route when in error loop
   */
  redirectToSafeRoute() {
    // Try to go to dashboard, if that fails, go to login
    try {
      this.router.replace('/dashboard')
    } catch (error) {
      try {
        this.router.replace('/login')
      } catch (loginError) {
        // Last resort: reload the page
        window.location.href = '/'
      }
    }
  }

  /**
   * Redirect to fallback route
   */
  redirectToFallback(fallbackType, error) {
    const fallbackPath = this.fallbackRoutes.get(fallbackType)
    
    if (!fallbackPath) {
      console.error('No fallback route defined for:', fallbackType)
      this.showBasicErrorFallback(error)
      return
    }

    try {
      // Add error information to query params
      const errorQuery = {
        message: encodeURIComponent(error.message),
        type: error.type,
        timestamp: error.timestamp
      }

      const separator = fallbackPath.includes('?') ? '&' : '?'
      const fullPath = `${fallbackPath}${separator}${new URLSearchParams(errorQuery).toString()}`

      this.router.replace(fullPath)
    } catch (redirectError) {
      console.error('Failed to redirect to fallback route:', redirectError)
      this.showBasicErrorFallback(error)
    }
  }

  /**
   * Show inline error in current location
   */
  showInlineError(error) {
    // Use store to show error state
    if (this.store) {
      this.store.commit('SET_ROUTER_ERROR', {
        hasError: true,
        error: error,
        timestamp: new Date().toISOString()
      })
    }

    // Show toast notification
    if (this.store) {
      this.store.dispatch('showErrorToast', error.getUserFriendlyMessage())
    }
  }

  /**
   * Show basic error fallback when all else fails
   */
  showBasicErrorFallback(error) {
    // Create a basic error display
    const errorHtml = `
      <div style="display: flex; align-items: center; justify-content: center; min-height: 100vh; padding: 2rem; background: #f8fafc; font-family: system-ui, -apple-system, sans-serif;">
        <div style="max-width: 500px; text-align: center; background: white; border-radius: 0.5rem; padding: 3rem 2rem; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);">
          <div style="width: 4rem; height: 4rem; margin: 0 auto 2rem; color: #ef4444;">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
            </svg>
          </div>
          <h1 style="font-size: 1.5rem; font-weight: 700; color: #111827; margin-bottom: 1rem;">Application Error</h1>
          <p style="color: #6b7280; margin-bottom: 2rem; line-height: 1.6;">${error.getUserFriendlyMessage()}</p>
          <button onclick="window.location.reload()" style="background-color: #3b82f6; color: white; border: none; padding: 0.75rem 1.5rem; border-radius: 0.375rem; font-weight: 500; cursor: pointer; margin-right: 1rem;">Refresh Page</button>
          <button onclick="window.location.href='/'" style="background-color: white; color: #374151; border: 1px solid #d1d5db; padding: 0.75rem 1.5rem; border-radius: 0.375rem; font-weight: 500; cursor: pointer;">Go Home</button>
        </div>
      </div>
    `

    document.body.innerHTML = errorHtml
  }

  /**
   * Create a fallback component for failed component loads
   */
  createFallbackComponent(error) {
    return {
      template: `
        <div class="component-load-error">
          <div class="error-content">
            <h3>Component Failed to Load</h3>
            <p>{{ error.getUserFriendlyMessage() }}</p>
            <button @click="retry">Try Again</button>
            <button @click="refresh">Refresh Page</button>
          </div>
        </div>
      `,
      data() {
        return { error }
      },
      methods: {
        retry() {
          this.$router.go(0)
        },
        refresh() {
          window.location.reload()
        }
      }
    }
  }

  /**
   * Get error statistics for monitoring
   */
  getErrorStats() {
    return {
      errorCount: this.errorCount,
      lastErrorTime: this.lastErrorTime,
      isInErrorLoop: this.isInErrorLoop(),
      recentErrors: errorHandler.getRecentErrors(5)
    }
  }
}

// Create singleton instance
const routerErrorHandler = new RouterErrorHandlerService()

export default routerErrorHandler