/**
 * JavaScript Bundle Optimization Utilities
 * 
 * This module provides utilities for optimizing JavaScript bundles,
 * implementing code splitting, and managing lazy loading.
 */

/**
 * Dynamic import wrapper with error handling and retry logic
 */
export class DynamicImporter {
  constructor(options = {}) {
    this.retryAttempts = options.retryAttempts || 3
    this.retryDelay = options.retryDelay || 1000
    this.cache = new Map()
    this.loadingPromises = new Map()
  }

  /**
   * Import module with retry logic and caching
   * @param {Function} importFn Dynamic import function
   * @param {string} chunkName Chunk name for caching
   * @param {Object} options Import options
   * @returns {Promise} Module import promise
   */
  async import(importFn, chunkName, options = {}) {
    // Return cached module if available
    if (this.cache.has(chunkName)) {
      return this.cache.get(chunkName)
    }

    // Return existing loading promise if in progress
    if (this.loadingPromises.has(chunkName)) {
      return this.loadingPromises.get(chunkName)
    }

    const loadingPromise = this._importWithRetry(importFn, chunkName, options)
    this.loadingPromises.set(chunkName, loadingPromise)

    try {
      const module = await loadingPromise
      this.cache.set(chunkName, module)
      this.loadingPromises.delete(chunkName)
      return module
    } catch (error) {
      this.loadingPromises.delete(chunkName)
      throw error
    }
  }

  /**
   * Import with retry logic
   * @private
   */
  async _importWithRetry(importFn, chunkName, options, attempt = 1) {
    try {
      const startTime = performance.now()
      const module = await importFn()
      const loadTime = performance.now() - startTime

      // Log performance metrics
      if (process.env.NODE_ENV === 'development') {
        console.log(`Loaded chunk "${chunkName}" in ${loadTime.toFixed(2)}ms`)
      }

      return module
    } catch (error) {
      if (attempt < this.retryAttempts) {
        console.warn(`Failed to load chunk "${chunkName}", retrying (${attempt}/${this.retryAttempts})`)
        
        // Wait before retry
        await new Promise(resolve => setTimeout(resolve, this.retryDelay * attempt))
        
        return this._importWithRetry(importFn, chunkName, options, attempt + 1)
      }

      console.error(`Failed to load chunk "${chunkName}" after ${this.retryAttempts} attempts:`, error)
      throw new Error(`Failed to load module "${chunkName}": ${error.message}`)
    }
  }

  /**
   * Preload module without executing
   * @param {Function} importFn Dynamic import function
   * @param {string} chunkName Chunk name
   * @returns {Promise} Preload promise
   */
  async preload(importFn, chunkName) {
    if (this.cache.has(chunkName) || this.loadingPromises.has(chunkName)) {
      return
    }

    try {
      await this.import(importFn, chunkName)
    } catch (error) {
      // Silently fail preloads
      console.warn(`Preload failed for "${chunkName}":`, error.message)
    }
  }

  /**
   * Clear cache for specific chunk or all chunks
   * @param {string} chunkName Optional chunk name to clear
   */
  clearCache(chunkName = null) {
    if (chunkName) {
      this.cache.delete(chunkName)
      this.loadingPromises.delete(chunkName)
    } else {
      this.cache.clear()
      this.loadingPromises.clear()
    }
  }

  /**
   * Get cache statistics
   * @returns {Object} Cache statistics
   */
  getCacheStats() {
    return {
      cached: this.cache.size,
      loading: this.loadingPromises.size,
      chunks: Array.from(this.cache.keys())
    }
  }
}

/**
 * Code splitting utilities for theme-related modules
 */
export class ThemeModuleSplitter {
  constructor() {
    this.importer = new DynamicImporter({
      retryAttempts: 2,
      retryDelay: 500
    })
  }

  /**
   * Load theme service lazily
   * @returns {Promise} Theme service module
   */
  async loadThemeService() {
    return this.importer.import(
      () => import(
        /* webpackChunkName: "theme-service" */
        /* webpackPreload: true */
        '@/services/theme'
      ),
      'theme-service'
    )
  }

  /**
   * Load theme composable lazily
   * @returns {Promise} Theme composable module
   */
  async loadThemeComposable() {
    return this.importer.import(
      () => import(
        /* webpackChunkName: "theme-composable" */
        '@/composables/useTheme'
      ),
      'theme-composable'
    )
  }

  /**
   * Load theme toggle component lazily
   * @returns {Promise} Theme toggle component
   */
  async loadThemeToggle() {
    return this.importer.import(
      () => import(
        /* webpackChunkName: "theme-toggle" */
        '@/components/common/ThemeToggle'
      ),
      'theme-toggle'
    )
  }

  /**
   * Load theme CSS lazily
   * @param {'light' | 'dark'} theme Theme to load
   * @returns {Promise} CSS module
   */
  async loadThemeCSS(theme) {
    const chunkName = `theme-css-${theme}`
    
    return this.importer.import(
      () => {
        switch (theme) {
          case 'light':
            return import(
              /* webpackChunkName: "theme-css-light" */
              '@/assets/css/themes/light.css'
            )
          case 'dark':
            return import(
              /* webpackChunkName: "theme-css-dark" */
              '@/assets/css/themes/dark.css'
            )
          default:
            throw new Error(`Unknown theme: ${theme}`)
        }
      },
      chunkName
    )
  }

  /**
   * Preload all theme modules
   * @returns {Promise} Preload promise
   */
  async preloadAll() {
    const preloadPromises = [
      this.importer.preload(
        () => import('@/services/theme'),
        'theme-service'
      ),
      this.importer.preload(
        () => import('@/composables/useTheme'),
        'theme-composable'
      ),
      this.importer.preload(
        () => import('@/components/common/ThemeToggle'),
        'theme-toggle'
      )
    ]

    await Promise.allSettled(preloadPromises)
  }
}

/**
 * Component lazy loading utilities
 */
export class ComponentLazyLoader {
  constructor() {
    this.importer = new DynamicImporter()
    this.componentCache = new Map()
  }

  /**
   * Create lazy component with loading and error states
   * @param {Function} importFn Dynamic import function
   * @param {Object} options Lazy component options
   * @returns {Object} Vue lazy component definition
   */
  createLazyComponent(importFn, options = {}) {
    const {
      loading = null,
      error = null,
      delay = 200,
      timeout = 10000,
      chunkName = 'lazy-component'
    } = options

    return {
      component: () => this.importer.import(importFn, chunkName),
      loading,
      error,
      delay,
      timeout
    }
  }

  /**
   * Create lazy route component
   * @param {Function} importFn Dynamic import function
   * @param {string} routeName Route name for chunk naming
   * @returns {Function} Route component loader
   */
  createLazyRoute(importFn, routeName) {
    return () => this.importer.import(
      importFn,
      `route-${routeName}`,
      { timeout: 15000 }
    )
  }

  /**
   * Preload component
   * @param {Function} importFn Dynamic import function
   * @param {string} componentName Component name
   * @returns {Promise} Preload promise
   */
  async preloadComponent(importFn, componentName) {
    return this.importer.preload(importFn, `component-${componentName}`)
  }
}

/**
 * Bundle size analyzer
 */
export class BundleAnalyzer {
  constructor() {
    this.chunks = new Map()
    this.loadTimes = new Map()
  }

  /**
   * Track chunk load
   * @param {string} chunkName Chunk name
   * @param {number} size Chunk size in bytes
   * @param {number} loadTime Load time in milliseconds
   */
  trackChunkLoad(chunkName, size, loadTime) {
    this.chunks.set(chunkName, {
      size,
      loadTime,
      timestamp: Date.now()
    })

    if (!this.loadTimes.has(chunkName)) {
      this.loadTimes.set(chunkName, [])
    }
    this.loadTimes.get(chunkName).push(loadTime)
  }

  /**
   * Get bundle statistics
   * @returns {Object} Bundle statistics
   */
  getStats() {
    const totalSize = Array.from(this.chunks.values())
      .reduce((sum, chunk) => sum + chunk.size, 0)

    const averageLoadTimes = new Map()
    for (const [chunkName, times] of this.loadTimes) {
      const average = times.reduce((sum, time) => sum + time, 0) / times.length
      averageLoadTimes.set(chunkName, average)
    }

    return {
      totalChunks: this.chunks.size,
      totalSize,
      totalSizeKB: (totalSize / 1024).toFixed(2),
      chunks: Object.fromEntries(this.chunks),
      averageLoadTimes: Object.fromEntries(averageLoadTimes)
    }
  }

  /**
   * Generate performance report
   * @returns {Object} Performance report
   */
  generateReport() {
    const stats = this.getStats()
    const recommendations = []

    // Analyze chunk sizes
    for (const [chunkName, chunk] of this.chunks) {
      if (chunk.size > 100000) { // 100KB
        recommendations.push({
          type: 'warning',
          chunk: chunkName,
          message: `Large chunk size: ${(chunk.size / 1024).toFixed(2)}KB`,
          suggestion: 'Consider further code splitting'
        })
      }

      if (chunk.loadTime > 2000) { // 2 seconds
        recommendations.push({
          type: 'warning',
          chunk: chunkName,
          message: `Slow load time: ${chunk.loadTime}ms`,
          suggestion: 'Consider preloading or optimizing chunk'
        })
      }
    }

    return {
      stats,
      recommendations,
      timestamp: new Date().toISOString()
    }
  }
}

/**
 * Tree shaking utilities
 */
export class TreeShakingOptimizer {
  /**
   * Create tree-shakable module exports
   * @param {Object} exports Module exports
   * @returns {Object} Optimized exports
   */
  static createTreeShakableExports(exports) {
    // Ensure all exports are named exports for better tree shaking
    const optimized = {}
    
    for (const [key, value] of Object.entries(exports)) {
      // Mark functions as pure for webpack
      if (typeof value === 'function') {
        Object.defineProperty(optimized, key, {
          value: value,
          enumerable: true,
          configurable: false,
          writable: false
        })
      } else {
        optimized[key] = value
      }
    }

    return optimized
  }

  /**
   * Mark function as pure for webpack
   * @param {Function} fn Function to mark as pure
   * @returns {Function} Marked function
   */
  static markAsPure(fn) {
    // Add webpack magic comment
    fn.toString = () => `/*#__PURE__*/ ${Function.prototype.toString.call(fn)}`
    return fn
  }
}

/**
 * Performance monitoring for lazy loading
 */
export class LazyLoadingMonitor {
  constructor() {
    this.metrics = {
      loads: [],
      errors: [],
      preloads: []
    }
  }

  /**
   * Record successful load
   * @param {string} module Module name
   * @param {number} loadTime Load time in milliseconds
   * @param {number} size Module size in bytes
   */
  recordLoad(module, loadTime, size = 0) {
    this.metrics.loads.push({
      module,
      loadTime,
      size,
      timestamp: Date.now()
    })
  }

  /**
   * Record load error
   * @param {string} module Module name
   * @param {Error} error Error object
   */
  recordError(module, error) {
    this.metrics.errors.push({
      module,
      error: error.message,
      timestamp: Date.now()
    })
  }

  /**
   * Record preload
   * @param {string} module Module name
   * @param {boolean} success Whether preload succeeded
   */
  recordPreload(module, success) {
    this.metrics.preloads.push({
      module,
      success,
      timestamp: Date.now()
    })
  }

  /**
   * Get performance summary
   * @returns {Object} Performance summary
   */
  getSummary() {
    const loads = this.metrics.loads
    const errors = this.metrics.errors
    const preloads = this.metrics.preloads

    return {
      totalLoads: loads.length,
      totalErrors: errors.length,
      totalPreloads: preloads.length,
      errorRate: loads.length > 0 ? (errors.length / loads.length) * 100 : 0,
      averageLoadTime: loads.length > 0 
        ? loads.reduce((sum, load) => sum + load.loadTime, 0) / loads.length 
        : 0,
      preloadSuccessRate: preloads.length > 0
        ? (preloads.filter(p => p.success).length / preloads.length) * 100
        : 0
    }
  }
}

// Create singleton instances
export const dynamicImporter = new DynamicImporter()
export const themeModuleSplitter = new ThemeModuleSplitter()
export const componentLazyLoader = new ComponentLazyLoader()
export const bundleAnalyzer = new BundleAnalyzer()
export const lazyLoadingMonitor = new LazyLoadingMonitor()

// Development utilities
if (process.env.NODE_ENV === 'development') {
  // Add to window for debugging
  window.bundleOptimizer = {
    dynamicImporter,
    themeModuleSplitter,
    componentLazyLoader,
    bundleAnalyzer,
    lazyLoadingMonitor
  }
}