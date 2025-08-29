/**
 * Accessibility Utilities
 *
 * This module provides utilities for improving accessibility in the application.
 */

/**
 * Manages focus for modal dialogs and overlays
 */
export class FocusManager {
  constructor() {
    this.focusableElements = [
      'a[href]',
      'button:not([disabled])',
      'input:not([disabled])',
      'select:not([disabled])',
      'textarea:not([disabled])',
      '[tabindex]:not([tabindex="-1"])',
      '[contenteditable="true"]'
    ].join(', ')

    this.previousFocus = null
    this.trapStack = []
  }

  /**
   * Trap focus within a container element
   * @param {HTMLElement} container - The container to trap focus within
   */
  trapFocus(container) {
    if (!container) return

    // Store the previously focused element
    this.previousFocus = document.activeElement
    this.trapStack.push(container)

    // Get all focusable elements within the container
    const focusableElements = container.querySelectorAll(this.focusableElements)
    const firstElement = focusableElements[0]
    const lastElement = focusableElements[focusableElements.length - 1]

    // Focus the first element
    if (firstElement) {
      firstElement.focus()
    }

    // Handle tab key navigation
    const handleTabKey = (event) => {
      if (event.key !== 'Tab') return

      if (event.shiftKey) {
        // Shift + Tab
        if (document.activeElement === firstElement) {
          event.preventDefault()
          lastElement?.focus()
        }
      } else {
        // Tab
        if (document.activeElement === lastElement) {
          event.preventDefault()
          firstElement?.focus()
        }
      }
    }

    // Handle escape key
    const handleEscapeKey = (event) => {
      if (event.key === 'Escape') {
        this.releaseFocus()
      }
    }

    container.addEventListener('keydown', handleTabKey)
    container.addEventListener('keydown', handleEscapeKey)

    // Store cleanup function
    container._focusTrapCleanup = () => {
      container.removeEventListener('keydown', handleTabKey)
      container.removeEventListener('keydown', handleEscapeKey)
    }
  }

  /**
   * Release focus trap and restore previous focus
   */
  releaseFocus() {
    const container = this.trapStack.pop()

    if (container && container._focusTrapCleanup) {
      container._focusTrapCleanup()
      delete container._focusTrapCleanup
    }

    // Restore focus to the previously focused element
    if (this.previousFocus && typeof this.previousFocus.focus === 'function') {
      this.previousFocus.focus()
    }

    this.previousFocus = null
  }

  /**
   * Release all focus traps
   */
  releaseAllFocus() {
    while (this.trapStack.length > 0) {
      this.releaseFocus()
    }
  }
}

/**
 * Manages ARIA live regions for screen reader announcements
 */
export class LiveRegionManager {
  constructor() {
    this.politeRegion = null
    this.assertiveRegion = null
    this.init()
  }

  init() {
    // Create polite live region
    this.politeRegion = document.createElement('div')
    this.politeRegion.setAttribute('aria-live', 'polite')
    this.politeRegion.setAttribute('aria-atomic', 'true')
    this.politeRegion.className = 'sr-only'
    this.politeRegion.id = 'live-region-polite'
    document.body.appendChild(this.politeRegion)

    // Create assertive live region
    this.assertiveRegion = document.createElement('div')
    this.assertiveRegion.setAttribute('aria-live', 'assertive')
    this.assertiveRegion.setAttribute('aria-atomic', 'true')
    this.assertiveRegion.className = 'sr-only'
    this.assertiveRegion.id = 'live-region-assertive'
    document.body.appendChild(this.assertiveRegion)
  }

  /**
   * Announce a message to screen readers
   * @param {string} message - The message to announce
   * @param {string} priority - 'polite' or 'assertive'
   */
  announce(message, priority = 'polite') {
    const region = priority === 'assertive' ? this.assertiveRegion : this.politeRegion

    if (region) {
      // Clear the region first
      region.textContent = ''

      // Add the message after a brief delay to ensure it's announced
      setTimeout(() => {
        region.textContent = message
      }, 100)

      // Clear the message after it's been announced
      setTimeout(() => {
        region.textContent = ''
      }, 1000)
    }
  }

  /**
   * Announce an error message
   * @param {string} message - The error message
   */
  announceError(message) {
    this.announce(`Error: ${message}`, 'assertive')
  }

  /**
   * Announce a success message
   * @param {string} message - The success message
   */
  announceSuccess(message) {
    this.announce(`Success: ${message}`, 'polite')
  }

  /**
   * Announce loading state
   * @param {string} message - The loading message
   */
  announceLoading(message) {
    this.announce(`Loading: ${message}`, 'polite')
  }
}

/**
 * Keyboard navigation utilities
 */
export class KeyboardNavigation {
  /**
   * Handle arrow key navigation for a list of elements
   * @param {Event} event - The keyboard event
   * @param {NodeList|Array} elements - The elements to navigate
   * @param {number} currentIndex - The current focused element index
   * @param {Function} onSelect - Callback when an element is selected
   */
  static handleArrowNavigation(event, elements, currentIndex, onSelect) {
    if (!elements || elements.length === 0) return currentIndex

    let newIndex = currentIndex

    switch (event.key) {
    case 'ArrowDown':
      event.preventDefault()
      newIndex = (currentIndex + 1) % elements.length
      break
    case 'ArrowUp':
      event.preventDefault()
      newIndex = currentIndex === 0 ? elements.length - 1 : currentIndex - 1
      break
    case 'Home':
      event.preventDefault()
      newIndex = 0
      break
    case 'End':
      event.preventDefault()
      newIndex = elements.length - 1
      break
    case 'Enter':
    case ' ':
      event.preventDefault()
      if (onSelect && elements[currentIndex]) {
        onSelect(elements[currentIndex], currentIndex)
      }
      return currentIndex
    default:
      return currentIndex
    }

    // Focus the new element
    if (elements[newIndex] && typeof elements[newIndex].focus === 'function') {
      elements[newIndex].focus()
    }

    return newIndex
  }

  /**
   * Handle grid navigation (2D arrow key navigation)
   * @param {Event} event - The keyboard event
   * @param {Array} grid - 2D array of elements
   * @param {Object} position - Current position {row, col}
   * @param {Function} onSelect - Callback when an element is selected
   */
  static handleGridNavigation(event, grid, position, onSelect) {
    if (!grid || grid.length === 0) return position

    let { row, col } = position
    const maxRow = grid.length - 1
    const maxCol = grid[0] ? grid[0].length - 1 : 0

    switch (event.key) {
    case 'ArrowDown':
      event.preventDefault()
      row = Math.min(row + 1, maxRow)
      break
    case 'ArrowUp':
      event.preventDefault()
      row = Math.max(row - 1, 0)
      break
    case 'ArrowRight':
      event.preventDefault()
      col = Math.min(col + 1, maxCol)
      break
    case 'ArrowLeft':
      event.preventDefault()
      col = Math.max(col - 1, 0)
      break
    case 'Home':
      event.preventDefault()
      col = 0
      break
    case 'End':
      event.preventDefault()
      col = maxCol
      break
    case 'Enter':
    case ' ':
      event.preventDefault()
      if (onSelect && grid[row] && grid[row][col]) {
        onSelect(grid[row][col], { row, col })
      }
      return position
    default:
      return position
    }

    // Focus the new element
    if (grid[row] && grid[row][col] && typeof grid[row][col].focus === 'function') {
      grid[row][col].focus()
    }

    return { row, col }
  }
}

/**
 * Color contrast utilities
 */
export class ColorContrast {
  /**
   * Calculate the relative luminance of a color
   * @param {string} color - Hex color string
   * @returns {number} Relative luminance
   */
  static getLuminance(color) {
    const hex = color.replace('#', '')
    const r = parseInt(hex.substr(0, 2), 16) / 255
    const g = parseInt(hex.substr(2, 2), 16) / 255
    const b = parseInt(hex.substr(4, 2), 16) / 255

    const sRGB = [r, g, b].map(c => {
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
    })

    return 0.2126 * sRGB[0] + 0.7152 * sRGB[1] + 0.0722 * sRGB[2]
  }

  /**
   * Calculate contrast ratio between two colors
   * @param {string} color1 - First color (hex)
   * @param {string} color2 - Second color (hex)
   * @returns {number} Contrast ratio
   */
  static getContrastRatio(color1, color2) {
    const lum1 = this.getLuminance(color1)
    const lum2 = this.getLuminance(color2)
    const brightest = Math.max(lum1, lum2)
    const darkest = Math.min(lum1, lum2)
    return (brightest + 0.05) / (darkest + 0.05)
  }

  /**
   * Check if color combination meets WCAG contrast requirements
   * @param {string} foreground - Foreground color (hex)
   * @param {string} background - Background color (hex)
   * @param {string} level - WCAG level ('AA' or 'AAA')
   * @param {string} size - Text size ('normal' or 'large')
   * @returns {boolean} Whether the combination meets requirements
   */
  static meetsWCAG(foreground, background, level = 'AA', size = 'normal') {
    const ratio = this.getContrastRatio(foreground, background)

    if (level === 'AAA') {
      return size === 'large' ? ratio >= 4.5 : ratio >= 7
    } else {
      return size === 'large' ? ratio >= 3 : ratio >= 4.5
    }
  }
}

/**
 * Screen reader utilities
 */
export class ScreenReaderUtils {
  /**
   * Generate descriptive text for form validation
   * @param {Object} field - Field configuration
   * @param {Array} errors - Array of error messages
   * @returns {string} Descriptive text
   */
  static getFieldDescription(field, errors = []) {
    let description = ''

    if (field.required) {
      description += 'Required field. '
    }

    if (field.type === 'password') {
      description += 'Password field. '
    }

    if (field.minLength) {
      description += `Minimum ${field.minLength} characters. `
    }

    if (field.maxLength) {
      description += `Maximum ${field.maxLength} characters. `
    }

    if (errors.length > 0) {
      description += `Errors: ${errors.join(', ')}. `
    }

    return description.trim()
  }

  /**
   * Generate descriptive text for buttons
   * @param {string} action - The action the button performs
   * @param {string} target - The target of the action
   * @param {string} state - Current state (loading, disabled, etc.)
   * @returns {string} Descriptive text
   */
  static getButtonDescription(action, target = '', state = '') {
    let description = action

    if (target) {
      description += ` ${target}`
    }

    if (state === 'loading') {
      description += ', currently loading'
    } else if (state === 'disabled') {
      description += ', currently disabled'
    }

    return description
  }

  /**
   * Generate descriptive text for data tables
   * @param {number} totalRows - Total number of rows
   * @param {number} totalColumns - Total number of columns
   * @param {string} caption - Table caption
   * @returns {string} Descriptive text
   */
  static getTableDescription(totalRows, totalColumns, caption = '') {
    let description = `Table with ${totalRows} rows and ${totalColumns} columns`

    if (caption) {
      description += `: ${caption}`
    }

    return description
  }
}

// Create global instances
export const focusManager = new FocusManager()
export const liveRegionManager = new LiveRegionManager()

/**
 * Mobile accessibility utilities
 */
export class MobileAccessibility {
  constructor() {
    this.touchStartTime = 0
    this.isTouch = false
    this.init()
  }

  init() {
    // Detect touch capability
    this.isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0

    // Add touch-specific classes
    if (this.isTouch) {
      document.body.classList.add('touch-device')
    }

    // Handle touch vs mouse interactions
    document.addEventListener('touchstart', this.handleTouchStart.bind(this))
    document.addEventListener('mousedown', this.handleMouseDown.bind(this))
  }

  handleTouchStart() {
    this.touchStartTime = Date.now()
    document.body.classList.add('using-touch')
    document.body.classList.remove('using-mouse')
  }

  handleMouseDown() {
    // Only treat as mouse if it's not immediately after a touch
    if (Date.now() - this.touchStartTime > 500) {
      document.body.classList.add('using-mouse')
      document.body.classList.remove('using-touch')
    }
  }

  /**
   * Optimize form inputs for mobile
   * @param {HTMLElement} form - The form element to optimize
   */
  optimizeFormForMobile(form) {
    if (!form) return

    const inputs = form.querySelectorAll('input, select, textarea')

    inputs.forEach(input => {
      // Prevent zoom on iOS
      if (input.type === 'text' || input.type === 'email' || input.type === 'password') {
        if (parseFloat(getComputedStyle(input).fontSize) < 16) {
          input.style.fontSize = '16px'
        }
      }

      // Add touch-friendly styling
      input.style.minHeight = '44px'

      // Improve autocomplete
      if (input.type === 'email') {
        input.setAttribute('autocomplete', 'email')
        input.setAttribute('inputmode', 'email')
      }

      if (input.type === 'tel') {
        input.setAttribute('inputmode', 'tel')
      }

      if (input.name && input.name.includes('search')) {
        input.setAttribute('inputmode', 'search')
      }
    })
  }

  /**
   * Add swipe gesture support
   * @param {HTMLElement} element - Element to add swipe support to
   * @param {Function} onSwipe - Callback function (direction, distance)
   */
  addSwipeSupport(element, onSwipe) {
    if (!element || !this.isTouch) return

    let startX = 0
    let startY = 0
    let startTime = 0

    const handleTouchStart = (e) => {
      const touch = e.touches[0]
      startX = touch.clientX
      startY = touch.clientY
      startTime = Date.now()
    }

    const handleTouchEnd = (e) => {
      const touch = e.changedTouches[0]
      const endX = touch.clientX
      const endY = touch.clientY
      const endTime = Date.now()

      const deltaX = endX - startX
      const deltaY = endY - startY
      const deltaTime = endTime - startTime

      // Minimum swipe distance and maximum time
      const minDistance = 50
      const maxTime = 300

      if (deltaTime > maxTime) return

      const absX = Math.abs(deltaX)
      const absY = Math.abs(deltaY)

      if (absX > minDistance && absX > absY) {
        // Horizontal swipe
        const direction = deltaX > 0 ? 'right' : 'left'
        onSwipe(direction, absX)
      } else if (absY > minDistance && absY > absX) {
        // Vertical swipe
        const direction = deltaY > 0 ? 'down' : 'up'
        onSwipe(direction, absY)
      }
    }

    element.addEventListener('touchstart', handleTouchStart, { passive: true })
    element.addEventListener('touchend', handleTouchEnd, { passive: true })

    // Return cleanup function
    return () => {
      element.removeEventListener('touchstart', handleTouchStart)
      element.removeEventListener('touchend', handleTouchEnd)
    }
  }

  /**
   * Optimize table for mobile viewing
   * @param {HTMLElement} table - Table element to optimize
   */
  optimizeTableForMobile(table) {
    if (!table) return

    // Add responsive wrapper if not exists
    if (!table.parentElement.classList.contains('table-responsive')) {
      const wrapper = document.createElement('div')
      wrapper.className = 'table-responsive'
      table.parentElement.insertBefore(wrapper, table)
      wrapper.appendChild(table)
    }

    // Add mobile-friendly attributes
    table.setAttribute('role', 'table')

    const headers = table.querySelectorAll('th')
    const rows = table.querySelectorAll('tbody tr')

    headers.forEach((header, index) => {
      header.setAttribute('scope', 'col')

      // Add data attributes for mobile styling
      rows.forEach(row => {
        const cell = row.cells[index]
        if (cell) {
          cell.setAttribute('data-label', header.textContent.trim())
        }
      })
    })
  }
}

/**
 * Progressive Web App utilities
 */
export class PWAUtils {
  constructor() {
    this.isStandalone = false
    this.init()
  }

  init() {
    // Detect PWA mode
    this.isStandalone = window.matchMedia('(display-mode: standalone)').matches ||
                      window.navigator.standalone === true

    if (this.isStandalone) {
      document.body.classList.add('pwa-standalone')
    }

    // Handle safe area insets
    this.handleSafeAreaInsets()
  }

  handleSafeAreaInsets() {
    // Add CSS custom properties for safe area insets
    const root = document.documentElement

    // Set fallback values
    root.style.setProperty('--safe-area-inset-top', '0px')
    root.style.setProperty('--safe-area-inset-right', '0px')
    root.style.setProperty('--safe-area-inset-bottom', '0px')
    root.style.setProperty('--safe-area-inset-left', '0px')

    // Update with actual values if available
    if (CSS.supports('padding: env(safe-area-inset-top)')) {
      root.style.setProperty('--safe-area-inset-top', 'env(safe-area-inset-top)')
      root.style.setProperty('--safe-area-inset-right', 'env(safe-area-inset-right)')
      root.style.setProperty('--safe-area-inset-bottom', 'env(safe-area-inset-bottom)')
      root.style.setProperty('--safe-area-inset-left', 'env(safe-area-inset-left)')
    }
  }

  /**
   * Add install prompt functionality
   * @param {Function} onInstallPrompt - Callback when install is available
   */
  addInstallPrompt(onInstallPrompt) {
    let deferredPrompt = null

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault()
      deferredPrompt = e

      if (onInstallPrompt) {
        onInstallPrompt(() => {
          if (deferredPrompt) {
            deferredPrompt.prompt()
            deferredPrompt.userChoice.then((choiceResult) => {
              deferredPrompt = null
            })
          }
        })
      }
    })
  }
}

/**
 * Responsive image utilities
 */
export class ResponsiveImages {
  /**
   * Optimize images for different screen densities
   * @param {HTMLElement} container - Container to optimize images in
   */
  static optimizeImages(container = document) {
    const images = container.querySelectorAll('img[data-src]')

    if ('IntersectionObserver' in window) {
      const imageObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            const img = entry.target
            img.src = img.dataset.src
            img.classList.remove('lazy')
            imageObserver.unobserve(img)
          }
        })
      })

      images.forEach(img => {
        img.classList.add('lazy')
        imageObserver.observe(img)
      })
    } else {
      // Fallback for older browsers
      images.forEach(img => {
        img.src = img.dataset.src
      })
    }
  }

  /**
   * Generate responsive image srcset
   * @param {string} baseUrl - Base image URL
   * @param {Array} sizes - Array of sizes [width, height]
   * @returns {string} srcset string
   */
  static generateSrcSet(baseUrl, sizes) {
    return sizes.map(([width, height]) => {
      const url = baseUrl.replace(/\.(jpg|jpeg|png|webp)$/i, `_${width}x${height}.$1`)
      return `${url} ${width}w`
    }).join(', ')
  }
}

// Create global instances
export const mobileAccessibility = new MobileAccessibility()
export const pwaUtils = new PWAUtils()

// Export utilities as default
export default {
  FocusManager,
  LiveRegionManager,
  KeyboardNavigation,
  ColorContrast,
  ScreenReaderUtils,
  MobileAccessibility,
  PWAUtils,
  ResponsiveImages,
  focusManager,
  liveRegionManager,
  mobileAccessibility,
  pwaUtils
}
