/**
 * Tree Shaking Optimization Utilities
 * 
 * This module provides utilities to optimize tree shaking and reduce bundle size
 * by ensuring proper module structure and export patterns.
 */

/**
 * Tree-shakable module factory
 * Creates modules that are optimized for webpack tree shaking
 */
export class TreeShakableModule {
  constructor(name) {
    this.name = name
    this.exports = new Map()
    this.sideEffects = false
  }

  /**
   * Add a pure function export
   * @param {string} name Export name
   * @param {Function} fn Function to export
   * @param {Object} options Export options
   */
  addPureFunction(name, fn, options = {}) {
    const { dependencies = [], description = '' } = options
    
    // Mark function as pure for webpack
    const pureFunction = this.markAsPure(fn)
    
    this.exports.set(name, {
      type: 'function',
      value: pureFunction,
      dependencies,
      description,
      pure: true
    })
    
    return this
  }

  /**
   * Add a constant export
   * @param {string} name Export name
   * @param {*} value Value to export
   * @param {Object} options Export options
   */
  addConstant(name, value, options = {}) {
    const { description = '', immutable = true } = options
    
    this.exports.set(name, {
      type: 'constant',
      value,
      description,
      immutable,
      pure: true
    })
    
    return this
  }

  /**
   * Add a class export
   * @param {string} name Export name
   * @param {Class} ClassConstructor Class to export
   * @param {Object} options Export options
   */
  addClass(name, ClassConstructor, options = {}) {
    const { dependencies = [], description = '', pure = true } = options
    
    this.exports.set(name, {
      type: 'class',
      value: ClassConstructor,
      dependencies,
      description,
      pure
    })
    
    return this
  }

  /**
   * Mark function as pure for webpack
   * @param {Function} fn Function to mark
   * @returns {Function} Marked function
   */
  markAsPure(fn) {
    // Add webpack magic comment for pure functions
    const originalToString = fn.toString
    fn.toString = () => `/*#__PURE__*/ ${originalToString.call(fn)}`
    
    // Add pure annotation
    fn.__PURE__ = true
    
    return fn
  }

  /**
   * Generate optimized exports object
   * @returns {Object} Tree-shakable exports
   */
  build() {
    const exports = {}
    
    for (const [name, exportDef] of this.exports) {
      // Use Object.defineProperty for better optimization
      Object.defineProperty(exports, name, {
        value: exportDef.value,
        enumerable: true,
        configurable: false,
        writable: false
      })
    }
    
    // Add module metadata for debugging
    if (process.env.NODE_ENV === 'development') {
      exports.__MODULE_INFO__ = {
        name: this.name,
        exports: Array.from(this.exports.keys()),
        sideEffects: this.sideEffects
      }
    }
    
    return exports
  }

  /**
   * Mark module as having side effects
   * @param {boolean} hasSideEffects Whether module has side effects
   */
  setSideEffects(hasSideEffects) {
    this.sideEffects = hasSideEffects
    return this
  }

  /**
   * Get export information
   * @returns {Object} Export information
   */
  getExportInfo() {
    const info = {
      name: this.name,
      sideEffects: this.sideEffects,
      exports: {}
    }
    
    for (const [name, exportDef] of this.exports) {
      info.exports[name] = {
        type: exportDef.type,
        pure: exportDef.pure,
        dependencies: exportDef.dependencies,
        description: exportDef.description
      }
    }
    
    return info
  }
}

/**
 * Theme utilities optimized for tree shaking
 */
export const createTreeShakableThemeUtils = () => {
  const module = new TreeShakableModule('theme-utils')
  
  // Pure theme detection functions
  module.addPureFunction('getSystemPreference', () => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return 'light'
    }
    
    try {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
      return mediaQuery.matches ? 'dark' : 'light'
    } catch (error) {
      return 'light'
    }
  }, {
    description: 'Get system color scheme preference',
    dependencies: []
  })
  
  module.addPureFunction('getStoredTheme', () => {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null
    }
    
    try {
      const stored = localStorage.getItem('govnogit-theme-preference')
      if (!stored) return null
      
      const parsed = JSON.parse(stored)
      if (typeof parsed === 'string') {
        return ['light', 'dark', 'auto'].includes(parsed) ? parsed : null
      }
      
      if (typeof parsed === 'object' && parsed !== null && parsed.theme) {
        return ['light', 'dark', 'auto'].includes(parsed.theme) ? parsed.theme : null
      }
      
      return null
    } catch (error) {
      return null
    }
  }, {
    description: 'Get stored theme preference from localStorage',
    dependencies: []
  })
  
  module.addPureFunction('getEffectiveTheme', (userTheme = 'auto') => {
    if (userTheme === 'auto') {
      return module.exports.get('getSystemPreference').value()
    }
    return ['light', 'dark'].includes(userTheme) ? userTheme : 'light'
  }, {
    description: 'Get effective theme resolving auto to system preference',
    dependencies: ['getSystemPreference']
  })
  
  module.addPureFunction('applyThemeClass', (theme) => {
    if (typeof document === 'undefined') return
    
    const effectiveTheme = module.exports.get('getEffectiveTheme').value(theme)
    
    document.documentElement.setAttribute('data-theme', theme)
    document.documentElement.classList.remove('theme-light', 'theme-dark')
    document.documentElement.classList.add(`theme-${effectiveTheme}`)
    document.documentElement.style.colorScheme = effectiveTheme
  }, {
    description: 'Apply theme classes to document',
    dependencies: ['getEffectiveTheme']
  })
  
  // Theme constants
  module.addConstant('VALID_THEMES', ['light', 'dark', 'auto'], {
    description: 'Valid theme values'
  })
  
  module.addConstant('DEFAULT_THEME', 'auto', {
    description: 'Default theme preference'
  })
  
  module.addConstant('STORAGE_KEY', 'govnogit-theme-preference', {
    description: 'localStorage key for theme preference'
  })
  
  return module.build()
}

/**
 * Component utilities optimized for tree shaking
 */
export const createTreeShakableComponentUtils = () => {
  const module = new TreeShakableModule('component-utils')
  
  module.addPureFunction('createLazyComponent', (importFn, options = {}) => {
    const {
      loading = null,
      error = null,
      delay = 200,
      timeout = 10000
    } = options
    
    return {
      component: importFn,
      loading,
      error,
      delay,
      timeout
    }
  }, {
    description: 'Create lazy-loaded Vue component',
    dependencies: []
  })
  
  module.addPureFunction('createAsyncComponent', (importFn, fallback = null) => {
    return () => {
      return importFn().catch(error => {
        console.error('Failed to load component:', error)
        return fallback || { template: '<div>Failed to load component</div>' }
      })
    }
  }, {
    description: 'Create async component with error handling',
    dependencies: []
  })
  
  module.addPureFunction('preloadComponent', async (importFn) => {
    try {
      await importFn()
      return true
    } catch (error) {
      console.warn('Component preload failed:', error)
      return false
    }
  }, {
    description: 'Preload component without rendering',
    dependencies: []
  })
  
  return module.build()
}

/**
 * Bundle optimization utilities
 */
export const createTreeShakableBundleUtils = () => {
  const module = new TreeShakableModule('bundle-utils')
  
  module.addPureFunction('measureLoadTime', (fn) => {
    return async (...args) => {
      const startTime = performance.now()
      const result = await fn(...args)
      const loadTime = performance.now() - startTime
      
      if (process.env.NODE_ENV === 'development') {
        console.log(`Load time: ${loadTime.toFixed(2)}ms`)
      }
      
      return result
    }
  }, {
    description: 'Measure function execution time',
    dependencies: []
  })
  
  module.addPureFunction('createChunkLoader', (chunkName) => {
    const cache = new Map()
    
    return async (importFn) => {
      if (cache.has(chunkName)) {
        return cache.get(chunkName)
      }
      
      try {
        const module = await importFn()
        cache.set(chunkName, module)
        return module
      } catch (error) {
        console.error(`Failed to load chunk ${chunkName}:`, error)
        throw error
      }
    }
  }, {
    description: 'Create cached chunk loader',
    dependencies: []
  })
  
  module.addPureFunction('estimateBundleSize', (modules) => {
    let totalSize = 0
    
    for (const module of modules) {
      if (typeof module === 'string') {
        totalSize += module.length
      } else if (typeof module === 'function') {
        totalSize += module.toString().length
      }
    }
    
    return {
      bytes: totalSize,
      kb: (totalSize / 1024).toFixed(2),
      mb: (totalSize / 1024 / 1024).toFixed(2)
    }
  }, {
    description: 'Estimate bundle size from modules',
    dependencies: []
  })
  
  return module.build()
}

/**
 * Tree shaking analyzer
 */
export class TreeShakingAnalyzer {
  constructor() {
    this.modules = new Map()
    this.dependencies = new Map()
    this.usage = new Map()
  }

  /**
   * Register module for analysis
   * @param {string} name Module name
   * @param {Object} moduleExports Module exports
   */
  registerModule(name, moduleExports) {
    const exports = Object.keys(moduleExports)
    this.modules.set(name, {
      exports,
      size: this.estimateModuleSize(moduleExports),
      sideEffects: this.detectSideEffects(moduleExports)
    })
  }

  /**
   * Track export usage
   * @param {string} moduleName Module name
   * @param {string} exportName Export name
   * @param {string} consumer Consumer module
   */
  trackUsage(moduleName, exportName, consumer) {
    const key = `${moduleName}.${exportName}`
    
    if (!this.usage.has(key)) {
      this.usage.set(key, new Set())
    }
    
    this.usage.get(key).add(consumer)
  }

  /**
   * Find unused exports
   * @returns {Array} Unused exports
   */
  findUnusedExports() {
    const unused = []
    
    for (const [moduleName, moduleInfo] of this.modules) {
      for (const exportName of moduleInfo.exports) {
        const key = `${moduleName}.${exportName}`
        
        if (!this.usage.has(key) || this.usage.get(key).size === 0) {
          unused.push({
            module: moduleName,
            export: exportName,
            estimatedSize: this.estimateExportSize(moduleName, exportName)
          })
        }
      }
    }
    
    return unused
  }

  /**
   * Generate tree shaking report
   * @returns {Object} Tree shaking analysis report
   */
  generateReport() {
    const unusedExports = this.findUnusedExports()
    const totalModules = this.modules.size
    const totalExports = Array.from(this.modules.values())
      .reduce((sum, mod) => sum + mod.exports.length, 0)
    const usedExports = this.usage.size
    
    return {
      summary: {
        totalModules,
        totalExports,
        usedExports,
        unusedExports: unusedExports.length,
        treeShakingEfficiency: ((usedExports / totalExports) * 100).toFixed(2)
      },
      unusedExports,
      recommendations: this.generateRecommendations(unusedExports)
    }
  }

  /**
   * Estimate module size
   * @private
   */
  estimateModuleSize(moduleExports) {
    let size = 0
    
    for (const [key, value] of Object.entries(moduleExports)) {
      if (typeof value === 'function') {
        size += value.toString().length
      } else if (typeof value === 'string') {
        size += value.length
      } else {
        size += JSON.stringify(value).length
      }
    }
    
    return size
  }

  /**
   * Detect side effects in module
   * @private
   */
  detectSideEffects(moduleExports) {
    // Simple heuristic: check for immediate function calls or global modifications
    for (const value of Object.values(moduleExports)) {
      if (typeof value === 'function' && value.__PURE__ !== true) {
        return true
      }
    }
    
    return false
  }

  /**
   * Estimate export size
   * @private
   */
  estimateExportSize(moduleName, exportName) {
    const moduleInfo = this.modules.get(moduleName)
    if (!moduleInfo) return 0
    
    // Rough estimate: divide total module size by number of exports
    return Math.round(moduleInfo.size / moduleInfo.exports.length)
  }

  /**
   * Generate recommendations
   * @private
   */
  generateRecommendations(unusedExports) {
    const recommendations = []
    
    if (unusedExports.length > 0) {
      recommendations.push({
        type: 'cleanup',
        title: 'Remove Unused Exports',
        description: `${unusedExports.length} unused exports found`,
        action: 'Remove unused exports to improve tree shaking',
        impact: 'Bundle size reduction'
      })
    }
    
    // Group by module
    const moduleGroups = {}
    for (const exp of unusedExports) {
      if (!moduleGroups[exp.module]) {
        moduleGroups[exp.module] = []
      }
      moduleGroups[exp.module].push(exp)
    }
    
    for (const [module, exports] of Object.entries(moduleGroups)) {
      if (exports.length > 3) {
        recommendations.push({
          type: 'refactor',
          title: `Refactor ${module}`,
          description: `Module has ${exports.length} unused exports`,
          action: 'Consider splitting module or removing unused code',
          impact: 'Better tree shaking'
        })
      }
    }
    
    return recommendations
  }
}

// Export tree-shakable utilities
export const themeUtils = createTreeShakableThemeUtils()
export const componentUtils = createTreeShakableComponentUtils()
export const bundleUtils = createTreeShakableBundleUtils()

// Export analyzer
export const treeShakingAnalyzer = new TreeShakingAnalyzer()

// Development utilities
if (process.env.NODE_ENV === 'development') {
  window.treeShaking = {
    themeUtils,
    componentUtils,
    bundleUtils,
    analyzer: treeShakingAnalyzer
  }
}