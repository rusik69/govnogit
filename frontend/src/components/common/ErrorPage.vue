<template>
  <div class="error-page" :data-theme="currentTheme">
    <div class="error-page__container">
      <div class="error-page__icon" :class="iconClass">
        <component :is="iconComponent" />
      </div>
      <h1 class="error-page__title">{{ displayTitle }}</h1>
      <p class="error-page__message">{{ displayMessage }}</p>
      
      <!-- Error code display -->
      <div v-if="errorCode" class="error-page__code">
        <span class="error-page__code-label">Error Code:</span>
        <span class="error-page__code-value">{{ errorCode }}</span>
      </div>

      <!-- Suggestions for user -->
      <div v-if="suggestions.length > 0" class="error-page__suggestions">
        <h3 class="error-page__suggestions-title">What you can try:</h3>
        <ul class="error-page__suggestions-list">
          <li v-for="suggestion in suggestions" :key="suggestion">
            {{ suggestion }}
          </li>
        </ul>
      </div>

      <!-- Action buttons -->
      <div class="error-page__actions">
        <button
          v-if="showRetry"
          class="error-page__button error-page__button--primary"
          @click="retry"
          :disabled="isRetrying"
        >
          <span v-if="isRetrying" class="error-page__spinner"></span>
          {{ isRetrying ? 'Retrying...' : 'Try Again' }}
        </button>
        <button
          class="error-page__button error-page__button--secondary"
          @click="goHome"
        >
          {{ homeButtonText }}
        </button>
        <button
          class="error-page__button error-page__button--outline"
          @click="refresh"
        >
          Refresh Page
        </button>
        <button
          v-if="canGoBack"
          class="error-page__button error-page__button--outline"
          @click="goBack"
        >
          Go Back
        </button>
      </div>

      <!-- Contact support -->
      <div v-if="showSupport" class="error-page__support">
        <p class="error-page__support-text">
          Still having trouble? 
          <button class="error-page__support-link" @click="contactSupport">
            Contact Support
          </button>
        </p>
      </div>

      <!-- Technical details -->
      <details v-if="showTechnicalDetails && technicalDetails" class="error-page__details">
        <summary class="error-page__details-toggle">Technical Details</summary>
        <div class="error-page__details-content">
          <pre>{{ technicalDetails }}</pre>
        </div>
      </details>
    </div>
  </div>
</template>

<script>
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useStore } from 'vuex'
import { ERROR_TYPES } from '@/utils/errorHandler'

// Icon components
const ExclamationTriangleIcon = () => ({
  template: `
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-16 h-16">
      <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
    </svg>
  `
})

const WifiSlashIcon = () => ({
  template: `
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-16 h-16">
      <path stroke-linecap="round" stroke-linejoin="round" d="M3 3l18 18M10.5 6.75a8.25 8.25 0 0 1 11.697 0M6.75 10.5a5.25 5.25 0 0 1 7.424 0M3 13.5a2.25 2.25 0 0 1 3.182 0l.318.318m0 0a2.25 2.25 0 0 1 3.182 0l.318.318m0 0a2.25 2.25 0 0 1 3.182 0" />
    </svg>
  `
})

const DocumentMagnifyingGlassIcon = () => ({
  template: `
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-16 h-16">
      <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m5.231 13.481L15 17.25m-4.5-15H5.625c-.621 0-1.125.504-1.125 1.125v16.5c0 .621.504 1.125 1.125 1.125h12.75c.621 0-1.125.504-1.125 1.125V11.25a9 9 0 0 0-9-9Zm3.75 11.625a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z" />
    </svg>
  `
})

const CogIcon = () => ({
  template: `
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-16 h-16">
      <path stroke-linecap="round" stroke-linejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.241-.438.613-.43.992a6.759 6.759 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28Z" />
      <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
    </svg>
  `
})

export default {
  name: 'ErrorPage',
  props: {
    title: {
      type: String,
      default: null
    },
    message: {
      type: String,
      default: null
    },
    errorType: {
      type: String,
      default: null
    },
    errorCode: {
      type: [String, Number],
      default: null
    },
    showRetry: {
      type: Boolean,
      default: true
    },
    showSupport: {
      type: Boolean,
      default: true
    },
    showTechnicalDetails: {
      type: Boolean,
      default: process.env.NODE_ENV === 'development'
    },
    onRetry: {
      type: Function,
      default: null
    }
  },
  setup(props) {
    const router = useRouter()
    const route = useRoute()
    const store = useStore()

    const isRetrying = ref(false)

    // Get error information from query params or props
    const errorInfo = computed(() => {
      const queryType = route.query.type
      const queryMessage = route.query.message ? decodeURIComponent(route.query.message) : null
      const queryTimestamp = route.query.timestamp

      return {
        type: props.errorType || queryType || 'generic',
        message: props.message || queryMessage,
        timestamp: queryTimestamp,
        code: props.errorCode || route.query.code
      }
    })

    // Computed properties for display
    const currentTheme = computed(() => store.getters['theme/effectiveTheme'] || 'light')

    const displayTitle = computed(() => {
      if (props.title) return props.title

      switch (errorInfo.value.type) {
      case '404':
      case ERROR_TYPES.NOT_FOUND:
        return 'Page Not Found'
      case 'component':
        return 'Component Load Error'
      case 'network':
      case ERROR_TYPES.NETWORK:
        return 'Connection Problem'
      case ERROR_TYPES.AUTHENTICATION:
        return 'Authentication Required'
      case ERROR_TYPES.AUTHORIZATION:
        return 'Access Denied'
      case ERROR_TYPES.VALIDATION:
        return 'Invalid Request'
      case ERROR_TYPES.RATE_LIMIT:
        return 'Too Many Requests'
      default:
        return 'Something Went Wrong'
      }
    })

    const displayMessage = computed(() => {
      if (errorInfo.value.message) return errorInfo.value.message

      switch (errorInfo.value.type) {
      case '404':
      case ERROR_TYPES.NOT_FOUND:
        return 'The page you are looking for does not exist or has been moved.'
      case 'component':
        return 'A component failed to load. This might be due to a network issue or a temporary problem.'
      case 'network':
      case ERROR_TYPES.NETWORK:
        return 'Unable to connect to the server. Please check your internet connection and try again.'
      case ERROR_TYPES.AUTHENTICATION:
        return 'You need to log in to access this page.'
      case ERROR_TYPES.AUTHORIZATION:
        return 'You do not have permission to access this resource.'
      case ERROR_TYPES.VALIDATION:
        return 'The request contains invalid data. Please check your input and try again.'
      case ERROR_TYPES.RATE_LIMIT:
        return 'Too many requests have been made. Please wait a moment before trying again.'
      default:
        return 'An unexpected error occurred. Please try refreshing the page or contact support if the problem persists.'
      }
    })

    const iconComponent = computed(() => {
      switch (errorInfo.value.type) {
      case 'network':
      case ERROR_TYPES.NETWORK:
        return WifiSlashIcon
      case '404':
      case ERROR_TYPES.NOT_FOUND:
        return DocumentMagnifyingGlassIcon
      case 'component':
        return CogIcon
      default:
        return ExclamationTriangleIcon
      }
    })

    const iconClass = computed(() => {
      switch (errorInfo.value.type) {
      case 'network':
      case ERROR_TYPES.NETWORK:
        return 'error-page__icon--network'
      case '404':
      case ERROR_TYPES.NOT_FOUND:
        return 'error-page__icon--not-found'
      case 'component':
        return 'error-page__icon--component'
      default:
        return 'error-page__icon--error'
      }
    })

    const suggestions = computed(() => {
      const baseSuggestions = []

      switch (errorInfo.value.type) {
      case '404':
      case ERROR_TYPES.NOT_FOUND:
        baseSuggestions.push(
          'Check the URL for typos',
          'Use the navigation menu to find what you\'re looking for',
          'Go back to the previous page',
          'Visit the dashboard to start over'
        )
        break

      case 'component':
        baseSuggestions.push(
          'Refresh the page to reload the component',
          'Check your internet connection',
          'Clear your browser cache',
          'Try again in a few moments'
        )
        break

      case 'network':
      case ERROR_TYPES.NETWORK:
        baseSuggestions.push(
          'Check your internet connection',
          'Try refreshing the page',
          'Wait a moment and try again',
          'Contact your network administrator if the problem persists'
        )
        break

      case ERROR_TYPES.AUTHENTICATION:
        baseSuggestions.push(
          'Log in to your account',
          'Check if your session has expired',
          'Clear your browser cookies and try again'
        )
        break

      case ERROR_TYPES.AUTHORIZATION:
        baseSuggestions.push(
          'Contact an administrator for access',
          'Check if you are logged in with the correct account',
          'Verify your permissions for this resource'
        )
        break

      default:
        baseSuggestions.push(
          'Refresh the page',
          'Try again in a few moments',
          'Check your internet connection',
          'Contact support if the problem continues'
        )
      }

      return baseSuggestions
    })

    const homeButtonText = computed(() => {
      const user = store.getters['auth/user']
      return user ? 'Go to Dashboard' : 'Go Home'
    })

    const canGoBack = computed(() => {
      return window.history.length > 1
    })

    const technicalDetails = computed(() => {
      if (!props.showTechnicalDetails) return null

      return JSON.stringify({
        type: errorInfo.value.type,
        message: errorInfo.value.message,
        code: errorInfo.value.code,
        timestamp: errorInfo.value.timestamp,
        route: route.path,
        userAgent: navigator.userAgent,
        url: window.location.href
      }, null, 2)
    })

    // Methods
    const retry = async () => {
      if (isRetrying.value) return

      isRetrying.value = true

      try {
        if (props.onRetry) {
          await props.onRetry()
        } else {
          // Default retry behavior
          await router.go(0)
        }
      } catch (error) {
        console.error('Retry failed:', error)
        store.dispatch('showErrorToast', 'Retry failed. Please try refreshing the page.')
      } finally {
        isRetrying.value = false
      }
    }

    const goHome = () => {
      const user = store.getters['auth/user']
      const homePath = user ? '/dashboard' : '/'

      router.push(homePath).catch(() => {
        // If routing fails, just reload the page
        window.location.href = homePath
      })
    }

    const refresh = () => {
      window.location.reload()
    }

    const goBack = () => {
      if (canGoBack.value) {
        router.back()
      } else {
        goHome()
      }
    }

    const contactSupport = () => {
      // TODO: Implement support contact system
      const supportInfo = {
        error: errorInfo.value,
        route: route.path,
        timestamp: new Date().toISOString(),
        userId: store.getters['auth/user']?.id || 'anonymous'
      }

      console.log('Support contact requested:', supportInfo)
      store.dispatch('showInfoToast', 'Support contact feature coming soon. Please email support@govnogit.com')
    }

    // Announce error to screen readers
    onMounted(() => {
      if (window.$announceError) {
        window.$announceError(`Error page loaded: ${displayTitle.value}`)
      }
    })

    return {
      isRetrying,
      currentTheme,
      displayTitle,
      displayMessage,
      iconComponent,
      iconClass,
      suggestions,
      homeButtonText,
      canGoBack,
      technicalDetails,
      retry,
      goHome,
      refresh,
      goBack,
      contactSupport
    }
  }
}
</script>

<style scoped>
.error-page {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 2rem;
  background: var(--color-bg-secondary);
}

.error-page__container {
  max-width: 600px;
  text-align: center;
  background: var(--color-bg-primary);
  border: 1px solid var(--color-border-light);
  border-radius: 0.5rem;
  padding: 3rem 2rem;
  box-shadow: var(--shadow-lg);
}

.error-page__icon {
  width: 5rem;
  height: 5rem;
  margin: 0 auto 2rem;
  display: flex;
  align-items: center;
  justify-content: center;
}

.error-page__icon--error {
  color: var(--color-error);
}

.error-page__icon--network {
  color: #f59e0b;
}

.error-page__icon--not-found {
  color: #6b7280;
}

.error-page__icon--component {
  color: #8b5cf6;
}

.error-page__title {
  font-size: 2rem;
  font-weight: 700;
  color: var(--color-text-primary);
  margin-bottom: 1rem;
}

.error-page__message {
  color: var(--color-text-secondary);
  margin-bottom: 2rem;
  line-height: 1.6;
  font-size: 1.1rem;
}

.error-page__code {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 1.5rem;
  padding: 0.75rem 1rem;
  background: var(--color-bg-tertiary);
  border-radius: 0.375rem;
  font-size: 0.875rem;
}

.error-page__code-label {
  font-weight: 600;
  color: var(--color-text-secondary);
}

.error-page__code-value {
  color: var(--color-text-primary);
  font-family: monospace;
  background: var(--color-bg-primary);
  padding: 0.25rem 0.5rem;
  border-radius: 0.25rem;
  border: 1px solid var(--color-border-light);
}

.error-page__suggestions {
  text-align: left;
  margin-bottom: 2rem;
  padding: 1.5rem;
  background: var(--color-bg-tertiary);
  border-radius: 0.5rem;
  border-left: 4px solid var(--color-accent-primary);
}

.error-page__suggestions-title {
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-text-primary);
  margin-bottom: 1rem;
}

.error-page__suggestions-list {
  list-style-type: disc;
  padding-left: 1.25rem;
  color: var(--color-text-secondary);
  font-size: 0.9rem;
  line-height: 1.5;
}

.error-page__suggestions-list li {
  margin-bottom: 0.5rem;
}

.error-page__actions {
  display: flex;
  gap: 0.75rem;
  justify-content: center;
  margin-bottom: 2rem;
  flex-wrap: wrap;
}

.error-page__button {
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

.error-page__button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.error-page__button--primary {
  background-color: var(--color-accent-primary);
  color: white;
  border-color: var(--color-accent-primary);
}

.error-page__button--primary:hover:not(:disabled) {
  background-color: var(--color-accent-hover);
  border-color: var(--color-accent-hover);
}

.error-page__button--secondary {
  background-color: var(--color-bg-primary);
  color: var(--color-text-primary);
  border-color: var(--color-border-medium);
}

.error-page__button--secondary:hover {
  background-color: var(--color-bg-tertiary);
  border-color: var(--color-border-medium);
}

.error-page__button--outline {
  background-color: transparent;
  color: var(--color-text-secondary);
  border-color: var(--color-border-medium);
}

.error-page__button--outline:hover {
  background-color: var(--color-bg-tertiary);
  color: var(--color-text-primary);
}

.error-page__spinner {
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

.error-page__support {
  margin-bottom: 1.5rem;
  padding: 1rem;
  background: var(--color-bg-tertiary);
  border-radius: 0.375rem;
}

.error-page__support-text {
  color: var(--color-text-secondary);
  font-size: 0.875rem;
  margin: 0;
}

.error-page__support-link {
  background: none;
  border: none;
  color: var(--color-accent-primary);
  cursor: pointer;
  text-decoration: underline;
  font-size: inherit;
  padding: 0;
}

.error-page__support-link:hover {
  color: var(--color-accent-hover);
}

.error-page__details {
  text-align: left;
  margin-top: 1rem;
}

.error-page__details-toggle {
  cursor: pointer;
  color: var(--color-text-secondary);
  font-size: 0.875rem;
  margin-bottom: 0.5rem;
  font-weight: 500;
}

.error-page__details-toggle:hover {
  color: var(--color-text-primary);
}

.error-page__details-content {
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

.error-page__details-content pre {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
}

/* Mobile responsive */
@media (max-width: 640px) {
  .error-page {
    padding: 1rem;
  }

  .error-page__container {
    padding: 2rem 1.5rem;
  }

  .error-page__actions {
    flex-direction: column;
    align-items: center;
  }

  .error-page__button {
    width: 100%;
    max-width: 200px;
    justify-content: center;
  }

  .error-page__title {
    font-size: 1.5rem;
  }

  .error-page__message {
    font-size: 1rem;
  }

  .error-page__suggestions {
    text-align: center;
  }

  .error-page__suggestions-list {
    text-align: left;
  }
}

/* High contrast mode support */
@media (prefers-contrast: high) {
  .error-page__container {
    border-width: 2px;
  }

  .error-page__button {
    border-width: 2px;
  }
}

/* Reduced motion support */
@media (prefers-reduced-motion: reduce) {
  .error-page__spinner {
    animation: none;
  }

  .error-page__button {
    transition: none;
  }
}
</style>
