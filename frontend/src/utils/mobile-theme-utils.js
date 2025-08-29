/**
 * Mobile Theme Utilities
 * Provides mobile-specific theme functionality and optimizations
 */

/**
 * Detects if the device is a mobile device
 * @returns {boolean} True if mobile device
 */
export function isMobileDevice() {
  // Check for touch support
  const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0

  // Check user agent for mobile indicators
  const mobileRegex = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i
  const isMobileUA = mobileRegex.test(navigator.userAgent)

  // Check viewport width
  const isSmallScreen = window.innerWidth <= 768

  // Check for coarse pointer (touch)
  const hasCoarsePointer = window.matchMedia('(pointer: coarse)').matches

  return hasTouch || isMobileUA || (isSmallScreen && hasCoarsePointer)
}

/**
 * Detects if the device is a tablet
 * @returns {boolean} True if tablet device
 */
export function isTabletDevice() {
  const tabletRegex = /iPad|Android(?!.*Mobile)/i
  const isTabletUA = tabletRegex.test(navigator.userAgent)
  
  const isTabletSize = window.innerWidth >= 768 && window.innerWidth <= 1024
  const hasTouch = 'ontouchstart' in window
  
  return isTabletUA || (isTabletSize && hasTouch)
}

/**
 * Gets the current device type
 * @returns {string} 'mobile', 'tablet', or 'desktop'
 */
export function getDeviceType() {
  if (isMobileDevice() && !isTabletDevice()) {
    return 'mobile'
  } else if (isTabletDevice()) {
    return 'tablet'
  } else {
    return 'desktop'
  }
}

/**
 * Checks if the device supports system theme detection
 * @returns {boolean} True if system theme detection is supported
 */
export function supportsSystemThemeDetection() {
  return window.matchMedia && typeof window.matchMedia === 'function'
}

/**
 * Gets the system theme preference
 * @returns {string} 'light', 'dark', or 'unknown'
 */
export function getSystemThemePreference() {
  if (!supportsSystemThemeDetection()) {
    return 'unknown'
  }

  try {
    const darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)')
    return darkModeQuery.matches ? 'dark' : 'light'
  } catch (error) {
    console.warn('Failed to detect system theme preference:', error)
    return 'unknown'
  }
}

/**
 * Watches for system theme changes
 * @param {Function} callback - Callback function to call when theme changes
 * @returns {Function} Cleanup function to remove the listener
 */
export function watchSystemThemeChanges(callback) {
  if (!supportsSystemThemeDetection()) {
    return () => {} // Return empty cleanup function
  }

  try {
    const darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)')
    
    const handleChange = (event) => {
      const newTheme = event.matches ? 'dark' : 'light'
      callback(newTheme)
    }

    // Use addEventListener if available, fallback to addListener
    if (darkModeQuery.addEventListener) {
      darkModeQuery.addEventListener('change', handleChange)
      return () => darkModeQuery.removeEventListener('change', handleChange)
    } else if (darkModeQuery.addListener) {
      darkModeQuery.addListener(handleChange)
      return () => darkModeQuery.removeListener(handleChange)
    }
  } catch (error) {
    console.warn('Failed to watch system theme changes:', error)
  }

  return () => {} // Return empty cleanup function
}

/**
 * Checks if the device supports localStorage
 * @returns {boolean} True if localStorage is supported and available
 */
export function supportsLocalStorage() {
  try {
    const testKey = '__theme_storage_test__'
    localStorage.setItem(testKey, 'test')
    localStorage.removeItem(testKey)
    return true
  } catch (error) {
    return false
  }
}

/**
 * Gets theme preference from storage with mobile-specific fallbacks
 * @param {string} key - Storage key
 * @returns {string|null} Theme preference or null if not found
 */
export function getThemeFromStorage(key) {
  // Try localStorage first
  if (supportsLocalStorage()) {
    try {
      return localStorage.getItem(key)
    } catch (error) {
      console.warn('Failed to read from localStorage:', error)
    }
  }

  // Fallback to sessionStorage
  try {
    return sessionStorage.getItem(key)
  } catch (error) {
    console.warn('Failed to read from sessionStorage:', error)
  }

  // Fallback to cookies
  try {
    const cookies = document.cookie.split(';')
    for (const cookie of cookies) {
      const [name, value] = cookie.trim().split('=')
      if (name === key) {
        return decodeURIComponent(value)
      }
    }
  } catch (error) {
    console.warn('Failed to read from cookies:', error)
  }

  return null
}

/**
 * Sets theme preference in storage with mobile-specific fallbacks
 * @param {string} key - Storage key
 * @param {string} value - Theme value
 * @returns {boolean} True if successfully stored
 */
export function setThemeInStorage(key, value) {
  // Try localStorage first
  if (supportsLocalStorage()) {
    try {
      localStorage.setItem(key, value)
      return true
    } catch (error) {
      console.warn('Failed to write to localStorage:', error)
    }
  }

  // Fallback to sessionStorage
  try {
    sessionStorage.setItem(key, value)
    return true
  } catch (error) {
    console.warn('Failed to write to sessionStorage:', error)
  }

  // Fallback to cookies
  try {
    const expires = new Date()
    expires.setFullYear(expires.getFullYear() + 1) // 1 year expiry
    document.cookie = `${key}=${encodeURIComponent(value)}; expires=${expires.toUTCString()}; path=/; SameSite=Strict`
    return true
  } catch (error) {
    console.warn('Failed to write to cookies:', error)
  }

  return false
}

/**
 * Optimizes theme toggle for mobile devices
 * @param {HTMLElement} toggleElement - Theme toggle element
 */
export function optimizeThemeToggleForMobile(toggleElement) {
  if (!toggleElement || !isMobileDevice()) {
    return
  }

  // Add mobile-specific classes
  toggleElement.classList.add('mobile-optimized')

  // Ensure minimum touch target size
  const computedStyle = window.getComputedStyle(toggleElement)
  const width = parseFloat(computedStyle.width)
  const height = parseFloat(computedStyle.height)

  if (width < 44 || height < 44) {
    toggleElement.style.minWidth = '44px'
    toggleElement.style.minHeight = '44px'
  }

  // Add touch-specific attributes
  toggleElement.style.touchAction = 'manipulation'
  toggleElement.style.webkitTapHighlightColor = 'transparent'
  toggleElement.style.userSelect = 'none'

  // Prevent zoom on double-tap (iOS)
  toggleElement.style.webkitTouchCallout = 'none'
  toggleElement.style.webkitUserSelect = 'none'
}

/**
 * Handles mobile-specific theme change animations
 * @param {HTMLElement} element - Element to animate
 * @param {string} newTheme - New theme name
 */
export function animateThemeChangeOnMobile(element, newTheme) {
  if (!element || !isMobileDevice()) {
    return
  }

  // Check for reduced motion preference
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (prefersReducedMotion) {
    return
  }

  // Add animation class
  element.classList.add('theme-changing')

  // Remove animation class after animation completes
  setTimeout(() => {
    element.classList.remove('theme-changing')
  }, 300)
}

/**
 * Provides haptic feedback for theme changes on mobile
 * @param {string} type - Type of haptic feedback ('light', 'medium', 'heavy')
 */
export function provideHapticFeedback(type = 'light') {
  if (!isMobileDevice() || !navigator.vibrate) {
    return
  }

  // Vibration patterns for different feedback types
  const patterns = {
    light: [10],
    medium: [20],
    heavy: [30],
    success: [10, 50, 10],
    error: [50, 50, 50]
  }

  const pattern = patterns[type] || patterns.light

  try {
    navigator.vibrate(pattern)
  } catch (error) {
    console.warn('Haptic feedback not supported:', error)
  }
}

/**
 * Checks if the device is in landscape orientation
 * @returns {boolean} True if in landscape mode
 */
export function isLandscapeOrientation() {
  return window.innerWidth > window.innerHeight
}

/**
 * Watches for orientation changes
 * @param {Function} callback - Callback function to call when orientation changes
 * @returns {Function} Cleanup function to remove the listener
 */
export function watchOrientationChanges(callback) {
  const handleOrientationChange = () => {
    // Use setTimeout to ensure dimensions are updated
    setTimeout(() => {
      const isLandscape = isLandscapeOrientation()
      callback(isLandscape)
    }, 100)
  }

  // Listen for orientation change events
  window.addEventListener('orientationchange', handleOrientationChange)
  window.addEventListener('resize', handleOrientationChange)

  // Return cleanup function
  return () => {
    window.removeEventListener('orientationchange', handleOrientationChange)
    window.removeEventListener('resize', handleOrientationChange)
  }
}

/**
 * Detects if the app is running in PWA mode
 * @returns {boolean} True if running as PWA
 */
export function isPWAMode() {
  // Check for standalone mode (iOS)
  if (window.navigator.standalone) {
    return true
  }

  // Check for display-mode: standalone (Android)
  if (window.matchMedia('(display-mode: standalone)').matches) {
    return true
  }

  // Check for display-mode: fullscreen
  if (window.matchMedia('(display-mode: fullscreen)').matches) {
    return true
  }

  return false
}

/**
 * Updates PWA theme color based on current theme
 * @param {string} theme - Current theme ('light' or 'dark')
 */
export function updatePWAThemeColor(theme) {
  if (!isPWAMode()) {
    return
  }

  const themeColorMeta = document.querySelector('meta[name="theme-color"]')
  if (!themeColorMeta) {
    return
  }

  // Get theme color from CSS variables
  const root = document.documentElement
  const themeColor = getComputedStyle(root).getPropertyValue('--color-bg-primary').trim()

  if (themeColor) {
    themeColorMeta.setAttribute('content', themeColor)
  }
}

/**
 * Checks network connectivity status
 * @returns {boolean} True if online
 */
export function isOnline() {
  return navigator.onLine
}

/**
 * Watches for network connectivity changes
 * @param {Function} callback - Callback function to call when connectivity changes
 * @returns {Function} Cleanup function to remove the listeners
 */
export function watchNetworkChanges(callback) {
  const handleOnline = () => callback(true)
  const handleOffline = () => callback(false)

  window.addEventListener('online', handleOnline)
  window.addEventListener('offline', handleOffline)

  return () => {
    window.removeEventListener('online', handleOnline)
    window.removeEventListener('offline', handleOffline)
  }
}

/**
 * Debounces theme changes to prevent rapid switching on mobile
 * @param {Function} func - Function to debounce
 * @param {number} delay - Delay in milliseconds
 * @returns {Function} Debounced function
 */
export function debounceThemeChange(func, delay = 300) {
  let timeoutId

  return function (...args) {
    clearTimeout(timeoutId)
    timeoutId = setTimeout(() => func.apply(this, args), delay)
  }
}

/**
 * Gets mobile-specific theme configuration
 * @returns {Object} Mobile theme configuration
 */
export function getMobileThemeConfig() {
  const deviceType = getDeviceType()
  
  return {
    deviceType,
    isMobile: deviceType === 'mobile',
    isTablet: deviceType === 'tablet',
    supportsSystemTheme: supportsSystemThemeDetection(),
    supportsStorage: supportsLocalStorage(),
    supportsHaptics: !!navigator.vibrate,
    isPWA: isPWAMode(),
    isOnline: isOnline(),
    isLandscape: isLandscapeOrientation(),
    prefersReducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    prefersHighContrast: window.matchMedia('(prefers-contrast: high)').matches
  }
}

/**
 * Initializes mobile theme optimizations
 * @param {Object} options - Configuration options
 */
export function initializeMobileThemeOptimizations(options = {}) {
  const config = getMobileThemeConfig()
  
  if (!config.isMobile && !config.isTablet) {
    return // Skip mobile optimizations on desktop
  }

  // Add mobile theme CSS if not already loaded
  if (!document.querySelector('link[href*="mobile-theme-optimizations"]')) {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = '/src/assets/css/mobile-theme-optimizations.css'
    document.head.appendChild(link)
  }

  // Add device type class to body
  document.body.classList.add(`device-${config.deviceType}`)

  // Add PWA class if applicable
  if (config.isPWA) {
    document.body.classList.add('pwa-mode')
  }

  // Add orientation class
  document.body.classList.add(config.isLandscape ? 'landscape' : 'portrait')

  // Watch for orientation changes
  const orientationCleanup = watchOrientationChanges((isLandscape) => {
    document.body.classList.toggle('landscape', isLandscape)
    document.body.classList.toggle('portrait', !isLandscape)
  })

  // Watch for network changes
  const networkCleanup = watchNetworkChanges((isOnline) => {
    document.body.classList.toggle('offline', !isOnline)
    
    // Update theme toggles with offline state
    const themeToggles = document.querySelectorAll('.theme-toggle')
    themeToggles.forEach(toggle => {
      toggle.classList.toggle('theme-toggle--offline', !isOnline)
    })
  })

  // Return cleanup function
  return () => {
    orientationCleanup()
    networkCleanup()
  }
}

export default {
  isMobileDevice,
  isTabletDevice,
  getDeviceType,
  supportsSystemThemeDetection,
  getSystemThemePreference,
  watchSystemThemeChanges,
  supportsLocalStorage,
  getThemeFromStorage,
  setThemeInStorage,
  optimizeThemeToggleForMobile,
  animateThemeChangeOnMobile,
  provideHapticFeedback,
  isLandscapeOrientation,
  watchOrientationChanges,
  isPWAMode,
  updatePWAThemeColor,
  isOnline,
  watchNetworkChanges,
  debounceThemeChange,
  getMobileThemeConfig,
  initializeMobileThemeOptimizations
}