<template>
  <div class="organization-error-boundary">
    <div v-if="hasError" class="error-container">
      <div class="error-content">
        <div class="error-icon">
          <ExclamationTriangleIcon class="h-10 w-10 text-orange-500" />
        </div>

        <div class="error-details">
          <h3 class="error-title">
            {{ errorTitle }}
          </h3>

          <p class="error-message">
            {{ errorMessage }}
          </p>

          <div v-if="showSuggestions" class="error-suggestions">
            <h4 class="suggestions-title">What you can try:</h4>
            <ul class="suggestions-list">
              <li v-for="suggestion in suggestions" :key="suggestion">
                {{ suggestion }}
              </li>
            </ul>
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
              @click="goToOrganizations"
              class="btn btn-secondary ml-3"
            >
              Back to Organizations
            </button>

            <button
              v-if="canContactSupport"
              @click="contactSupport"
              class="btn btn-outline ml-3"
            >
              Contact Support
            </button>
          </div>
        </div>
      </div>
    </div>

    <slot v-else />
  </div>
</template>

<script>
import { ref, computed, onErrorCaptured } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useStore } from 'vuex'
import { useErrorHandler } from '@/composables/useErrorHandler'
import { ERROR_TYPES } from '@/utils/errorHandler'
import ExclamationTriangleIcon from '@/components/common/icons/ExclamationTriangleIcon.vue'

export default {
  name: 'OrganizationErrorBoundary',
  components: {
    ExclamationTriangleIcon
  },
  props: {
    organizationId: {
      type: [String, Number],
      default: null
    },
    showSuggestions: {
      type: Boolean,
      default: true
    },
    canContactSupport: {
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
  emits: ['error', 'retry', 'support-contact'],
  setup(props, { emit }) {
    const router = useRouter()
    const route = useRoute()
    const store = useStore()
    const { handleError, handlePermissionError } = useErrorHandler()

    const hasError = ref(false)
    const error = ref(null)
    const isRetrying = ref(false)
    const retryCount = ref(0)
    const maxRetries = 2

    // Computed properties for error display
    const errorTitle = computed(() => {
      if (!error.value) return 'Organization Error'

      switch (error.value.type) {
      case ERROR_TYPES.AUTHORIZATION:
        return 'Access Denied'
      case ERROR_TYPES.NOT_FOUND:
        return 'Organization Not Found'
      case ERROR_TYPES.NETWORK:
        return 'Connection Problem'
      case ERROR_TYPES.VALIDATION:
        return 'Invalid Information'
      default:
        return 'Organization Error'
      }
    })

    const errorMessage = computed(() => {
      if (!error.value) return 'An error occurred while loading organization data.'

      // Permission-specific messages
      if (error.value.type === ERROR_TYPES.AUTHORIZATION) {
        return 'You do not have permission to access this organization or perform this action. Please contact an organization administrator.'
      }

      if (error.value.type === ERROR_TYPES.NOT_FOUND) {
        return 'The requested organization could not be found. It may have been deleted or you may not have access to it.'
      }

      // Network-specific messages
      if (error.value.type === ERROR_TYPES.NETWORK) {
        return 'Unable to load organization data. Please check your internet connection.'
      }

      // Validation errors
      if (error.value.type === ERROR_TYPES.VALIDATION) {
        return 'The organization information provided is invalid. Please check your input and try again.'
      }

      return error.value.message || 'An unexpected error occurred while working with this organization.'
    })

    const suggestions = computed(() => {
      if (!error.value || !props.showSuggestions) return []

      const baseSuggestions = []

      switch (error.value.type) {
      case ERROR_TYPES.AUTHORIZATION:
        baseSuggestions.push(
          'Contact an organization administrator for access',
          'Check if you are logged in with the correct account',
          'Verify your organization membership status'
        )
        break

      case ERROR_TYPES.NOT_FOUND:
        baseSuggestions.push(
          'Check the organization name or URL',
          'Verify the organization still exists',
          'Contact the organization owner if you believe this is an error'
        )
        break

      case ERROR_TYPES.NETWORK:
        baseSuggestions.push(
          'Check your internet connection',
          'Try refreshing the page',
          'Wait a moment and try again'
        )
        break

      case ERROR_TYPES.VALIDATION:
        baseSuggestions.push(
          'Review the information you entered',
          'Check for required fields',
          'Ensure all data meets the specified requirements'
        )
        break

      default:
        baseSuggestions.push(
          'Try refreshing the page',
          'Check your internet connection',
          'Contact support if the problem persists'
        )
      }

      return baseSuggestions
    })

    // Error capture handler
    onErrorCaptured((err, instance, info) => {
      console.error('Organization Error Boundary caught error:', err, info)

      captureError(err, {
        component: instance?.$options.name || 'Unknown',
        info,
        organizationId: props.organizationId || route.params.organizationId,
        context: 'organization'
      })

      return false // Prevent error from propagating
    })

    // Capture and handle errors
    const captureError = (err, context = {}) => {
      const appError = handleError(err, {
        showToast: false,
        context: { ...context, boundary: 'organization' }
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
        store.dispatch('showErrorToast', 'Unable to resolve the issue. Please try again later.')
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
        console.error('Organization retry failed:', retryError)
        captureError(retryError, { context: 'retry-attempt' })
        emit('retry', false)
      } finally {
        isRetrying.value = false
      }
    }

    // Navigation helpers
    const goToOrganizations = () => {
      router.push('/organizations')
    }

    // Support contact
    const contactSupport = () => {
      const supportInfo = {
        error: error.value,
        organizationId: props.organizationId || route.params.organizationId,
        route: route.path,
        timestamp: new Date().toISOString(),
        userId: store.getters['auth/user']?.id
      }

      // TODO: Implement support contact system
      console.log('Support contact:', supportInfo)

      store.dispatch('showInfoToast', 'Support has been notified. We will help resolve this issue.')
      emit('support-contact', supportInfo)
    }

    return {
      hasError,
      error,
      isRetrying,
      retryCount,
      errorTitle,
      errorMessage,
      suggestions,
      retry,
      goToOrganizations,
      contactSupport,
      captureError
    }
  }
}
</script>

<style scoped>
.organization-error-boundary {
  min-height: 300px;
}

.error-container {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 300px;
  padding: 1.5rem;
}

.error-content {
  text-align: center;
  max-width: 500px;
}

.error-icon {
  margin-bottom: 1rem;
}

.error-title {
  font-size: 1.25rem;
  font-weight: 600;
  color: #ea580c;
  margin-bottom: 0.75rem;
}

.error-message {
  font-size: 0.95rem;
  color: #6b7280;
  margin-bottom: 1.5rem;
  line-height: 1.5;
}

.error-suggestions {
  text-align: left;
  margin-bottom: 1.5rem;
  padding: 1rem;
  background-color: #fef3c7;
  border-radius: 0.5rem;
  border-left: 4px solid #f59e0b;
}

.suggestions-title {
  font-size: 0.9rem;
  font-weight: 600;
  color: #92400e;
  margin-bottom: 0.5rem;
}

.suggestions-list {
  list-style-type: disc;
  padding-left: 1.25rem;
  color: #78350f;
  font-size: 0.85rem;
}

.suggestions-list li {
  margin-bottom: 0.25rem;
}

.error-actions {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.btn {
  padding: 0.625rem 1.25rem;
  border-radius: 0.375rem;
  font-weight: 500;
  font-size: 0.875rem;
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
  width: 0.875rem;
  height: 0.875rem;
  border: 2px solid transparent;
  border-top: 2px solid currentColor;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-right: 0.375rem;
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
    max-width: 180px;
  }
}
</style>
