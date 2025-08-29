/**
 * Theme Detection and Management Service
 * Handles system preference detection, localStorage persistence, and theme validation
 */

const THEME_STORAGE_KEY = 'govnogit-theme-preference'
const THEME_STORAGE_VERSION = '1.0'
const VALID_THEMES = ['light', 'dark', 'auto']
const DEFAULT_THEME = 'auto'

class ThemeService {
  constructor() {
    this.mediaQuery = null
    this.systemPreferenceCallbacks = new Set()
    this.initialized = false
  }

  /**
   * Initialize the theme service
   */
  initialize() {
    if (this.initialized) return

    try {
      // Set up system preference detection
      if (typeof window !== 'undefined' && window.matchMedia) {
        this.mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
        
        // Store initial preference
        this.previousSystemPreference = this.mediaQuery.matches ? 'dark' : 'light'
        
        // Add event listener with proper binding
        const boundHandler = this.handleSystemPreferenceChange.bind(this)
        this.mediaQuery.addEventListener('change', boundHandler)
        
        // Store bound handler for cleanup
        this._boundHandler = boundHandler
        
        console.info(`Theme service initialized. System preference: ${this.previousSystemPreference}`)
      } else {
        console.warn('matchMedia not available, system preference detection disabled')
      }

      this.initialized = true
    } catch (error) {
      console.error('Failed to initialize theme service:', error)
      this.initialized = false
    }
  }

  /**
   * Get current system theme preference
   * @returns {'light' | 'dark'} System preference
   */
  getSystemPreference() {
    if (!this.mediaQuery) {
      this.mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    }
    return this.mediaQuery.matches ? 'dark' : 'light'
  }

  /**
   * Get stored theme preference from localStorage
   * @returns {'light' | 'dark' | 'auto' | null} Stored preference or null if not found
   */
  getStoredTheme() {
    if (!this.isLocalStorageAvailable()) {
      return null
    }

    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY)
      if (!stored) return null

      const parsed = JSON.parse(stored)

      // Handle legacy format (just a string)
      if (typeof parsed === 'string') {
        if (this.isValidTheme(parsed)) {
          // Migrate to new format
          this.setStoredTheme(parsed)
          return parsed
        } else {
          this.clearStoredTheme()
          return null
        }
      }

      // Handle current format (object)
      if (typeof parsed === 'object' && parsed !== null) {
        // Check version compatibility
        if (parsed.version !== THEME_STORAGE_VERSION) {
          console.info(`Migrating theme storage from version ${parsed.version} to ${THEME_STORAGE_VERSION}`)
          
          // For now, we only support migration from any version to current
          // In the future, we could add specific migration logic here
          if (this.isValidTheme(parsed.theme)) {
            // Migrate to current version
            this.setStoredTheme(parsed.theme)
            return parsed.theme
          } else {
            this.clearStoredTheme()
            return null
          }
        }

        // Validate theme value
        if (!this.isValidTheme(parsed.theme)) {
          console.warn('Invalid theme in stored data:', parsed.theme)
          this.clearStoredTheme()
          return null
        }

        // Check if data is too old (older than 1 year)
        const oneYearAgo = Date.now() - (365 * 24 * 60 * 60 * 1000)
        if (parsed.timestamp && parsed.timestamp < oneYearAgo) {
          console.info('Theme preference is very old, refreshing storage')
          this.setStoredTheme(parsed.theme)
        }

        return parsed.theme
      }

      // Invalid format
      console.warn('Invalid theme storage format:', parsed)
      this.clearStoredTheme()
      return null

    } catch (error) {
      console.warn('Failed to read theme preference from localStorage:', error)
      
      // Handle specific JSON parsing errors
      if (error instanceof SyntaxError) {
        console.warn('Corrupted theme data detected, clearing storage')
      }
      
      this.clearStoredTheme()
      return null
    }
  }

  /**
   * Store theme preference in localStorage
   * @param {'light' | 'dark' | 'auto'} theme Theme to store
   * @returns {boolean} Success status
   */
  setStoredTheme(theme) {
    if (!this.isValidTheme(theme)) {
      console.warn('Invalid theme value:', theme)
      return false
    }

    try {
      const data = {
        theme,
        version: THEME_STORAGE_VERSION,
        timestamp: Date.now(),
        userAgent: navigator.userAgent.substring(0, 100) // Store limited UA for debugging
      }
      
      // Test localStorage availability
      if (!this.isLocalStorageAvailable()) {
        console.warn('localStorage is not available')
        return false
      }

      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(data))
      
      // Verify the data was stored correctly
      const verification = localStorage.getItem(THEME_STORAGE_KEY)
      if (!verification) {
        console.warn('Failed to verify theme storage')
        return false
      }

      return true
    } catch (error) {
      console.warn('Failed to store theme preference:', error)
      
      // Handle specific localStorage errors
      if (error.name === 'QuotaExceededError') {
        console.warn('localStorage quota exceeded, attempting to clear old data')
        this.clearStoredTheme()
        
        // Try again with minimal data
        try {
          const minimalData = { theme, version: THEME_STORAGE_VERSION }
          localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(minimalData))
          return true
        } catch (retryError) {
          console.error('Failed to store theme even with minimal data:', retryError)
        }
      }
      
      return false
    }
  }

  /**
   * Clear stored theme preference
   * @returns {boolean} Success status
   */
  clearStoredTheme() {
    if (!this.isLocalStorageAvailable()) {
      return false
    }

    try {
      localStorage.removeItem(THEME_STORAGE_KEY)
      
      // Verify removal
      const verification = localStorage.getItem(THEME_STORAGE_KEY)
      if (verification !== null) {
        console.warn('Failed to verify theme storage removal')
        return false
      }
      
      return true
    } catch (error) {
      console.warn('Failed to clear theme preference:', error)
      return false
    }
  }

  /**
   * Get current effective theme (resolves 'auto' to actual theme)
   * @param {'light' | 'dark' | 'auto'} userTheme User's theme preference
   * @returns {'light' | 'dark'} Effective theme
   */
  getEffectiveTheme(userTheme = DEFAULT_THEME) {
    if (!this.isValidTheme(userTheme)) {
      userTheme = DEFAULT_THEME
    }

    if (userTheme === 'auto') {
      return this.getSystemPreference()
    }

    return userTheme
  }

  /**
   * Get current theme preference with fallback logic
   * @returns {'light' | 'dark' | 'auto'} Current theme preference
   */
  getCurrentTheme() {
    // Try stored preference first
    const stored = this.getStoredTheme()
    if (stored) {
      return stored
    }

    // Fall back to default
    return DEFAULT_THEME
  }

  /**
   * Initialize theme on app startup
   * @returns {Object} Theme initialization result
   */
  initializeTheme() {
    this.initialize()

    const storedTheme = this.getStoredTheme()
    const systemPreference = this.getSystemPreference()
    const currentTheme = storedTheme || DEFAULT_THEME
    const effectiveTheme = this.getEffectiveTheme(currentTheme)

    return {
      currentTheme,
      systemPreference,
      effectiveTheme,
      isStored: !!storedTheme
    }
  }

  /**
   * Watch for system preference changes
   * @param {Function} callback Callback to execute when system preference changes
   * @returns {Function} Unsubscribe function
   */
  watchSystemPreference(callback) {
    if (typeof callback !== 'function') {
      throw new Error('Callback must be a function')
    }

    this.initialize()
    this.systemPreferenceCallbacks.add(callback)

    // Immediately call callback with current preference
    try {
      callback(this.getSystemPreference())
    } catch (error) {
      console.error('Error in initial system preference callback:', error)
    }

    // Return unsubscribe function
    return () => {
      this.systemPreferenceCallbacks.delete(callback)
    }
  }

  /**
   * Handle system preference change
   * @private
   */
  handleSystemPreferenceChange(event) {
    const newPreference = event.matches ? 'dark' : 'light'
    const previousPreference = this.previousSystemPreference || this.getSystemPreference()

    // Only notify if preference actually changed
    if (newPreference !== previousPreference) {
      console.info(`System theme preference changed from ${previousPreference} to ${newPreference}`)
      
      // Store previous preference for comparison
      this.previousSystemPreference = newPreference

      // Notify all callbacks with both old and new preferences
      this.systemPreferenceCallbacks.forEach(callback => {
        try {
          callback(newPreference, previousPreference)
        } catch (error) {
          console.error('Error in system preference callback:', error)
        }
      })

      // Dispatch custom event for other parts of the app
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('system-theme-changed', {
          detail: { 
            newPreference, 
            previousPreference,
            timestamp: Date.now()
          }
        }))
      }
    }
  }

  /**
   * Check if localStorage is available and functional
   * @returns {boolean} Whether localStorage is available
   * @private
   */
  isLocalStorageAvailable() {
    try {
      const testKey = '__theme_storage_test__'
      const testValue = 'test'
      
      localStorage.setItem(testKey, testValue)
      const retrieved = localStorage.getItem(testKey)
      localStorage.removeItem(testKey)
      
      return retrieved === testValue
    } catch (error) {
      return false
    }
  }

  /**
   * Validate theme value
   * @param {string} theme Theme to validate
   * @returns {boolean} Whether theme is valid
   * @private
   */
  isValidTheme(theme) {
    return VALID_THEMES.includes(theme)
  }

  /**
   * Get available themes
   * @returns {Array<string>} Available theme options
   */
  getAvailableThemes() {
    return [...VALID_THEMES]
  }

  /**
   * Get storage information for debugging
   * @returns {Object} Storage information
   */
  getStorageInfo() {
    const info = {
      isAvailable: this.isLocalStorageAvailable(),
      key: THEME_STORAGE_KEY,
      version: THEME_STORAGE_VERSION,
      hasData: false,
      data: null,
      error: null
    }

    if (info.isAvailable) {
      try {
        const stored = localStorage.getItem(THEME_STORAGE_KEY)
        info.hasData = !!stored
        if (stored) {
          info.data = JSON.parse(stored)
        }
      } catch (error) {
        info.error = error.message
      }
    }

    return info
  }

  /**
   * Get theme configuration
   * @returns {Object} Theme configuration object
   */
  getThemeConfig() {
    return {
      themes: {
        light: {
          name: 'Light',
          icon: 'sun',
          cssClass: 'theme-light'
        },
        dark: {
          name: 'Dark',
          icon: 'moon',
          cssClass: 'theme-dark'
        },
        auto: {
          name: 'Auto',
          icon: 'monitor',
          cssClass: 'theme-auto'
        }
      },
      storage: {
        key: THEME_STORAGE_KEY,
        version: THEME_STORAGE_VERSION,
        available: this.isLocalStorageAvailable()
      },
      default: DEFAULT_THEME
    }
  }

  /**
   * Cleanup resources
   */
  destroy() {
    try {
      if (this.mediaQuery && this._boundHandler) {
        this.mediaQuery.removeEventListener('change', this._boundHandler)
        this._boundHandler = null
      }
      
      this.systemPreferenceCallbacks.clear()
      this.mediaQuery = null
      this.previousSystemPreference = null
      this.initialized = false
      
      console.info('Theme service destroyed')
    } catch (error) {
      console.error('Error during theme service cleanup:', error)
    }
  }
}

// Create singleton instance
const themeService = new ThemeService()

export default themeService
export { ThemeService }
