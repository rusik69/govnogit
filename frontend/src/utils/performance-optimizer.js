/**
 * Performance Optimization Utilities
 * Tools for measuring and optimizing theme system performance
 */

class PerformanceOptimizer {
  constructor() {
    this.measurements = new Map()
    this.thresholds = {
      themeSwitch: 16, // 60fps budget
      initialization: 100,
      rendering: 50
    }
  }

  /**
   * Start performance measurement
   * @param {string} label - Measurement label
   */
  startMeasurement(label) {
    if (typeof performance !== 'undefined' && performance.mark) {
      performance.mark(`${label}-start`)
    }
    this.measurements.set(label, {
      startTime: performance.now(),
      endTime: null,
      duration: null
    })
  }

  /**
   * End performance measurement
   * @param {string} label - Measurement label
   * @returns {number} Duration in milliseconds
   */
  endMeasurement(label) {
    const measurement = this.measurements.get(label)
    if (!measurement) {
      console.warn(`No measurement started for: ${label}`)
      return 0
    }

    const endTime = performance.now()
    const duration = endTime - measurement.startTime

    measurement.endTime = endTime
    measurement.duration = duration

    if (typeof performance !== 'undefined' && performance.mark && performance.measure) {
      performance.mark(`${label}-end`)
      performance.measure(label, `${label}-start`, `${label}-end`)
    }

    return duration
  }

  /**
   * Get measurement results
   * @param {string} label - Measurement label
   * @returns {Object} Measurement data
   */
  getMeasurement(label) {
    return this.measurements.get(label)
  }

  /**
   * Check if measurement exceeds threshold
   * @param {string} label - Measurement label
   * @param {string} type - Threshold type
   * @returns {boolean} Whether threshold is exceeded
   */
  exceedsThreshold(label, type) {
    const measurement = this.getMeasurement(label)
    const threshold = this.thresholds[type]
    
    if (!measurement || !threshold) {
      return false
    }

    return measurement.duration > threshold
  }

  /**
   * Generate performance report
   * @returns {Object} Performance report
   */
  generateReport() {
    const report = {
      measurements: {},
      violations: [],
      recommendations: []
    }

    for (const [label, measurement] of this.measurements) {
      report.measurements[label] = {
        duration: measurement.duration,
        startTime: measurement.startTime,
        endTime: measurement.endTime
      }

      // Check for threshold violations
      for (const [type, threshold] of Object.entries(this.thresholds)) {
        if (measurement.duration > threshold) {
          report.violations.push({
            label,
            type,
            duration: measurement.duration,
            threshold,
            excess: measurement.duration - threshold
          })
        }
      }
    }

    // Generate recommendations
    report.recommendations = this.generateRecommendations(report.violations)

    return report
  }

  /**
   * Generate optimization recommendations
   * @param {Array} violations - Performance violations
   * @returns {Array} Recommendations
   */
  generateRecommendations(violations) {
    const recommendations = []

    violations.forEach(violation => {
      switch (violation.type) {
        case 'themeSwitch':
          recommendations.push({
            type: 'optimization',
            message: `Theme switching is slow (${violation.duration.toFixed(2)}ms). Consider using CSS custom properties for instant updates.`,
            action: 'Optimize CSS variable usage and minimize DOM manipulations'
          })
          break

        case 'initialization':
          recommendations.push({
            type: 'optimization',
            message: `Theme initialization is slow (${violation.duration.toFixed(2)}ms). Consider lazy loading or caching.`,
            action: 'Implement lazy loading for theme utilities'
          })
          break

        case 'rendering':
          recommendations.push({
            type: 'optimization',
            message: `Rendering is slow (${violation.duration.toFixed(2)}ms). Check for layout thrashing.`,
            action: 'Minimize style recalculations and repaints'
          })
          break
      }
    })

    return recommendations
  }

  /**
   * Clear all measurements
   */
  clear() {
    this.measurements.clear()
    
    if (typeof performance !== 'undefined' && performance.clearMarks && performance.clearMeasures) {
      performance.clearMarks()
      performance.clearMeasures()
    }
  }

  /**
   * Measure theme switching performance
   * @param {Function} themeSwitchFn - Function that switches theme
   * @returns {Promise<number>} Duration in milliseconds
   */
  async measureThemeSwitch(themeSwitchFn) {
    this.startMeasurement('theme-switch')
    
    await themeSwitchFn()
    
    // Wait for next frame to ensure DOM updates
    await new Promise(resolve => {
      if (typeof requestAnimationFrame !== 'undefined') {
        requestAnimationFrame(resolve)
      } else {
        setTimeout(resolve, 16)
      }
    })
    
    return this.endMeasurement('theme-switch')
  }

  /**
   * Measure initialization performance
   * @param {Function} initFn - Initialization function
   * @returns {Promise<number>} Duration in milliseconds
   */
  async measureInitialization(initFn) {
    this.startMeasurement('initialization')
    
    await initFn()
    
    return this.endMeasurement('initialization')
  }

  /**
   * Monitor memory usage
   * @returns {Object} Memory information
   */
  getMemoryInfo() {
    if (typeof performance !== 'undefined' && performance.memory) {
      return {
        usedJSHeapSize: performance.memory.usedJSHeapSize,
        totalJSHeapSize: performance.memory.totalJSHeapSize,
        jsHeapSizeLimit: performance.memory.jsHeapSizeLimit,
        usagePercentage: (performance.memory.usedJSHeapSize / performance.memory.jsHeapSizeLimit) * 100
      }
    }
    
    return {
      available: false,
      message: 'Memory API not available'
    }
  }

  /**
   * Detect performance bottlenecks
   * @returns {Array} Detected bottlenecks
   */
  detectBottlenecks() {
    const bottlenecks = []
    
    // Check for slow measurements
    for (const [label, measurement] of this.measurements) {
      if (measurement.duration > 100) {
        bottlenecks.push({
          type: 'slow-operation',
          label,
          duration: measurement.duration,
          severity: measurement.duration > 500 ? 'high' : 'medium'
        })
      }
    }
    
    // Check memory usage
    const memoryInfo = this.getMemoryInfo()
    if (memoryInfo.available && memoryInfo.usagePercentage > 80) {
      bottlenecks.push({
        type: 'high-memory-usage',
        usage: memoryInfo.usagePercentage,
        severity: 'high'
      })
    }
    
    return bottlenecks
  }

  /**
   * Optimize theme switching performance
   * @param {Object} options - Optimization options
   */
  optimizeThemeSwitching(options = {}) {
    const {
      enableDebouncing = true,
      debounceDelay = 16,
      enableBatching = true
    } = options

    if (enableDebouncing) {
      this.setupThemeDebouncing(debounceDelay)
    }

    if (enableBatching) {
      this.setupStyleBatching()
    }
  }

  /**
   * Setup theme change debouncing
   * @param {number} delay - Debounce delay in milliseconds
   */
  setupThemeDebouncing(delay) {
    let debounceTimer = null
    
    const originalSetTheme = this.setTheme
    this.setTheme = function(theme) {
      if (debounceTimer) {
        clearTimeout(debounceTimer)
      }
      
      debounceTimer = setTimeout(() => {
        originalSetTheme.call(this, theme)
        debounceTimer = null
      }, delay)
    }
  }

  /**
   * Setup style batching for better performance
   */
  setupStyleBatching() {
    let pendingUpdates = []
    let updateScheduled = false

    const flushUpdates = () => {
      if (pendingUpdates.length === 0) return

      // Batch all style updates
      const updates = [...pendingUpdates]
      pendingUpdates = []
      updateScheduled = false

      // Apply all updates in a single frame
      requestAnimationFrame(() => {
        updates.forEach(update => update())
      })
    }

    this.batchStyleUpdate = (updateFn) => {
      pendingUpdates.push(updateFn)
      
      if (!updateScheduled) {
        updateScheduled = true
        requestAnimationFrame(flushUpdates)
      }
    }
  }

  /**
   * Profile theme system performance
   * @param {Object} store - Vuex store
   * @returns {Promise<Object>} Performance profile
   */
  async profileThemeSystem(store) {
    const profile = {
      initialization: null,
      themeSwitching: [],
      memoryUsage: {
        before: this.getMemoryInfo(),
        after: null
      }
    }

    // Measure initialization
    profile.initialization = await this.measureInitialization(async () => {
      await store.dispatch('theme/initializeTheme')
    })

    // Measure theme switching
    const themes = ['light', 'dark', 'auto']
    for (const theme of themes) {
      const duration = await this.measureThemeSwitch(async () => {
        await store.dispatch('theme/setTheme', theme)
      })
      
      profile.themeSwitching.push({
        theme,
        duration
      })
    }

    // Measure memory after operations
    profile.memoryUsage.after = this.getMemoryInfo()

    return profile
  }
}

// Theme-specific performance utilities
class ThemePerformanceUtils {
  /**
   * Optimize CSS custom property updates
   * @param {HTMLElement} element - Target element
   * @param {Object} properties - CSS properties to update
   */
  static updateCSSProperties(element, properties) {
    // Batch CSS property updates to minimize reflows
    const updates = Object.entries(properties)
    
    // Use DocumentFragment for batching if many updates
    if (updates.length > 10) {
      element.style.cssText += updates
        .map(([prop, value]) => `${prop}: ${value}`)
        .join('; ')
    } else {
      updates.forEach(([prop, value]) => {
        element.style.setProperty(prop, value)
      })
    }
  }

  /**
   * Preload theme assets
   * @param {Array} themes - Theme configurations
   */
  static preloadThemeAssets(themes) {
    themes.forEach(theme => {
      if (theme.cssFile) {
        const link = document.createElement('link')
        link.rel = 'preload'
        link.as = 'style'
        link.href = theme.cssFile
        document.head.appendChild(link)
      }
    })
  }

  /**
   * Optimize theme transition animations
   * @param {HTMLElement} element - Target element
   * @param {Object} options - Animation options
   */
  static optimizeTransitions(element, options = {}) {
    const {
      duration = '0.2s',
      easing = 'ease-in-out',
      properties = ['background-color', 'color', 'border-color']
    } = options

    // Use transform and opacity for better performance
    element.style.transition = properties
      .map(prop => `${prop} ${duration} ${easing}`)
      .join(', ')

    // Enable hardware acceleration
    element.style.willChange = properties.join(', ')

    // Clean up after transition
    const cleanup = () => {
      element.style.willChange = 'auto'
      element.removeEventListener('transitionend', cleanup)
    }
    
    element.addEventListener('transitionend', cleanup)
  }
}

// Export utilities
export { PerformanceOptimizer, ThemePerformanceUtils }

// Create singleton instance
export const performanceOptimizer = new PerformanceOptimizer()

// Auto-initialize performance monitoring in development
if (process.env.NODE_ENV === 'development') {
  // Enable performance monitoring
  window.themePerformance = performanceOptimizer
  
  // Log performance warnings
  const originalConsoleWarn = console.warn
  console.warn = function(...args) {
    if (args[0] && args[0].includes('performance')) {
      performanceOptimizer.detectBottlenecks()
    }
    originalConsoleWarn.apply(console, args)
  }
}