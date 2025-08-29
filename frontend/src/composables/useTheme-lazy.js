/**
 * Lazy-loaded Theme Composable
 * 
 * This composable provides theme functionality with code splitting
 * to reduce initial bundle size.
 */

import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import { lazyThemeService, LazyThemeUtils } from '@/services/theme-lazy'

/**
 * Lazy theme composable with code splitting
 * @param {Object} options Configuration options
 * @returns {Object} Theme composable interface
 */
export function useThemeLazy(options = {}) {
  const {
    immediate = true,
    preload = false,
    fallbackTheme = 'auto'
  } = options

  // Reactive state
  const currentTheme = ref(fallbackTheme)
  const systemPreference = ref('light')
  const isInitialized = ref(false)
  const isLoading = ref(false)
  const error = ref(null)

  // Computed properties
  const effectiveTheme = computed(() => {
    return LazyThemeUtils.getEffectiveTheme(currentTheme.value)
  })

  const isDark = computed(() => {
    return effectiveTheme.value === 'dark'
  })

  const isLight = computed(() => {
    return effectiveTheme.value === 'light'
  })

  const isAuto = computed(() => {
    return currentTheme.value === 'auto'
  })

  const themeIcon = computed(() => {
    switch (currentTheme.value) {
      case 'light':
        return 'sun'
      case 'dark':
        return 'moon'
      case 'auto':
        return 'monitor'
      default:
        return 'monitor'
    }
  })

  const themeLabel = computed(() => {
    switch (currentTheme.value) {
      case 'light':
        return 'Light Theme'
      case 'dark':
        return 'Dark Theme'
      case 'auto':
        return 'Auto Theme'
      default:
        return 'Auto Theme'
    }
  })

  // Internal state
  let systemPreferenceUnsubscribe = null
  let serviceLoaded = false

  /**
   * Initialize theme system
   */
  const initialize = async () => {
    if (isInitialized.value) return

    isLoading.value = true
    error.value = null

    try {
      // Get initial values synchronously (no service loading)
      const storedTheme = LazyThemeUtils.getStoredTheme()
      const sysPref = LazyThemeUtils.getSystemPreference()

      currentTheme.value = storedTheme || fallbackTheme
      systemPreference.value = sysPref

      // Apply theme immediately
      LazyThemeUtils.applyThemeImmediate(currentTheme.value)

      // Load full service if needed
      if (preload || immediate) {
        await loadFullService()
      }

      isInitialized.value = true
    } catch (err) {
      console.error('Failed to initialize theme:', err)
      error.value = err
      
      // Fallback to minimal functionality
      currentTheme.value = fallbackTheme
      systemPreference.value = LazyThemeUtils.getSystemPreference()
      LazyThemeUtils.applyThemeImmediate(currentTheme.value)
      isInitialized.value = true
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Load full theme service
   */
  const loadFullService = async () => {
    if (serviceLoaded) return

    try {
      const result = await lazyThemeService.initialize()
      
      // Update state with service data
      currentTheme.value = result.currentTheme
      systemPreference.value = result.systemPreference
      
      // Set up system preference watching
      systemPreferenceUnsubscribe = await lazyThemeService.watchSystemPreference(
        (newPreference) => {
          systemPreference.value = newPreference
          
          // Auto-update theme if in auto mode
          if (currentTheme.value === 'auto') {
            LazyThemeUtils.applyThemeImmediate('auto')
          }
        }
      )

      serviceLoaded = true
    } catch (err) {
      console.error('Failed to load full theme service:', err)
      throw err
    }
  }

  /**
   * Set theme preference
   * @param {'light' | 'dark' | 'auto'} theme Theme to set
   */
  const setTheme = async (theme) => {
    if (!['light', 'dark', 'auto'].includes(theme)) {
      console.warn('Invalid theme:', theme)
      return
    }

    const previousTheme = currentTheme.value
    currentTheme.value = theme

    try {
      // Apply theme immediately for instant feedback
      LazyThemeUtils.applyThemeImmediate(theme)

      // Persist with full service (load if needed)
      const success = await lazyThemeService.setTheme(theme)
      
      if (!success) {
        console.warn('Failed to persist theme preference')
        // Don't revert the theme as it's still applied visually
      }

      // Emit theme change event
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('theme-changed', {
          detail: { 
            theme, 
            previousTheme,
            effective: LazyThemeUtils.getEffectiveTheme(theme)
          }
        }))
      }

    } catch (err) {
      console.error('Failed to set theme:', err)
      error.value = err
      
      // Revert on error
      currentTheme.value = previousTheme
      LazyThemeUtils.applyThemeImmediate(previousTheme)
    }
  }

  /**
   * Toggle between light and dark themes
   */
  const toggleTheme = async () => {
    try {
      const newTheme = await lazyThemeService.toggleTheme()
      currentTheme.value = newTheme
    } catch (err) {
      console.error('Failed to toggle theme:', err)
      error.value = err
      
      // Fallback toggle logic
      const current = currentTheme.value
      let newTheme
      
      switch (current) {
        case 'light':
          newTheme = 'dark'
          break
        case 'dark':
          newTheme = 'light'
          break
        case 'auto':
          const sysPref = LazyThemeUtils.getSystemPreference()
          newTheme = sysPref === 'light' ? 'dark' : 'light'
          break
        default:
          newTheme = 'light'
      }
      
      await setTheme(newTheme)
    }
  }

  /**
   * Cycle through all available themes
   */
  const cycleTheme = async () => {
    const themes = ['light', 'dark', 'auto']
    const currentIndex = themes.indexOf(currentTheme.value)
    const nextIndex = (currentIndex + 1) % themes.length
    await setTheme(themes[nextIndex])
  }

  /**
   * Preload theme service without initializing
   */
  const preloadService = async () => {
    try {
      await lazyThemeService.preload()
    } catch (err) {
      console.warn('Failed to preload theme service:', err)
    }
  }

  /**
   * Get theme configuration
   */
  const getThemeConfig = async () => {
    try {
      return await lazyThemeService.getThemeConfig()
    } catch (err) {
      console.error('Failed to get theme config:', err)
      
      // Return fallback config
      return {
        themes: {
          light: { name: 'Light', icon: 'sun' },
          dark: { name: 'Dark', icon: 'moon' },
          auto: { name: 'Auto', icon: 'monitor' }
        },
        default: 'auto'
      }
    }
  }

  /**
   * Force refresh theme state
   */
  const refresh = async () => {
    if (serviceLoaded) {
      const result = await lazyThemeService.initialize()
      currentTheme.value = result.currentTheme
      systemPreference.value = result.systemPreference
    } else {
      const storedTheme = LazyThemeUtils.getStoredTheme()
      const sysPref = LazyThemeUtils.getSystemPreference()
      
      currentTheme.value = storedTheme || fallbackTheme
      systemPreference.value = sysPref
    }
    
    LazyThemeUtils.applyThemeImmediate(currentTheme.value)
  }

  /**
   * Cleanup resources
   */
  const cleanup = () => {
    if (systemPreferenceUnsubscribe) {
      systemPreferenceUnsubscribe()
      systemPreferenceUnsubscribe = null
    }
    
    if (typeof window !== 'undefined' && window._themeCleanup) {
      window._themeCleanup()
      delete window._themeCleanup
    }
  }

  // Lifecycle hooks
  onMounted(async () => {
    if (immediate) {
      await initialize()
    }
  })

  onUnmounted(() => {
    cleanup()
  })

  // Return composable interface
  return {
    // State
    currentTheme: computed(() => currentTheme.value),
    systemPreference: computed(() => systemPreference.value),
    effectiveTheme,
    isInitialized: computed(() => isInitialized.value),
    isLoading: computed(() => isLoading.value),
    error: computed(() => error.value),

    // Computed properties
    isDark,
    isLight,
    isAuto,
    themeIcon,
    themeLabel,

    // Methods
    initialize,
    setTheme,
    toggleTheme,
    cycleTheme,
    refresh,
    preloadService,
    getThemeConfig,

    // Utilities
    isServiceLoaded: () => serviceLoaded,
    getEffectiveTheme: LazyThemeUtils.getEffectiveTheme,
    getSystemPreference: LazyThemeUtils.getSystemPreference,
    getStoredTheme: LazyThemeUtils.getStoredTheme
  }
}

/**
 * Lightweight theme composable for components that only need basic theme info
 * This version doesn't load the full service and has minimal overhead
 */
export function useThemeLight() {
  const currentTheme = ref(LazyThemeUtils.getStoredTheme() || 'auto')
  const systemPreference = ref(LazyThemeUtils.getSystemPreference())

  const effectiveTheme = computed(() => {
    return LazyThemeUtils.getEffectiveTheme(currentTheme.value)
  })

  const isDark = computed(() => effectiveTheme.value === 'dark')
  const isLight = computed(() => effectiveTheme.value === 'light')

  // Listen for theme changes
  const handleThemeChange = (event) => {
    if (event.detail && event.detail.theme) {
      currentTheme.value = event.detail.theme
    }
  }

  const handleSystemChange = () => {
    systemPreference.value = LazyThemeUtils.getSystemPreference()
    if (currentTheme.value === 'auto') {
      // Force reactivity update
      currentTheme.value = 'auto'
    }
  }

  onMounted(() => {
    if (typeof window !== 'undefined') {
      window.addEventListener('theme-changed', handleThemeChange)
      
      // Listen for system preference changes
      if (window.matchMedia) {
        const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
        mediaQuery.addEventListener('change', handleSystemChange)
        
        // Store cleanup
        const cleanup = () => {
          window.removeEventListener('theme-changed', handleThemeChange)
          mediaQuery.removeEventListener('change', handleSystemChange)
        }
        
        onUnmounted(cleanup)
      }
    }
  })

  return {
    currentTheme: computed(() => currentTheme.value),
    systemPreference: computed(() => systemPreference.value),
    effectiveTheme,
    isDark,
    isLight
  }
}

// Export default as the full composable
export default useThemeLazy