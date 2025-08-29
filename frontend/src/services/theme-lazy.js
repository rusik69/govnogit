/**
 * Lazy-loaded Theme Service
 * 
 * This module provides code-split theme functionality with dynamic imports
 * to reduce the initial bundle size.
 */

/**
 * Theme service loader with code splitting
 */
class ThemeServiceLoader {
  constructor() {
    this._themeService = null
    this._loadingPromise = null
    this._initialized = false
  }

  /**
   * Lazy load the theme service
   * @returns {Promise<ThemeService>} Theme service instance
   */
  async loadThemeService() {
    if (this._themeService) {
      return this._themeService
    }

    if (this._loadingPromise) {
      return this._loadingPromise
    }

    this._loadingPromise = this._loadThemeServiceInternal()
    return this._loadingPromise
  }

  /**
   * Internal theme service loading
   * @private
   */
  async _loadThemeServiceInternal() {
    try {
      // Dynamic import with webpack magic comment for chunk naming
      const { default: themeService } = await import(
        /* webpackChunkName: "theme-service" */
        /* webpackPreload: true */
        './theme.js'
      )

      this._themeService = themeService
      
      // Initialize if not already done
      if (!this._initialized) {
        this._themeService.initialize()
        this._initialized = true
      }

      return this._themeService
    } catch (error) {
      console.error('Failed to load theme service:', error)
      this._loadingPromise = null
      throw error
    }
  }

  /**
   * Get theme service synchronously (returns null if not loaded)
   * @returns {ThemeService|null} Theme service instance or null
   */
  getThemeServiceSync() {
    return this._themeService
  }

  /**
   * Check if theme service is loaded
   * @returns {boolean} Whether theme service is loaded
   */
  isLoaded() {
    return !!this._themeService
  }

  /**
   * Preload theme service without initializing
   * @returns {Promise<void>} Preload promise
   */
  async preload() {
    if (this._themeService || this._loadingPromise) {
      return
    }

    try {
      await this.loadThemeService()
    } catch (error) {
      // Silently fail preload
      console.warn('Theme service preload failed:', error)
    }
  }
}

// Create singleton loader
const themeServiceLoader = new ThemeServiceLoader()

/**
 * Lazy theme utilities that work without loading the full service
 */
export class LazyThemeUtils {
  /**
   * Get system preference without loading full service
   * @returns {'light' | 'dark'} System preference
   */
  static getSystemPreference() {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return 'light'
    }

    try {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
      return mediaQuery.matches ? 'dark' : 'light'
    } catch (error) {
      console.warn('Failed to detect system preference:', error)
      return 'light'
    }
  }

  /**
   * Get stored theme without loading full service
   * @returns {'light' | 'dark' | 'auto' | null} Stored theme or null
   */
  static getStoredTheme() {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null
    }

    try {
      const stored = localStorage.getItem('govnogit-theme-preference')
      if (!stored) return null

      const parsed = JSON.parse(stored)
      
      // Handle both legacy string format and new object format
      if (typeof parsed === 'string') {
        return ['light', 'dark', 'auto'].includes(parsed) ? parsed : null
      }

      if (typeof parsed === 'object' && parsed !== null && parsed.theme) {
        return ['light', 'dark', 'auto'].includes(parsed.theme) ? parsed.theme : null
      }

      return null
    } catch (error) {
      console.warn('Failed to read stored theme:', error)
      return null
    }
  }

  /**
   * Get effective theme without loading full service
   * @param {'light' | 'dark' | 'auto'} userTheme User theme preference
   * @returns {'light' | 'dark'} Effective theme
   */
  static getEffectiveTheme(userTheme = 'auto') {
    if (userTheme === 'auto') {
      return this.getSystemPreference()
    }
    return ['light', 'dark'].includes(userTheme) ? userTheme : 'light'
  }

  /**
   * Apply theme immediately without loading full service
   * @param {'light' | 'dark' | 'auto'} theme Theme to apply
   */
  static applyThemeImmediate(theme = null) {
    if (typeof document === 'undefined') return

    const currentTheme = theme || this.getStoredTheme() || 'auto'
    const effectiveTheme = this.getEffectiveTheme(currentTheme)

    // Apply theme attribute to document
    document.documentElement.setAttribute('data-theme', currentTheme)
    
    // Also apply effective theme class for CSS targeting
    document.documentElement.classList.remove('theme-light', 'theme-dark')
    document.documentElement.classList.add(`theme-${effectiveTheme}`)

    // Set color-scheme for browser UI
    document.documentElement.style.colorScheme = effectiveTheme
  }

  /**
   * Initialize minimal theme support before full service loads
   */
  static initializeMinimal() {
    // Apply theme immediately based on stored preference
    this.applyThemeImmediate()

    // Listen for system preference changes
    if (typeof window !== 'undefined' && window.matchMedia) {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
      
      const handleChange = () => {
        const storedTheme = this.getStoredTheme()
        if (!storedTheme || storedTheme === 'auto') {
          this.applyThemeImmediate('auto')
        }
      }

      mediaQuery.addEventListener('change', handleChange)
      
      // Store cleanup function
      window._themeCleanup = () => {
        mediaQuery.removeEventListener('change', handleChange)
      }
    }
  }
}

/**
 * Theme service proxy that handles lazy loading
 */
export class LazyThemeService {
  constructor() {
    this._loader = themeServiceLoader
  }

  /**
   * Initialize theme (loads service if needed)
   * @returns {Promise<Object>} Theme initialization result
   */
  async initialize() {
    const service = await this._loader.loadThemeService()
    return service.initializeTheme()
  }

  /**
   * Get current theme (loads service if needed)
   * @returns {Promise<string>} Current theme
   */
  async getCurrentTheme() {
    const service = await this._loader.loadThemeService()
    return service.getCurrentTheme()
  }

  /**
   * Set theme (loads service if needed)
   * @param {'light' | 'dark' | 'auto'} theme Theme to set
   * @returns {Promise<boolean>} Success status
   */
  async setTheme(theme) {
    const service = await this._loader.loadThemeService()
    const success = service.setStoredTheme(theme)
    
    if (success) {
      LazyThemeUtils.applyThemeImmediate(theme)
    }
    
    return success
  }

  /**
   * Toggle theme (loads service if needed)
   * @returns {Promise<string>} New theme
   */
  async toggleTheme() {
    const service = await this._loader.loadThemeService()
    const current = service.getCurrentTheme()
    
    let newTheme
    switch (current) {
      case 'light':
        newTheme = 'dark'
        break
      case 'dark':
        newTheme = 'light'
        break
      case 'auto':
        // Toggle to opposite of current system preference
        const systemPref = LazyThemeUtils.getSystemPreference()
        newTheme = systemPref === 'light' ? 'dark' : 'light'
        break
      default:
        newTheme = 'light'
    }
    
    await this.setTheme(newTheme)
    return newTheme
  }

  /**
   * Watch system preference (loads service if needed)
   * @param {Function} callback Callback function
   * @returns {Promise<Function>} Unsubscribe function
   */
  async watchSystemPreference(callback) {
    const service = await this._loader.loadThemeService()
    return service.watchSystemPreference(callback)
  }

  /**
   * Get theme config (loads service if needed)
   * @returns {Promise<Object>} Theme configuration
   */
  async getThemeConfig() {
    const service = await this._loader.loadThemeService()
    return service.getThemeConfig()
  }

  /**
   * Get effective theme synchronously (no service loading)
   * @param {string} theme Theme preference
   * @returns {'light' | 'dark'} Effective theme
   */
  getEffectiveThemeSync(theme) {
    return LazyThemeUtils.getEffectiveTheme(theme)
  }

  /**
   * Get system preference synchronously (no service loading)
   * @returns {'light' | 'dark'} System preference
   */
  getSystemPreferenceSync() {
    return LazyThemeUtils.getSystemPreference()
  }

  /**
   * Get stored theme synchronously (no service loading)
   * @returns {'light' | 'dark' | 'auto' | null} Stored theme
   */
  getStoredThemeSync() {
    return LazyThemeUtils.getStoredTheme()
  }

  /**
   * Preload theme service
   * @returns {Promise<void>} Preload promise
   */
  async preload() {
    return this._loader.preload()
  }

  /**
   * Check if service is loaded
   * @returns {boolean} Whether service is loaded
   */
  isLoaded() {
    return this._loader.isLoaded()
  }
}

// Export singleton instance
export const lazyThemeService = new LazyThemeService()

// Export utilities
export { LazyThemeUtils, themeServiceLoader }

// Initialize minimal theme support immediately
if (typeof window !== 'undefined') {
  LazyThemeUtils.initializeMinimal()
}