import { useStore } from 'vuex'
import { handleApiError } from '@/services/api'

export function useErrorHandler() {
  const store = useStore()

  const handleError = (error, options = {}) => {
    const {
      showToast = true,
      fallbackMessage = 'An unexpected error occurred'
    } = options

    let errorInfo

    if (error.response || error.request) {
      errorInfo = handleApiError(error)
    } else if (error instanceof Error) {
      errorInfo = {
        message: error.message || fallbackMessage,
        status: null,
        data: null
      }
    } else if (typeof error === 'string') {
      errorInfo = {
        message: error,
        status: null,
        data: null
      }
    } else {
      errorInfo = {
        message: fallbackMessage,
        status: null,
        data: error
      }
    }

    if (showToast) {
      store.dispatch('showErrorToast', errorInfo.message)
    }

    store.commit('SET_ERROR', errorInfo.message)

    return errorInfo
  }

  const handleSuccess = (message, options = {}) => {
    const { showToast = true } = options

    if (showToast && message) {
      store.dispatch('showSuccessToast', message)
    }

    store.commit('CLEAR_ERROR')
  }

  const handleWarning = (message, options = {}) => {
    const { showToast = true } = options

    if (showToast && message) {
      store.dispatch('showWarningToast', message)
    }
  }

  const handleInfo = (message, options = {}) => {
    const { showToast = true } = options

    if (showToast && message) {
      store.dispatch('showInfoToast', message)
    }
  }

  const clearError = () => {
    store.commit('CLEAR_ERROR')
  }

  const clearAllToasts = () => {
    store.dispatch('clearAllToasts')
  }

  return {
    handleError,
    handleSuccess,
    handleWarning,
    handleInfo,
    clearError,
    clearAllToasts
  }
}
