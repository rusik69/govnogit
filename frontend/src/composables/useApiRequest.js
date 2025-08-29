/**
 * Composable for handling API requests with enhanced error handling and retry logic
 */

import { ref, computed } from 'vue'
import { useStore } from 'vuex'
import api, { retryApiRequest, canRetryRequest } from '@/services/api'
import { useErrorHandler } from '@/composables/useErrorHandler'
import { AppError, ERROR_TYPES } from '@/utils/errorHandler'

export function useApiRequest() {
  const store = useStore()
  const { handleError } = useErrorHandler()

  const loading = ref(false)
  const error = ref(null)
  const data = ref(null)
  const retryCount = ref(0)
  const maxRetries = ref(3)

  // Computed properties
  const isLoading = computed(() => loading.value)
  const hasError = computed(() => !!error.value)
  const canRetry = computed(() => {
    return hasError.value && error.value && canRetryRequest(error.value, retryCount.value)
  })
  const isOnline = computed(() => store.getters.isOnline)

  // Reset state
  const reset = () => {
    loading.value = false
    error.value = null
    data.value = null
    retryCount.value = 0
  }

  // Execute API request with enhanced error handling
  const execute = async (requestConfig, options = {}) => {
    const {
      showErrorToast = true,
      showLoadingToast = false,
      retryOnFailure = true,
      customErrorHandler = null
    } = options

    // Check network status
    if (!isOnline.value) {
      const networkError = new AppError(
        'No internet connection',
        ERROR_TYPES.NETWORK,
        { offline: true },
        0
      )
      
      error.value = networkError
      
      if (showErrorToast) {
        store.dispatch('showErrorToast', 'No internet connection. Please check your network.')
      }
      
      return { success: false, error: networkError, data: null }
    }

    loading.value = true
    error.value = null

    if (showLoadingToast) {
      store.dispatch('showInfoToast', 'Loading...')
    }

    try {
      const response = await api(requestConfig)
      
      // Success
      data.value = response.data
      retryCount.value = 0
      
      return { success: true, error: null, data: response.data }
      
    } catch (err) {
      console.error('API request failed:', err)
      
      error.value = err
      
      // Handle error with custom handler if provided
      if (customErrorHandler) {
        try {
          const customResult = await customErrorHandler(err, retryCount.value)
          if (customResult && customResult.handled) {
            return customResult
          }
        } catch (customError) {
          console.error('Custom error handler failed:', customError)
        }
      }
      
      // Use composable error handler
      const errorInfo = handleError(err, { showToast: showErrorToast })
      
      return { success: false, error: errorInfo, data: null }
      
    } finally {
      loading.value = false
    }
  }

  // Retry the last failed request
  const retry = async (customConfig = null) => {
    if (!canRetry.value) {
      console.warn('Cannot retry request: no retryable error or max retries reached')
      return { success: false, error: new Error('Cannot retry request'), data: null }
    }

    retryCount.value++
    
    try {
      loading.value = true
      error.value = null
      
      // Use custom config or the original config from the error
      const configToRetry = customConfig || error.value.config
      
      if (!configToRetry) {
        throw new Error('No request configuration available for retry')
      }
      
      const response = await retryApiRequest(configToRetry, maxRetries.value - retryCount.value)
      
      // Success
      data.value = response.data
      error.value = null
      
      store.dispatch('showSuccessToast', 'Request succeeded after retry')
      
      return { success: true, error: null, data: response.data }
      
    } catch (retryError) {
      console.error('Retry failed:', retryError)
      
      error.value = retryError
      
      const errorInfo = handleError(retryError, { 
        showToast: true,
        context: { retryAttempt: retryCount.value }
      })
      
      return { success: false, error: errorInfo, data: null }
      
    } finally {
      loading.value = false
    }
  }

  // Execute request with automatic retry on failure
  const executeWithRetry = async (requestConfig, options = {}) => {
    const result = await execute(requestConfig, options)
    
    if (!result.success && options.retryOnFailure !== false && canRetry.value) {
      console.log('Auto-retrying failed request...')
      return await retry()
    }
    
    return result
  }

  // Execute multiple requests in parallel
  const executeParallel = async (requests, options = {}) => {
    const {
      showErrorToast = true,
      failFast = false,
      maxConcurrent = 5
    } = options

    loading.value = true
    error.value = null

    try {
      // Limit concurrent requests
      const chunks = []
      for (let i = 0; i < requests.length; i += maxConcurrent) {
        chunks.push(requests.slice(i, i + maxConcurrent))
      }

      const results = []
      
      for (const chunk of chunks) {
        const chunkPromises = chunk.map(async (request) => {
          try {
            const response = await api(request.config)
            return { 
              success: true, 
              error: null, 
              data: response.data,
              id: request.id || request.config.url
            }
          } catch (err) {
            const errorInfo = handleError(err, { showToast: false })
            
            if (failFast) {
              throw errorInfo
            }
            
            return { 
              success: false, 
              error: errorInfo, 
              data: null,
              id: request.id || request.config.url
            }
          }
        })

        const chunkResults = await Promise.all(chunkPromises)
        results.push(...chunkResults)
      }

      const errors = results.filter(r => !r.success)
      
      if (errors.length > 0 && showErrorToast) {
        const errorCount = errors.length
        const totalCount = results.length
        store.dispatch('showWarningToast', `${errorCount} of ${totalCount} requests failed`)
      }

      data.value = results
      
      return { 
        success: errors.length === 0, 
        results, 
        errors: errors.length,
        total: results.length
      }
      
    } catch (err) {
      error.value = err
      
      if (showErrorToast) {
        handleError(err, { showToast: true })
      }
      
      return { success: false, error: err, results: [], errors: 1, total: requests.length }
      
    } finally {
      loading.value = false
    }
  }

  // Create a request function with predefined config
  const createRequest = (baseConfig) => {
    return (additionalConfig = {}, options = {}) => {
      const mergedConfig = { ...baseConfig, ...additionalConfig }
      return execute(mergedConfig, options)
    }
  }

  // Abort controller for cancelling requests
  const abortController = ref(null)
  
  const executeWithAbort = async (requestConfig, options = {}) => {
    // Cancel previous request if still running
    if (abortController.value) {
      abortController.value.abort()
    }
    
    abortController.value = new AbortController()
    
    const configWithAbort = {
      ...requestConfig,
      signal: abortController.value.signal
    }
    
    try {
      return await execute(configWithAbort, options)
    } catch (err) {
      if (err.name === 'AbortError') {
        console.log('Request was cancelled')
        return { success: false, error: null, data: null, cancelled: true }
      }
      throw err
    }
  }

  const cancel = () => {
    if (abortController.value) {
      abortController.value.abort()
      abortController.value = null
      loading.value = false
    }
  }

  return {
    // State
    loading: isLoading,
    error: computed(() => error.value),
    data: computed(() => data.value),
    retryCount: computed(() => retryCount.value),
    canRetry,
    isOnline,
    
    // Methods
    execute,
    executeWithRetry,
    executeParallel,
    executeWithAbort,
    retry,
    reset,
    cancel,
    createRequest,
    
    // Configuration
    setMaxRetries: (max) => { maxRetries.value = max }
  }
}

// Specialized composables for common patterns
export function useApiGet(url, options = {}) {
  const { execute, ...rest } = useApiRequest()
  
  const get = (params = {}, requestOptions = {}) => {
    const config = {
      method: 'GET',
      url,
      params,
      ...options
    }
    
    return execute(config, requestOptions)
  }
  
  return { get, ...rest }
}

export function useApiPost(url, options = {}) {
  const { execute, ...rest } = useApiRequest()
  
  const post = (data = {}, requestOptions = {}) => {
    const config = {
      method: 'POST',
      url,
      data,
      ...options
    }
    
    return execute(config, requestOptions)
  }
  
  return { post, ...rest }
}

export function useApiPut(url, options = {}) {
  const { execute, ...rest } = useApiRequest()
  
  const put = (data = {}, requestOptions = {}) => {
    const config = {
      method: 'PUT',
      url,
      data,
      ...options
    }
    
    return execute(config, requestOptions)
  }
  
  return { put, ...rest }
}

export function useApiDelete(url, options = {}) {
  const { execute, ...rest } = useApiRequest()
  
  const del = (requestOptions = {}) => {
    const config = {
      method: 'DELETE',
      url,
      ...options
    }
    
    return execute(config, requestOptions)
  }
  
  return { delete: del, ...rest }
}