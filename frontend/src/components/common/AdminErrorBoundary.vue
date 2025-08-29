<template>
  <div class="admin-error-boundary">
    <div v-if="hasError" class="error-container">
      <div class="error-content">
        <div class="error-icon">
          <ExclamationTriangleIcon class="h-12 w-12 text-red-500" />
        </div>

        <div class="error-details">
          <h2 class="error-title">
            {{ errorTitle }}
          </h2>

          <p class="error-message">
            {{ errorMessage }}
          </p>

          <div v-if="showDetails && errorDetails" class="error-technical">
            <details class="mt-4">
              <summary class="cursor-pointer text-sm text-gray-600 hover:text-gray-800">
                Technical Details
              </summary>
              <pre class="mt-2 text-xs bg-gray-100 p-3 rounded overflow-auto">{{ errorDetails }}</pre>
            </details>
          </div>

          <div class="error-actions">
            <button
              @click="retry"
              class="btn btn-primary"
              :disabled="isRetrying"
            >
              <span v-if="isRetrying" class="loading-spinner"></span>
              {{ isRetrying ? 'Retrying...' : 'Try Again' }}
            </button>

            <button
              @click="goToDashboard"
              class="btn btn-secondary ml-3"
            >
              Go to Dashboard
            </button>

            <button
              v-if="canReportError"
              @click="reportError"
              class="btn btn-outline ml-3"
            >
              Report Issue
            </button>
          </div>
        </div>
      </div>
    </div>

    <slot v-else />
  </div>
</template>

<script>
import { ref, computed, onErrorCaptured, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useStore } from 'vuex'
import { useErrorHandler } from '@/composables/useErrorHandler'
import { ERROR_TYPES } from '@/utils/errorHandler'
import ExclamationTriangleIcon from '@/components/common/icons/ExclamationTriangleIcon.vue'

export default {
  name: 'AdminErrorBoundary',
  components: {
    ExclamationTriangleIcon
  },
  props: {
    fallbackComponent: {
      type: Object,
      default: null
    },
    showDetails: {
      type: Boolean,
      default: false
    },
    canReportError: {
      type: Boolean,
      default: true
    },
    onError: {
      type: Function,
      default: null
    },
    onRetry: {
      type: Function,
      default: null
    }
  },
  emits: ['error', 'retry', 'report'],
  setup(props, { emit }) {
    const router = useRouter()
    const store = useStore()
    const { handleError, handlePermissionError } = useErrorHandler()

    const hasError = ref(false)
    const error = ref(null)
    const isRetrying = ref(false)
    const retryCount = ref(0)
    const maxRetries = 3

    // Computed properties for error display
    const errorTitle = computed(() => {
      if (!error.value) return 'An Error Occurred'

      switch (error.value.type) {
      case ERROR_TYPES.AUTHORIZATION:
        return 'Access Denied'
      case ERROR_TYPES.AUTHENTICATION:
        return 'Authentication Required'
      case ERROR_TYPES.NOT_FOUND:
        return 'Resource Not Found'
      case ERROR_TYPES.NETWORK:
        return 'Connection Error'
      case ERROR_TYPES.VALIDATION:
        return 'Invalid Data'
      default:
        return 'System Error'
      }
    })

    const errorMessage = computed(() => {
      if (!error.value) return 'An unexpected error occurred in the admin panel.'

      // Permission-specific messages
      if (error.value.type === ERROR_TYPES.AUTHORIZATION) {
        return 'You do not have sufficient permissions to access this admin feature. Please contact your system administrator.'
      }

      if (error.value.type === ERROR_TYPES.AUTHENTICATION) {
        return 'Your session has expired. Please log in again to continue using admin features.'
      }

      // Network-specific messages
      if (error.value.type === ERROR_TYPES.NETWORK) {
        return 'Unable to connect to the server. Please check your internet connection and try again.'
      }

      // Fallback to error message or generic message
      return error.value.message || 'An unexpected error occurred while loading the admin panel.'
    })

    const errorDetails = computed(() => {
      if (!error.value || !props.showDetails) return null

      return JSON.stringify({
        type: error.value.type,
        message: error.value.message,
        statusCode: error.value.statusCode,
        timestamp: error.value.timestamp,
        stack: error.value.stack
      }, null, 2)
    })

    // Error capture handler
    onErrorCaptured((err, instance, info) => {
      console.error('Admin Error Boundary caught error:', err, info)

      captureError(err, {
        component: instance?.$options.name || 'Unknown',
        info,
        context: 'admin-panel'
      })

      return false // Prevent error from propagating
    })

    // Capture and handle errors
    const captureError = (err, context = {}) => {
      const appError = handleError(err, {
        showToast: false,
        context: { ...context, boundary: 'admin' }
      })

      error.value = appError
      hasError.value = true

      // Call custom error handler if provided
      if (props.onError) {
        props.onError(appError, context)
      }

      emit('error', appError, context)
    }

    // Retry functionality
    const retry = async () => {
      if (retryCount.value >= maxRetries) {
        store.dispatch('showErrorToast', 'Maximum retry attempts reached. Please refresh the page.')
        return
      }

      isRetrying.value = true
      retryCount.value++

      try {
        // Call custom retry handler if provided
        if (props.onRetry) {
          await props.onRetry()
        } else {
          // Default retry: reload the current route
          await router.go(0)
        }

        // Reset error state on successful retry
        hasError.value = false
        error.value = null
        retryCount.value = 0

        emit('retry', true)
      } catch (retryError) {
        console.error('Retry failed:', retryError)
        captureError(retryError, { context: 'retry-attempt' })
        emit('retry', false)
      } finally {
        isRetrying.value = false
      }
    }

    // Navigation helpers
    const goToDashboard = () => {
      router.push('/admin/dashboard')
    }

    // Error reporting
    const reportError = () => {
      const errorReport = {
        error: error.value,
        userAgent: navigator.userAgent,
        url: window.location.href,
        timestamp: new Date().toISOString(),
        userId: store.getters['auth/user']?.id
      }

      // TODO: Implement error reporting service
      console.log('Error report:', errorReport)

      store.dispatch('showSuccessToast', 'Error report submitted. Thank you for helping us improve!')
      emit('report', errorReport)
    }

    // Global error handler for unhandled promises in admin context
    const handleGlobalError = (event) => {
      if (hasError.value) return // Already handling an error

      const err = event.reason || event.error
      captureError(err, { context: 'global-admin-error' })
    }

    onMounted(() => {
      // Listen for unhandled promise rejections in admin context
      window.addEventListener('unhandledrejection', handleGlobalError)
    })

    return {
      hasError,
      error,
      isRetrying,
      retryCount,
      errorTitle,
      errorMessage,
      errorDetails,
      retry,
      goToDashboard,
      reportError,
      captureError
    }
  }
}
</script>

<style scoped>
.admin-error-boundary {
  min-height: 400px;
}

.error-container {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 400px;
  padding: 2rem;
}

.error-content {
  text-align: center;
  max-width: 600px;
}

.error-icon {
  margin-bottom: 1.5rem;
}

.error-title {
  font-size: 1.5rem;
  font-weight: 600;
  color: #dc2626;
  margin-bottom: 1rem;
}

.error-message {
  font-size: 1rem;
  color: #6b7280;
  margin-bottom: 2rem;
  line-height: 1.6;
}

.error-technical {
  text-align: left;
  margin-bottom: 2rem;
}

.error-actions {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.btn {
  padding: 0.75rem 1.5rem;
  border-radius: 0.375rem;
  font-weight: 500;
  text-decoration: none;
  cursor: pointer;
  border: 1px solid transparent;
  transition: all 0.2s;
}

.btn-primary {
  background-color: #3b82f6;
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background-color: #2563eb;
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-secondary {
  background-color: #6b7280;
  color: white;
}

.btn-secondary:hover {
  background-color: #4b5563;
}

.btn-outline {
  background-color: transparent;
  color: #6b7280;
  border-color: #d1d5db;
}

.btn-outline:hover {
  background-color: #f9fafb;
  border-color: #9ca3af;
}

.loading-spinner {
  display: inline-block;
  width: 1rem;
  height: 1rem;
  border: 2px solid transparent;
  border-top: 2px solid currentColor;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-right: 0.5rem;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 640px) {
  .error-actions {
    flex-direction: column;
    align-items: center;
  }

  .btn {
    width: 100%;
    max-width: 200px;
  }
}
</style>
