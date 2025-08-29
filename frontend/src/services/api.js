import axios from 'axios'
import store from '@/store'
import router from '@/router'
import { AppError, ERROR_TYPES, parseApiError } from '@/utils/errorHandler'
import errorHandler from '@/services/errorHandler'

// Use relative URLs in production (when served through nginx proxy)
// Use explicit backend URL in development
const API_BASE_URL = process.env.NODE_ENV === 'production'
  ? '' // Relative URLs - nginx will proxy to backend
  : (process.env.VUE_APP_API_BASE_URL || 'http://localhost:8080')

// Network status tracking
let isOnline = navigator.onLine
let networkRetryCount = 0
const MAX_NETWORK_RETRIES = 3
const RETRY_DELAYS = [1000, 2000, 4000] // Progressive delays

// Offline detection
window.addEventListener('online', () => {
  isOnline = true
  networkRetryCount = 0
  console.log('Network connection restored')
  if (store) {
    store.dispatch('showSuccessToast', 'Connection restored')
    store.commit('SET_NETWORK_STATUS', true)
  }
})

window.addEventListener('offline', () => {
  isOnline = false
  console.log('Network connection lost')
  if (store) {
    store.dispatch('showWarningToast', 'Connection lost. Some features may not work.')
    store.commit('SET_NETWORK_STATUS', false)
  }
})

// Request queue for offline scenarios
const requestQueue = []
const MAX_QUEUE_SIZE = 50

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json'
  },
  withCredentials: true
})

// Retry configuration for different request types
const getRetryConfig = (config) => {
  // Don't retry certain operations
  if (config.method === 'post' && config.url.includes('/auth/')) {
    return { shouldRetry: false, maxRetries: 0 }
  }

  // Different retry strategies based on request type
  if (config.method === 'get') {
    return { shouldRetry: true, maxRetries: 3, delays: [500, 1000, 2000] }
  }

  if (config.method === 'post' || config.method === 'put') {
    return { shouldRetry: true, maxRetries: 2, delays: [1000, 2000] }
  }

  return { shouldRetry: true, maxRetries: 1, delays: [1000] }
}

// Enhanced retry mechanism
const retryRequest = async (config, retryCount = 0) => {
  const retryConfig = getRetryConfig(config)
  
  if (!retryConfig.shouldRetry || retryCount >= retryConfig.maxRetries) {
    throw new AppError(
      'Maximum retry attempts reached',
      ERROR_TYPES.NETWORK,
      { retryCount, maxRetries: retryConfig.maxRetries },
      0
    )
  }

  const delay = retryConfig.delays[retryCount] || retryConfig.delays[retryConfig.delays.length - 1]
  
  console.log(`Retrying request ${config.method?.toUpperCase()} ${config.url} (attempt ${retryCount + 1}/${retryConfig.maxRetries}) after ${delay}ms`)

  await new Promise(resolve => setTimeout(resolve, delay))

  try {
    return await api(config)
  } catch (error) {
    if (shouldRetryError(error)) {
      return retryRequest(config, retryCount + 1)
    }
    throw error
  }
}

// Determine if an error should trigger a retry
const shouldRetryError = (error) => {
  // Network errors
  if (!error.response) {
    return true
  }

  // Server errors (5xx)
  if (error.response.status >= 500) {
    return true
  }

  // Rate limiting (429)
  if (error.response.status === 429) {
    return true
  }

  // Timeout errors
  if (error.code === 'ECONNABORTED') {
    return true
  }

  return false
}

// Queue request for when network comes back online
const queueRequest = (config) => {
  if (requestQueue.length >= MAX_QUEUE_SIZE) {
    requestQueue.shift() // Remove oldest request
  }

  requestQueue.push({
    config,
    timestamp: Date.now()
  })

  console.log(`Request queued for when network is restored: ${config.method?.toUpperCase()} ${config.url}`)
}

// Process queued requests when network is restored
const processQueuedRequests = async () => {
  if (!isOnline || requestQueue.length === 0) return

  console.log(`Processing ${requestQueue.length} queued requests`)

  const requests = [...requestQueue]
  requestQueue.length = 0 // Clear the queue

  for (const { config, timestamp } of requests) {
    // Skip requests that are too old (older than 5 minutes)
    if (Date.now() - timestamp > 300000) {
      console.log(`Skipping stale request: ${config.method?.toUpperCase()} ${config.url}`)
      continue
    }

    try {
      await api(config)
      console.log(`Successfully processed queued request: ${config.method?.toUpperCase()} ${config.url}`)
    } catch (error) {
      console.error(`Failed to process queued request: ${config.method?.toUpperCase()} ${config.url}`, error)
    }
  }
}

// Process queue when network comes back online
window.addEventListener('online', () => {
  setTimeout(processQueuedRequests, 1000) // Wait a bit for connection to stabilize
})

api.interceptors.request.use(
  config => {
    // Check network status
    if (!isOnline) {
      // For GET requests, we can queue them
      if (config.method === 'get') {
        queueRequest(config)
        return Promise.reject(new AppError(
          'No internet connection. Request has been queued.',
          ERROR_TYPES.NETWORK,
          { queued: true },
          0
        ))
      } else {
        // For other requests, reject immediately
        return Promise.reject(new AppError(
          'No internet connection. Please check your network and try again.',
          ERROR_TYPES.NETWORK,
          { queued: false },
          0
        ))
      }
    }

    // Add authentication token if available
    const token = store.state.token || localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }

    // Add request metadata for performance tracking and retry logic
    config.metadata = { 
      startTime: new Date(),
      retryCount: config.metadata?.retryCount || 0,
      originalConfig: config.metadata?.originalConfig || { ...config }
    }

    // Add request ID for tracking
    config.headers['X-Request-ID'] = config.headers['X-Request-ID'] || `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

    // Log request in development
    if (process.env.NODE_ENV === 'development') {
      console.log(`🚀 API Request: ${config.method?.toUpperCase()} ${config.url}`, {
        headers: config.headers,
        data: config.data,
        retryCount: config.metadata.retryCount
      })
    }

    return config
  },
  error => {
    console.error('❌ Request setup error:', error)
    
    // Report request setup error
    const errorInfo = errorHandler.createApiError(error, { phase: 'request-setup' })
    errorHandler.handleError(errorInfo)
    
    return Promise.reject(error)
  }
)

api.interceptors.response.use(
  response => {
    const duration = response.config.metadata ? new Date() - response.config.metadata.startTime : 0
    const retryCount = response.config.metadata?.retryCount || 0

    // Reset network retry count on successful response
    networkRetryCount = 0

    // Log successful response in development
    if (process.env.NODE_ENV === 'development') {
      console.log(`✅ API Response: ${response.config.method?.toUpperCase()} ${response.config.url} (${duration}ms)`, {
        status: response.status,
        data: response.data,
        retryCount
      })
    }

    // Track performance metrics
    if (duration > 5000) {
      console.warn(`Slow API response: ${response.config.method?.toUpperCase()} ${response.config.url} took ${duration}ms`)
    }

    return response
  },
  async error => {
    const duration = error.config?.metadata ? new Date() - error.config.metadata.startTime : 0
    const method = error.config?.method?.toUpperCase() || 'UNKNOWN'
    const url = error.config?.url || 'unknown'
    const retryCount = error.config?.metadata?.retryCount || 0

    // Log error in development
    if (process.env.NODE_ENV === 'development') {
      console.error(`❌ API Error: ${method} ${url} (${duration}ms)`, {
        status: error.response?.status,
        data: error.response?.data,
        message: error.message,
        retryCount
      })
    }

    // Create structured error
    const structuredError = parseApiError(error)

    // Report to centralized error handler
    const errorInfo = errorHandler.createApiError(error, {
      method,
      url,
      duration,
      retryCount
    })
    errorHandler.handleError(errorInfo)

    // Handle specific error types with enhanced logic
    
    // Authentication errors
    if (error.response?.status === 401) {
      // Avoid infinite loops by checking if we're already on login page
      const currentRoute = router.currentRoute.value
      if (currentRoute.name !== 'Login') {
        await store.dispatch('logout')
        store.dispatch('showErrorToast', 'Your session has expired. Please log in again.')
        router.push({
          name: 'Login',
          query: { redirect: currentRoute.fullPath }
        })
      }
      return Promise.reject(structuredError)
    }

    // Forbidden access
    if (error.response?.status === 403) {
      const message = error.response.data?.message || 'Access forbidden'
      store.dispatch('showErrorToast', message)
      return Promise.reject(structuredError)
    }

    // Rate limiting with retry after
    if (error.response?.status === 429) {
      const retryAfter = error.response.headers['retry-after']
      const retryAfterMs = retryAfter ? parseInt(retryAfter) * 1000 : 5000
      
      const message = retryAfter
        ? `Too many requests. Please try again in ${retryAfter} seconds.`
        : 'Too many requests. Please try again later.'
      
      store.dispatch('showWarningToast', message)

      // Auto-retry after the specified time for GET requests
      if (error.config.method === 'get' && retryCount < 2) {
        console.log(`Auto-retrying after rate limit: ${method} ${url} in ${retryAfterMs}ms`)
        
        await new Promise(resolve => setTimeout(resolve, retryAfterMs))
        
        const newConfig = {
          ...error.config,
          metadata: {
            ...error.config.metadata,
            retryCount: retryCount + 1
          }
        }
        
        try {
          return await api(newConfig)
        } catch (retryError) {
          return Promise.reject(parseApiError(retryError))
        }
      }
      
      return Promise.reject(structuredError)
    }

    // Server errors with retry logic
    if (error.response?.status >= 500) {
      const message = error.response.data?.message || 'Server error. Please try again later.'
      
      // Try to retry server errors
      if (shouldRetryError(error) && retryCount < getRetryConfig(error.config).maxRetries) {
        try {
          console.log(`Retrying server error: ${method} ${url}`)
          return await retryRequest(error.config, retryCount)
        } catch (retryError) {
          store.dispatch('showErrorToast', message)
          return Promise.reject(parseApiError(retryError))
        }
      } else {
        store.dispatch('showErrorToast', message)
        return Promise.reject(structuredError)
      }
    }

    // Network errors with enhanced handling
    if (!error.response && error.request) {
      networkRetryCount++
      
      // Check if it's a timeout
      if (error.code === 'ECONNABORTED') {
        const message = 'Request timed out. Please try again.'
        
        // Retry timeouts for GET requests
        if (error.config.method === 'get' && retryCount < 2) {
          try {
            console.log(`Retrying timeout: ${method} ${url}`)
            return await retryRequest(error.config, retryCount)
          } catch (retryError) {
            store.dispatch('showErrorToast', message)
            return Promise.reject(parseApiError(retryError))
          }
        } else {
          store.dispatch('showErrorToast', message)
          return Promise.reject(structuredError)
        }
      }

      // General network error
      const message = networkRetryCount <= MAX_NETWORK_RETRIES
        ? 'Network error. Retrying...'
        : 'Network error. Please check your connection and try again.'

      // Auto-retry network errors
      if (shouldRetryError(error) && networkRetryCount <= MAX_NETWORK_RETRIES) {
        try {
          console.log(`Retrying network error: ${method} ${url} (attempt ${networkRetryCount}/${MAX_NETWORK_RETRIES})`)
          
          const delay = RETRY_DELAYS[Math.min(networkRetryCount - 1, RETRY_DELAYS.length - 1)]
          await new Promise(resolve => setTimeout(resolve, delay))
          
          return await retryRequest(error.config, retryCount)
        } catch (retryError) {
          if (networkRetryCount >= MAX_NETWORK_RETRIES) {
            store.dispatch('showErrorToast', 'Network error. Please check your connection and try again.')
          }
          return Promise.reject(parseApiError(retryError))
        }
      } else {
        store.dispatch('showErrorToast', message)
        return Promise.reject(structuredError)
      }
    }

    // Client errors (4xx) - don't retry these
    if (error.response?.status >= 400 && error.response?.status < 500) {
      const message = error.response.data?.message || `Client error (${error.response.status})`
      
      // Don't show toast for validation errors - let components handle them
      if (error.response.status !== 422) {
        store.dispatch('showErrorToast', message)
      }
      
      return Promise.reject(structuredError)
    }

    // Unknown error
    console.error('Unknown API error:', error)
    store.dispatch('showErrorToast', 'An unexpected error occurred')
    return Promise.reject(structuredError)
  }
)

// Enhanced API utilities
export const getNetworkStatus = () => ({
  isOnline,
  networkRetryCount,
  queuedRequestsCount: requestQueue.length
})

export const clearRequestQueue = () => {
  requestQueue.length = 0
  console.log('Request queue cleared')
}

export const forceProcessQueue = () => {
  if (isOnline) {
    processQueuedRequests()
  } else {
    console.warn('Cannot process queue while offline')
  }
}

// Create API instance with retry capability
export const createApiWithRetry = (config = {}) => {
  const instance = axios.create({
    ...api.defaults,
    ...config
  })

  // Apply the same interceptors
  instance.interceptors.request.use(...api.interceptors.request.handlers[0])
  instance.interceptors.response.use(...api.interceptors.response.handlers[0])

  return instance
}

// Utility to check if a request can be retried
export const canRetryRequest = (error, retryCount = 0) => {
  if (!error.config) return false
  
  const retryConfig = getRetryConfig(error.config)
  return retryConfig.shouldRetry && retryCount < retryConfig.maxRetries && shouldRetryError(error)
}

// Manual retry function for components
export const retryApiRequest = async (originalConfig, maxRetries = 3) => {
  let lastError
  
  for (let i = 0; i < maxRetries; i++) {
    try {
      const config = {
        ...originalConfig,
        metadata: {
          ...originalConfig.metadata,
          retryCount: i
        }
      }
      
      return await api(config)
    } catch (error) {
      lastError = error
      
      if (!shouldRetryError(error) || i === maxRetries - 1) {
        break
      }
      
      const delay = RETRY_DELAYS[Math.min(i, RETRY_DELAYS.length - 1)]
      await new Promise(resolve => setTimeout(resolve, delay))
    }
  }
  
  throw lastError
}

export default api

// Enhanced error handler for backward compatibility
export const handleApiError = (error) => {
  // If it's already a structured error, return its info
  if (error instanceof AppError) {
    return {
      message: error.getUserFriendlyMessage(),
      status: error.statusCode,
      data: error.details,
      type: error.type
    }
  }

  // Parse the error using the enhanced parser
  const structuredError = parseApiError(error)
  
  return {
    message: structuredError.getUserFriendlyMessage(),
    status: structuredError.statusCode,
    data: structuredError.details,
    type: structuredError.type
  }
}

// Network status monitoring
export const startNetworkMonitoring = () => {
  // Check connection periodically
  const checkConnection = async () => {
    try {
      // Try to fetch a small resource to test connectivity
      await fetch('/favicon.ico', { 
        method: 'HEAD',
        cache: 'no-cache',
        mode: 'no-cors'
      })
      
      if (!isOnline) {
        isOnline = true
        console.log('Network connection detected')
        if (store) {
          store.commit('SET_NETWORK_STATUS', true)
          store.dispatch('showSuccessToast', 'Connection restored')
        }
        processQueuedRequests()
      }
    } catch (error) {
      if (isOnline) {
        isOnline = false
        console.log('Network connection lost')
        if (store) {
          store.commit('SET_NETWORK_STATUS', false)
          store.dispatch('showWarningToast', 'Connection lost')
        }
      }
    }
  }

  // Check every 30 seconds
  setInterval(checkConnection, 30000)
  
  // Initial check
  checkConnection()
}

// Initialize network monitoring
if (typeof window !== 'undefined') {
  startNetworkMonitoring()
}
