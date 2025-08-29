/**
 * useTheme Composable
 * Vue 3 composable for theme management with reactive state and toggle methods
 * Provides theme change event handling and integration with Vuex store
 */

import { computed, onMounted, onUnmounted, watch } from 'vue'
import { useStore } from 'vuex'
import themeService from '@/services/theme'

/**
 * Main theme composable
 * @param {Object} options Configuration options
 * @param {boolean} options.autoInit Whether to auto-initialize theme on mount
 * @param {boolean} options.watchSystem Whether to watch system preference changes
 * @returns {Object} Theme composable interface
 */
export function useTheme(options = {}) {
  const {
    autoInit = true,
    watchSystem = true
  } = options

  const store = useStore()

  // Reactive state from Vuex store
  const currentTheme = computed(() => store.getters['theme/currentTheme'])
  const systemPreference = computed(() => store.getters['theme/systemPreference'])
  const effectiveTheme = computed(() => store.getters['theme/effectiveTheme'])
  const isInitialized = computed(() => store.getters['theme/isInitialized'])
  const isChanging = computed(() => store.getters['theme/isChanging'])
  const hasError = computed(() => store.getters['theme/hasError'])
  const error = computed(() => store.getters['theme/error'])

  // Computed theme state helpers
  const isDarkTheme = computed(() => store.getters['theme/isDarkTheme'])
  const isLightTheme = computed(() => store.getters['theme/isLightTheme'])
  const isAutoTheme = computed(() => store.getters['theme/isAutoTheme'])
  const hasManualOverride = computed(() => store.getters['theme/hasManualOverride'])
  const themeConfig = computed(() => store.getters['theme/themeConfig'])
  const availableThemes = computed(() => store.getters['theme/availableThemes'])

  // Theme change event listeners
  let themeChangeListeners = new Set()
  let systemPreferenceUnsubscribe = null

  /**
   * Initialize theme system
   * @returns {Promise<Object>} Initialization result
   */
  const initializeTheme = async () => {
    try {
      const result = await store.dispatch('theme/initializeTheme')

      if (result.success && watchSystem) {
        setupSystemPreferenceWatcher()
      }

      return result
    } catch (error) {
      console.error('Failed to initialize theme:', error)
      return { success: false, error: error.message }
    }
  }

  /**
   * Set theme preference
   * @param {'light' | 'dark' | 'auto'} theme Theme to set
   * @returns {Promise<Object>} Operation result
   */
  const setTheme = async (theme) => {
    try {
      const result = await store.dispatch('theme/setTheme', theme)

      if (result.success) {
        // Emit theme change event
        emitThemeChange(theme, effectiveTheme.value)
      }

      return result
    } catch (error) {
      console.error('Failed to set theme:', error)
      return { success: false, error: error.message }
    }
  }

  /**
   * Toggle between light and dark themes
   * @returns {Promise<Object>} Operation result
   */
  const toggleTheme = async () => {
    try {
      const result = await store.dispatch('theme/toggleTheme')

      if (result.success) {
        // Emit theme change event
        emitThemeChange(currentTheme.value, effectiveTheme.value)
      }

      return result
    } catch (error) {
      console.error('Failed to toggle theme:', error)
      return { success: false, error: error.message }
    }
  }

  /**
   * Reset theme to default (auto)
   * @returns {Promise<Object>} Operation result
   */
  const resetTheme = async () => {
    return setTheme('auto')
  }

  /**
   * Clear theme error
   */
  const clearError = () => {
    store.dispatch('theme/clearError')
  }

  /**
   * Add theme change event listener
   * @param {Function} callback Callback function to execute on theme change
   * @returns {Function} Unsubscribe function
   */
  const onThemeChange = (callback) => {
    if (typeof callback !== 'function') {
      throw new Error('Theme change callback must be a function')
    }

    themeChangeListeners.add(callback)

    // Return unsubscribe function
    return () => {
      themeChangeListeners.delete(callback)
    }
  }

  /**
   * Emit theme change event to all listeners
   * @param {string} theme Current theme preference
   * @param {string} effective Effective theme
   * @private
   */
  const emitThemeChange = (theme, effective) => {
    const eventData = {
      theme,
      effective,
      timestamp: Date.now()
    }

    // Call all registered listeners
    themeChangeListeners.forEach(callback => {
      try {
        callback(eventData)
      } catch (error) {
        console.error('Error in theme change callback:', error)
      }
    })

    // Also emit DOM event for non-Vue components
    window.dispatchEvent(new CustomEvent('vue-theme-changed', {
      detail: eventData
    }))
  }

  /**
   * Setup system preference watcher
   * @private
   */
  const setupSystemPreferenceWatcher = () => {
    if (systemPreferenceUnsubscribe) {
      systemPreferenceUnsubscribe()
    }

    systemPreferenceUnsubscribe = themeService.watchSystemPreference((newPreference, previousPreference) => {
      store.dispatch('theme/updateSystemPreference', { 
        newPreference, 
        previousPreference 
      })
    })
  }

  /**
   * Get theme icon for current theme
   * @returns {string} Icon name
   */
  const getThemeIcon = computed(() => {
    const config = themeConfig.value
    return config.themes[currentTheme.value]?.icon || 'monitor'
  })

  /**
   * Get theme display name
   * @returns {string} Display name
   */
  const getThemeName = computed(() => {
    const config = themeConfig.value
    return config.themes[currentTheme.value]?.name || 'Auto'
  })

  /**
   * Get next theme in cycle (for toggle button)
   * @returns {string} Next theme
   */
  const getNextTheme = computed(() => {
    const current = effectiveTheme.value
    return current === 'light' ? 'dark' : 'light'
  })

  /**
   * Check if theme is available
   * @param {string} theme Theme to check
   * @returns {boolean} Whether theme is available
   */
  const isThemeAvailable = (theme) => {
    return availableThemes.value.includes(theme)
  }

  /**
   * Get CSS class for current theme
   * @returns {string} CSS class name
   */
  const getThemeClass = computed(() => {
    return `theme-${effectiveTheme.value}`
  })

  /**
   * Watch for effective theme changes and emit events
   */
  watch(effectiveTheme, (newTheme, oldTheme) => {
    if (oldTheme && newTheme !== oldTheme) {
      emitThemeChange(currentTheme.value, newTheme)
    }
  })

  /**
   * Cleanup function
   */
  const cleanup = () => {
    if (systemPreferenceUnsubscribe) {
      systemPreferenceUnsubscribe()
      systemPreferenceUnsubscribe = null
    }
    themeChangeListeners.clear()
  }

  // Lifecycle hooks
  onMounted(async () => {
    if (autoInit && !isInitialized.value) {
      await initializeTheme()
    }
  })

  onUnmounted(() => {
    cleanup()
  })

  return {
    // Reactive state
    currentTheme,
    systemPreference,
    effectiveTheme,
    isInitialized,
    isChanging,
    hasError,
    error,

    // Computed helpers
    isDarkTheme,
    isLightTheme,
    isAutoTheme,
    hasManualOverride,
    themeConfig,
    availableThemes,
    getThemeIcon,
    getThemeName,
    getNextTheme,
    getThemeClass,

    // Actions
    initializeTheme,
    setTheme,
    toggleTheme,
    resetTheme,
    clearError,

    // Event handling
    onThemeChange,

    // Utilities
    isThemeAvailable,
    cleanup
  }
}

/**
 * Global theme composable instance
 * Provides a shared theme state across the application
 */
let globalThemeInstance = null

export function useGlobalTheme() {
  if (!globalThemeInstance) {
    globalThemeInstance = useTheme({
      autoInit: true,
      watchSystem: true
    })
  }
  return globalThemeInstance
}

/**
 * Theme preference hook for components that only need to read theme state
 * Lighter weight alternative to full useTheme composable
 * @returns {Object} Read-only theme state
 */
export function useThemeState() {
  const store = useStore()

  return {
    currentTheme: computed(() => store.getters['theme/currentTheme']),
    effectiveTheme: computed(() => store.getters['theme/effectiveTheme']),
    isDarkTheme: computed(() => store.getters['theme/isDarkTheme']),
    isLightTheme: computed(() => store.getters['theme/isLightTheme']),
    isAutoTheme: computed(() => store.getters['theme/isAutoTheme']),
    isInitialized: computed(() => store.getters['theme/isInitialized'])
  }
}

/**
 * Theme toggle hook for simple toggle functionality
 * @returns {Object} Toggle-specific interface
 */
export function useThemeToggle() {
  const store = useStore()

  const effectiveTheme = computed(() => store.getters['theme/effectiveTheme'])
  const isChanging = computed(() => store.getters['theme/isChanging'])

  const toggle = async () => {
    return store.dispatch('theme/toggleTheme')
  }

  return {
    effectiveTheme,
    isChanging,
    toggle
  }
}

export default useTheme
