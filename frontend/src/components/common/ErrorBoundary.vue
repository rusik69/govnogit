<template>
  <div v-if="hasError" class="error-boundary" :data-theme="currentTheme">
    <div class="error-boundary__container">
      <div class="error-boundary__icon">
        <ExclamationTriangleIcon />
      </div>
      <div class="error-boundary__content">
        <h2 class="error-boundary__title">{{ errorTitle }}</h2>
        <p class="error-boundary__message">
          {{ errorMessage }}
        </p>
        
        <!-- Error type specific information -->
        <div v-if="errorType && showErrorType" class="error-boundary__type">
          <span class="error-boundary__type-label">Error Type:</span>
          <span class="error-boundary__type-value">{{ errorType }}</span>
        </div>

        <!-- Retry information -->
        <div v-if="retryCount > 0" class="error-boundary__retry-info">
          <p class="error-boundary__retry-text">
            Retry attempt {{ retryCount }} of {{ maxRetries }}
          </p>
        </div>

        <div class="error-boundary__actions">
          <button
            class="error-boundary__button error-boundary__button--primary"
            @click="retry"
            :disabled="isRetrying || retryCount >= maxRetries"
          >
            <span v-if="isRetrying" class="error-boundary__spinner"></span>
            {{ isRetrying ? 'Retrying...' : retryCount >= maxRetries ? 'Max Retries Reached' : 'Try Again' }}
          </button>
          <button
            class="error-boundary__button error-boundary__button--secondary"
            @click="refresh"
          >
            Refresh Page
          </button>
          <button
            v-if="canGoBack"
            class="error-boundary__button error-boundary__button--outline"
            @click="goBack"
          >
            Go Back
          </button>
        </div>

        <!-- Error reporting -->
        <div v-if="canReportError" class="error-boundary__report">
          <button
            class="error-boundary__report-button"
            @click="reportError"
            :disabled="errorReported"
          >
            {{ errorReported ? 'Error Reported' : 'Report This Error' }}
          </button>
        </div>

        <details v-if="showDetails && errorDetails" class="error-boundary__details">
          <summary class="error-boundary__details-toggle">Show Technical Details</summary>
          <div class="error-boundary__details-content">
            <pre>{{ errorDetails }}</pre>
            <div v-if="errorContext" class="error-boundary__context">
              <h4>Context Information:</h4>
              <pre>{{ errorContext }}</pre>
            </div>
          </div>
        </details>
      </div>
    </div>
  </div>
  <slot v-else />
</template>

<script>
import { ref, computed, onErrorCaptured, nextTick, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useStore } from 'vuex'
import { useErrorHandler } from '@/composables/useErrorHandler'
import { AppError, ERROR_TYPES, parseApiError } from '@/utils/errorHandler'
import errorHandler from '@/services/errorHandler'
import ExclamationTriangleIcon from './icons/ExclamationTriangleIcon.vue'

export default {
  name: 'ErrorBoundary',
  components: {
    ExclamationTriangleIcon
  },
  props: {
    fallbackMessage: {
      type: String,
      default: null
    },
    showDetails: {
      type: Boolean,
      default: process.env.NODE_ENV === 'development'
    },
    showErrorType: {
      type: Boolean,
      default: process.env.NODE_ENV === 'development'
    },
    canReportError: {
      type: Boolean,
      default: true
    },
    maxRetries: {
      type: Number,
      default: 3
    },
    retryDelay: {
      type: Number,
      default: 1000
    },
    onError: {
      type: Function,
      default: null
    },
    onRetry: {
      type: Function,
      default: null
    },
    onReport: {
      type: Function,
      default: null
    }
  },
  emits: ['error', 'retry', 'report'],
  setup(props, { emit }) {
    const router = useRouter()
    const store = useStore()
    const { handleError: handleErrorComposable } = useErrorHandler()

    const hasError = ref(false)
    const error = ref(null)
    const errorMessage = ref('')
    const errorDetails = ref('')
    const errorContext = ref('')
    const errorType = ref('')
    const isRetrying = ref(false)
    const retryCount = ref(0)
    const errorReported = ref(false)
    const retryTimeoutId = ref(null)

    // Computed properties
    const currentTheme = computed(() => store.getters['theme/effectiveTheme'] || 'light')
    
    const canGoBack = computed(() => {
      return window.history.length > 1 && router.options.history.state.back
    })

    const errorTitle = computed(() => {
      if (!error.value) return 'Something went wrong'

      if (error.value instanceof AppError) {
        switch (error.value.type) {
        case ERROR_TYPES.NETWORK:
          return 'Connection Error'
        case ERROR_TYPES.AUTHENTICATION:
          return 'Authentication Required'
        case ERROR_TYPES.AUTHORIZATION:
          return 'Access Denied'
        case ERROR_TYPES.NOT_FOUND:
          return 'Resource Not Found'
        case ERROR_TYPES.VALIDATION:
          return 'Invalid Data'
        case ERROR_TYPES.RATE_LIMIT:
          return 'Too Many Requests'
        default:
          return 'Application Error'
        }
      }

      return 'Component Error'
    })

    // Enhanced error handling
    const handleError = (err, instance, info) => {
      console.error('ErrorBoundary caught an error:', err, info)

      // Create structured error
      let structuredError
      if (err instanceof AppError) {
        structuredError = err
      } else if (err.response || err.request) {
        structuredError = parseApiError(err)
      } else {
        structuredError = new AppError(
          err.message || 'Component error occurred',
          ERROR_TYPES.INTERNAL,
          { component: instance?.$options?.name || 'Unknown', info },
          500
        )
      }

      error.value = structuredError
      hasError.value = true
      errorType.value = structuredError.type || 'unknown'
      errorMessage.value = props.fallbackMessage || structuredError.getUserFriendlyMessage()

      // Set error details for debugging
      if (props.showDetails) {
        errorDetails.value = JSON.stringify({
          message: structuredError.message,
          type: structuredError.type,
          statusCode: structuredError.statusCode,
          stack: err.stack,
          timestamp: structuredError.timestamp
        }, null, 2)

        errorContext.value = JSON.stringify({
          component: instance?.$options?.name || 'Unknown',
          route: router.currentRoute.value.path,
          user: store.getters['auth/user']?.id || 'anonymous',
          userAgent: navigator.userAgent,
          url: window.location.href,
          info
        }, null, 2)
      }

      // Report to centralized error handler
      const errorInfo = errorHandler.createComponentError(err, instance, info)
      errorHandler.handleError(errorInfo)

      // Call custom error handler if provided
      if (props.onError) {
        props.onError(structuredError, instance, info)
      }

      // Emit error event
      emit('error', { error: structuredError, instance, info })

      // Announce to screen readers
      if (window.$announce) {
        window.$announce('An error occurred. Please try again or refresh the page.', 'assertive')
      }

      return false // Prevent the error from propagating further
    }

    // Enhanced retry functionality
    const retry = async () => {
      if (retryCount.value >= props.maxRetries) {
        store.dispatch('showErrorToast', 'Maximum retry attempts reached. Please refresh the page.')
        return
      }

      isRetrying.value = true
      retryCount.value++

      try {
        // Add delay before retry
        if (props.retryDelay > 0) {
          await new Promise(resolve => {
            retryTimeoutId.value = setTimeout(resolve, props.retryDelay)
          })
        }

        // Call custom retry handler if provided
        if (props.onRetry) {
          await props.onRetry(error.value, retryCount.value)
        }

        // Reset error state
        hasError.value = false
        error.value = null
        errorMessage.value = ''
        errorDetails.value = ''
        errorContext.value = ''
        errorType.value = ''

        emit('retry', { success: true, retryCount: retryCount.value })

        // Announce successful retry
        if (window.$announce) {
          window.$announce('Error resolved. Content reloaded.', 'polite')
        }

        // Force re-render of child components
        await nextTick()

      } catch (retryError) {
        console.error('Retry failed:', retryError)
        
        // Handle retry failure
        const retryErrorStructured = retryError instanceof AppError 
          ? retryError 
          : new AppError('Retry failed', ERROR_TYPES.INTERNAL, { originalError: error.value }, 500)

        error.value = retryErrorStructured
        errorMessage.value = 'Retry failed. Please try refreshing the page.'

        emit('retry', { success: false, retryCount: retryCount.value, error: retryErrorStructured })

        // Announce retry failure
        if (window.$announce) {
          window.$announce('Retry failed. Please refresh the page.', 'assertive')
        }
      } finally {
        isRetrying.value = false
      }
    }

    // Navigation helpers
    const refresh = () => {
      window.location.reload()
    }

    const goBack = () => {
      if (canGoBack.value) {
        router.back()
      } else {
        router.push('/dashboard')
      }
    }

    // Error reporting
    const reportError = () => {
      if (errorReported.value) return

      const errorReport = {
        error: {
          message: error.value?.message,
          type: error.value?.type,
          statusCode: error.value?.statusCode,
          stack: error.value?.stack,
          timestamp: error.value?.timestamp
        },
        context: {
          route: router.currentRoute.value.path,
          userAgent: navigator.userAgent,
          url: window.location.href,
          userId: store.getters['auth/user']?.id || 'anonymous',
          retryCount: retryCount.value
        },
        reportedAt: new Date().toISOString()
      }

      // Call custom report handler if provided
      if (props.onReport) {
        props.onReport(errorReport)
      }

      emit('report', errorReport)

      // TODO: Send to error reporting service
      console.log('Error report generated:', errorReport)

      errorReported.value = true
      store.dispatch('showSuccessToast', 'Error report submitted. Thank you for helping us improve!')

      // Announce error reporting
      if (window.$announce) {
        window.$announce('Error report submitted successfully.', 'polite')
      }
    }

    // Global error listeners for this boundary
    const handleGlobalError = (event) => {
      if (hasError.value) return // Already handling an error

      const err = event.error || new Error(event.message || 'Global error occurred')
      handleError(err, null, 'global-error')
    }

    const handleUnhandledRejection = (event) => {
      if (hasError.value) return // Already handling an error

      const err = event.reason || new Error('Unhandled promise rejection')
      handleError(err, null, 'unhandled-rejection')
    }

    // Lifecycle hooks
    onMounted(() => {
      // Listen for global errors within this boundary's scope
      window.addEventListener('error', handleGlobalError)
      window.addEventListener('unhandledrejection', handleUnhandledRejection)
    })

    onUnmounted(() => {
      // Clean up event listeners
      window.removeEventListener('error', handleGlobalError)
      window.removeEventListener('unhandledrejection', handleUnhandledRejection)
      
      // Clear any pending retry timeout
      if (retryTimeoutId.value) {
        clearTimeout(retryTimeoutId.value)
      }
    })

    // Set up error capture
    onErrorCaptured(handleError)

    return {
      hasError,
      error,
      errorMessage,
      errorDetails,
      errorContext,
      errorType,
      errorTitle,
      isRetrying,
      retryCount,
      errorReported,
      currentTheme,
      canGoBack,
      maxRetries: props.maxRetries,
      retry,
      refresh,
      goBack,
      reportError
    }
  }
}
</script>

<style scoped>
.error-boundary {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 400px;
  padding: 2rem;
  background: var(--color-bg-secondary);
}

.error-boundary__container {
  max-width: 600px;
  text-align: center;
  background: var(--color-bg-primary);
  border: 1px solid var(--color-border-light);
  border-radius: 0.5rem;
  padding: 2rem;
  box-shadow: var(--shadow-lg);
}

.error-boundary__icon {
  width: 4rem;
  height: 4rem;
  margin: 0 auto 1.5rem;
  color: var(--color-error);
}

.error-boundary__title {
  font-size: 1.5rem;
  font-weight: 600;
  color: var(--color-text-primary);
  margin-bottom: 0.5rem;
}

.error-boundary__message {
  color: var(--color-text-secondary);
  margin-bottom: 1.5rem;
  line-height: 1.5;
}

.error-boundary__type {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 1rem;
  padding: 0.5rem 1rem;
  background: var(--color-bg-tertiary);
  border-radius: 0.375rem;
  font-size: 0.875rem;
}

.error-boundary__type-label {
  font-weight: 600;
  color: var(--color-text-secondary);
}

.error-boundary__type-value {
  color: var(--color-text-primary);
  font-family: monospace;
  background: var(--color-bg-primary);
  padding: 0.125rem 0.375rem;
  border-radius: 0.25rem;
  border: 1px solid var(--color-border-light);
}

.error-boundary__retry-info {
  margin-bottom: 1rem;
  padding: 0.75rem;
  background: var(--color-bg-tertiary);
  border-radius: 0.375rem;
  border-left: 4px solid var(--color-warning);
}

.error-boundary__retry-text {
  color: var(--color-text-secondary);
  font-size: 0.875rem;
  margin: 0;
}

.error-boundary__actions {
  display: flex;
  gap: 0.75rem;
  justify-content: center;
  margin-bottom: 1.5rem;
  flex-wrap: wrap;
}

.error-boundary__button {
  padding: 0.75rem 1.25rem;
  border-radius: 0.375rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  border: 1px solid;
  font-size: 0.875rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.error-boundary__button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.error-boundary__button--primary {
  background-color: var(--color-accent-primary);
  color: white;
  border-color: var(--color-accent-primary);
}

.error-boundary__button--primary:hover:not(:disabled) {
  background-color: var(--color-accent-hover);
  border-color: var(--color-accent-hover);
}

.error-boundary__button--secondary {
  background-color: var(--color-bg-primary);
  color: var(--color-text-primary);
  border-color: var(--color-border-medium);
}

.error-boundary__button--secondary:hover {
  background-color: var(--color-bg-tertiary);
  border-color: var(--color-border-medium);
}

.error-boundary__button--outline {
  background-color: transparent;
  color: var(--color-text-secondary);
  border-color: var(--color-border-medium);
}

.error-boundary__button--outline:hover {
  background-color: var(--color-bg-tertiary);
  color: var(--color-text-primary);
}

.error-boundary__spinner {
  display: inline-block;
  width: 1rem;
  height: 1rem;
  border: 2px solid transparent;
  border-top: 2px solid currentColor;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.error-boundary__report {
  margin-bottom: 1rem;
}

.error-boundary__report-button {
  background: transparent;
  border: none;
  color: var(--color-text-muted);
  font-size: 0.75rem;
  cursor: pointer;
  text-decoration: underline;
  transition: color 0.2s;
}

.error-boundary__report-button:hover:not(:disabled) {
  color: var(--color-text-secondary);
}

.error-boundary__report-button:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.error-boundary__details {
  text-align: left;
  margin-top: 1rem;
}

.error-boundary__details-toggle {
  cursor: pointer;
  color: var(--color-text-secondary);
  font-size: 0.875rem;
  margin-bottom: 0.5rem;
  font-weight: 500;
}

.error-boundary__details-toggle:hover {
  color: var(--color-text-primary);
}

.error-boundary__details-content {
  background-color: var(--color-bg-tertiary);
  border: 1px solid var(--color-border-light);
  border-radius: 0.375rem;
  padding: 1rem;
  font-size: 0.75rem;
  line-height: 1.4;
  color: var(--color-text-primary);
  overflow-x: auto;
  max-height: 300px;
  overflow-y: auto;
}

.error-boundary__details-content pre {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
}

.error-boundary__context {
  margin-top: 1rem;
  padding-top: 1rem;
  border-top: 1px solid var(--color-border-light);
}

.error-boundary__context h4 {
  margin: 0 0 0.5rem 0;
  font-size: 0.875rem;
  color: var(--color-text-secondary);
}

/* Dark theme specific adjustments */
[data-theme="dark"] .error-boundary__spinner {
  border-top-color: currentColor;
}

/* Mobile responsive */
@media (max-width: 640px) {
  .error-boundary {
    padding: 1rem;
  }

  .error-boundary__container {
    padding: 1.5rem;
  }

  .error-boundary__actions {
    flex-direction: column;
    align-items: center;
  }

  .error-boundary__button {
    width: 100%;
    max-width: 200px;
    justify-content: center;
  }

  .error-boundary__type {
    flex-direction: column;
    gap: 0.25rem;
  }
}

/* High contrast mode support */
@media (prefers-contrast: high) {
  .error-boundary__container {
    border-width: 2px;
  }

  .error-boundary__button {
    border-width: 2px;
  }
}

/* Reduced motion support */
@media (prefers-reduced-motion: reduce) {
  .error-boundary__spinner {
    animation: none;
  }

  .error-boundary__button {
    transition: none;
  }
}
</style>
