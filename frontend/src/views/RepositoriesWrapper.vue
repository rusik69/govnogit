<template>
  <ErrorBoundary
    :fallback-message="'Failed to load repositories. Please try refreshing the page.'"
    :max-retries="3"
    :show-details="isDevelopment"
    @error="handleError"
    @retry="handleRetry"
  >
    <Repositories />
  </ErrorBoundary>
</template>

<script>
import { computed } from 'vue'
import { useStore } from 'vuex'
import ErrorBoundary from '@/components/common/ErrorBoundary.vue'
import Repositories from '@/views/Repositories.vue'

export default {
  name: 'RepositoriesWrapper',
  components: {
    ErrorBoundary,
    Repositories
  },
  setup() {
    const store = useStore()

    const isDevelopment = computed(() => process.env.NODE_ENV === 'development')

    const handleError = ({ error, instance, info }) => {
      console.error('Repositories component error:', error)
      
      // Report to store if available
      if (store && store.dispatch) {
        store.dispatch('showErrorToast', 'Failed to load repositories. Please try again.')
      }

      // Additional error reporting could go here
      // e.g., send to error tracking service
    }

    const handleRetry = ({ success, retryCount, error }) => {
      if (success) {
        console.log(`Repositories component recovered after ${retryCount} retries`)
        if (store && store.dispatch) {
          store.dispatch('showSuccessToast', 'Repositories loaded successfully')
        }
      } else {
        console.error(`Repositories retry ${retryCount} failed:`, error)
      }
    }

    return {
      isDevelopment,
      handleError,
      handleRetry
    }
  }
}
</script>
