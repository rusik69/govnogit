import { useStore } from 'vuex'

export function useToast() {
  const store = useStore()

  const showToast = (message, type = 'info', options = {}) => {
    const toastData = {
      message,
      type,
      ...options
    }

    store.dispatch('showToast', toastData)
  }

  const showSuccessToast = (message, options = {}) => {
    store.dispatch('showSuccessToast', message)
  }

  const showErrorToast = (message, options = {}) => {
    store.dispatch('showErrorToast', message)
  }

  const showWarningToast = (message, options = {}) => {
    store.dispatch('showWarningToast', message)
  }

  const showInfoToast = (message, options = {}) => {
    store.dispatch('showInfoToast', message)
  }

  const dismissToast = (id) => {
    store.commit('REMOVE_TOAST', id)
  }

  return {
    showToast,
    showSuccessToast,
    showErrorToast,
    showWarningToast,
    showInfoToast,
    dismissToast
  }
}
