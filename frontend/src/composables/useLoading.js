import { ref, computed } from 'vue'

export function useLoading(initialState = false) {
  const isLoading = ref(initialState)
  const loadingMessage = ref('')
  const loadingProgress = ref(0)
  const loadingStates = ref(new Map())

  const setLoading = (loading, message = '') => {
    isLoading.value = loading
    loadingMessage.value = message
    if (!loading) {
      loadingProgress.value = 0
    }
  }

  const setProgress = (progress, message = '') => {
    loadingProgress.value = Math.min(Math.max(progress, 0), 100)
    if (message) {
      loadingMessage.value = message
    }
  }

  const startLoading = (message = 'Loading...') => {
    setLoading(true, message)
  }

  const stopLoading = () => {
    setLoading(false, '')
  }

  const withLoading = async (asyncFn, message = 'Loading...') => {
    startLoading(message)
    try {
      const result = await asyncFn()
      return result
    } finally {
      stopLoading()
    }
  }

  // Named loading states for multiple concurrent operations
  const setNamedLoading = (name, loading, message = '') => {
    if (loading) {
      loadingStates.value.set(name, { loading: true, message })
    } else {
      loadingStates.value.delete(name)
    }

    // Trigger reactivity
    loadingStates.value = new Map(loadingStates.value)
  }

  const isNamedLoading = (name) => {
    return loadingStates.value.has(name)
  }

  const getNamedLoadingMessage = (name) => {
    return loadingStates.value.get(name)?.message || ''
  }

  const hasAnyLoading = computed(() => {
    return isLoading.value || loadingStates.value.size > 0
  })

  const getAllLoadingMessages = computed(() => {
    const messages = []
    if (isLoading.value && loadingMessage.value) {
      messages.push(loadingMessage.value)
    }
    for (const state of loadingStates.value.values()) {
      if (state.message) {
        messages.push(state.message)
      }
    }
    return messages
  })

  const withNamedLoading = async (name, asyncFn, message = 'Loading...') => {
    setNamedLoading(name, true, message)
    try {
      const result = await asyncFn()
      return result
    } finally {
      setNamedLoading(name, false)
    }
  }

  const clearAllLoading = () => {
    isLoading.value = false
    loadingMessage.value = ''
    loadingProgress.value = 0
    loadingStates.value.clear()
  }

  return {
    // State
    isLoading: computed(() => isLoading.value),
    loadingMessage: computed(() => loadingMessage.value),
    loadingProgress: computed(() => loadingProgress.value),
    hasAnyLoading,
    getAllLoadingMessages,

    // Basic loading control
    setLoading,
    startLoading,
    stopLoading,
    setProgress,
    withLoading,

    // Named loading states
    setNamedLoading,
    isNamedLoading,
    getNamedLoadingMessage,
    withNamedLoading,

    // Utilities
    clearAllLoading
  }
}

// Global loading state for app-wide loading indicators
const globalLoading = useLoading()

export function useGlobalLoading() {
  return globalLoading
}

// Helper for creating loading states with automatic cleanup
export function createLoadingState(name, options = {}) {
  const {
    autoCleanup = true,
    timeout = 30000 // 30 seconds default timeout
  } = options

  const loading = useLoading()
  let timeoutId = null

  const startWithTimeout = (message) => {
    loading.startLoading(message)

    if (timeout > 0) {
      timeoutId = setTimeout(() => {
        console.warn(`Loading state "${name}" timed out after ${timeout}ms`)
        loading.stopLoading()
      }, timeout)
    }
  }

  const stop = () => {
    if (timeoutId) {
      clearTimeout(timeoutId)
      timeoutId = null
    }
    loading.stopLoading()
  }

  // Auto cleanup on component unmount if in Vue component context
  if (autoCleanup && typeof getCurrentInstance === 'function') {
    try {
      const { getCurrentInstance, onUnmounted } = require('vue')
      const instance = getCurrentInstance()
      if (instance) {
        onUnmounted(() => {
          stop()
        })
      }
    } catch (e) {
      // Not in Vue context, skip auto cleanup
    }
  }

  return {
    ...loading,
    startWithTimeout,
    stop: stop
  }
}
