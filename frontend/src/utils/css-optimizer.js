/**
 * CSS Optimization Utilities
 * 
 * This module provides utilities for optimizing CSS custom properties
 * and managing theme-related CSS performance.
 */

/**
 * CSS Custom Property Optimizer
 * Helps optimize CSS custom property usage and reduce redundancy
 */
export class CSSOptimizer {
  constructor() {
    this.usedProperties = new Set()
    this.propertyMap = new Map()
    this.mediaQueries = new Map()
  }

  /**
   * Track usage of CSS custom properties
   * @param {string} property - The CSS custom property name
   * @param {string} context - Context where it's used (component name, etc.)
   */
  trackPropertyUsage(property, context = 'global') {
    this.usedProperties.add(property)
    
    if (!this.propertyMap.has(property)) {
      this.propertyMap.set(property, new Set())
    }
    this.propertyMap.get(property).add(context)
  }

  /**
   * Get list of unused CSS custom properties
   * @param {Array} allProperties - All defined properties
   * @returns {Array} Unused properties
   */
  getUnusedProperties(allProperties) {
    return allProperties.filter(prop => !this.usedProperties.has(prop))
  }

  /**
   * Generate optimized CSS custom properties
   * Only includes properties that are actually used
   * @returns {string} Optimized CSS
   */
  generateOptimizedCSS() {
    const usedProps = Array.from(this.usedProperties).sort()
    
    let css = ':root {\n'
    usedProps.forEach(prop => {
      const contexts = this.propertyMap.get(prop)
      css += `  /* Used in: ${Array.from(contexts).join(', ')} */\n`
      css += `  ${prop}: var(${prop});\n`
    })
    css += '}\n'
    
    return css
  }

  /**
   * Optimize media queries by combining similar ones
   * @param {Object} mediaQueries - Media query definitions
   * @returns {Object} Optimized media queries
   */
  optimizeMediaQueries(mediaQueries) {
    const optimized = {}
    const breakpoints = {}
    
    // Group by breakpoint
    Object.entries(mediaQueries).forEach(([query, rules]) => {
      const breakpoint = this.extractBreakpoint(query)
      if (!breakpoints[breakpoint]) {
        breakpoints[breakpoint] = []
      }
      breakpoints[breakpoint].push({ query, rules })
    })
    
    // Combine rules for same breakpoints
    Object.entries(breakpoints).forEach(([breakpoint, queries]) => {
      if (queries.length === 1) {
        optimized[queries[0].query] = queries[0].rules
      } else {
        // Combine multiple queries for same breakpoint
        const combinedRules = {}
        queries.forEach(({ rules }) => {
          Object.assign(combinedRules, rules)
        })
        optimized[`@media (min-width: ${breakpoint})`] = combinedRules
      }
    })
    
    return optimized
  }

  /**
   * Extract breakpoint value from media query
   * @param {string} query - Media query string
   * @returns {string} Breakpoint value
   */
  extractBreakpoint(query) {
    const match = query.match(/min-width:\s*(\d+(?:\.\d+)?(?:px|em|rem))/)
    return match ? match[1] : 'unknown'
  }

  /**
   * Generate critical CSS for above-the-fold content
   * @param {Array} criticalSelectors - Selectors for critical content
   * @returns {string} Critical CSS
   */
  generateCriticalCSS(criticalSelectors) {
    const criticalProps = [
      '--color-bg-primary',
      '--color-text-primary',
      '--font-family-sans',
      '--font-size-base',
      '--line-height-normal',
      '--nav-bg',
      '--nav-text',
      '--card-bg',
      '--btn-primary-bg',
      '--btn-primary-text'
    ]

    let css = ':root {\n'
    criticalProps.forEach(prop => {
      css += `  ${prop}: var(${prop});\n`
    })
    css += '}\n\n'

    // Add critical component styles
    criticalSelectors.forEach(selector => {
      css += `${selector} {\n`
      css += '  /* Critical styles loaded inline */\n'
      css += '}\n\n'
    })

    return css
  }

  /**
   * Calculate CSS bundle size impact
   * @param {string} css - CSS content
   * @returns {Object} Size metrics
   */
  calculateBundleSize(css) {
    const originalSize = new Blob([css]).size
    const gzippedSize = this.estimateGzipSize(css)
    
    return {
      original: originalSize,
      gzipped: gzippedSize,
      compression: ((originalSize - gzippedSize) / originalSize * 100).toFixed(2)
    }
  }

  /**
   * Estimate gzipped size (rough approximation)
   * @param {string} content - Content to estimate
   * @returns {number} Estimated gzipped size
   */
  estimateGzipSize(content) {
    // Rough estimation: gzip typically achieves 70-80% compression on CSS
    const compressionRatio = 0.25 // Assume 75% compression
    return Math.round(content.length * compressionRatio)
  }

  /**
   * Validate CSS custom property usage
   * @param {string} css - CSS content to validate
   * @returns {Object} Validation results
   */
  validatePropertyUsage(css) {
    const definedProps = this.extractDefinedProperties(css)
    const usedProps = this.extractUsedProperties(css)
    
    const unused = definedProps.filter(prop => !usedProps.includes(prop))
    const undefined = usedProps.filter(prop => !definedProps.includes(prop))
    
    return {
      defined: definedProps.length,
      used: usedProps.length,
      unused: unused,
      undefined: undefined,
      efficiency: ((usedProps.length / definedProps.length) * 100).toFixed(2)
    }
  }

  /**
   * Extract defined CSS custom properties
   * @param {string} css - CSS content
   * @returns {Array} Defined properties
   */
  extractDefinedProperties(css) {
    const matches = css.match(/--[\w-]+(?=\s*:)/g)
    return matches ? [...new Set(matches)] : []
  }

  /**
   * Extract used CSS custom properties
   * @param {string} css - CSS content
   * @returns {Array} Used properties
   */
  extractUsedProperties(css) {
    const matches = css.match(/var\(\s*(--[\w-]+)/g)
    return matches ? [...new Set(matches.map(match => match.replace(/var\(\s*/, '')))] : []
  }

  /**
   * Generate performance report
   * @returns {Object} Performance metrics
   */
  generatePerformanceReport() {
    return {
      totalProperties: this.usedProperties.size,
      propertyUsage: Object.fromEntries(this.propertyMap),
      recommendations: this.generateRecommendations()
    }
  }

  /**
   * Generate optimization recommendations
   * @returns {Array} Recommendations
   */
  generateRecommendations() {
    const recommendations = []
    
    if (this.usedProperties.size > 100) {
      recommendations.push({
        type: 'warning',
        message: 'Consider grouping related CSS custom properties to reduce complexity'
      })
    }
    
    // Check for properties used in only one context
    const singleUseProps = Array.from(this.propertyMap.entries())
      .filter(([, contexts]) => contexts.size === 1)
    
    if (singleUseProps.length > 20) {
      recommendations.push({
        type: 'info',
        message: `${singleUseProps.length} properties are used in only one context. Consider inlining these values.`
      })
    }
    
    return recommendations
  }
}

/**
 * Theme-specific CSS optimization utilities
 */
export class ThemeCSSOptimizer extends CSSOptimizer {
  constructor() {
    super()
    this.themeProperties = new Map()
    this.themeUsage = new Map()
  }

  /**
   * Track theme-specific property usage
   * @param {string} theme - Theme name (light, dark, auto)
   * @param {string} property - CSS property
   * @param {string} component - Component using the property
   */
  trackThemeProperty(theme, property, component) {
    if (!this.themeProperties.has(theme)) {
      this.themeProperties.set(theme, new Set())
    }
    this.themeProperties.get(theme).add(property)
    
    const key = `${theme}:${property}`
    if (!this.themeUsage.has(key)) {
      this.themeUsage.set(key, new Set())
    }
    this.themeUsage.get(key).add(component)
    
    this.trackPropertyUsage(property, `${theme}-theme:${component}`)
  }

  /**
   * Generate theme-specific CSS bundles
   * @returns {Object} Theme CSS bundles
   */
  generateThemeBundles() {
    const bundles = {}
    
    for (const [theme, properties] of this.themeProperties) {
      bundles[theme] = this.generateThemeCSS(theme, properties)
    }
    
    return bundles
  }

  /**
   * Generate CSS for a specific theme
   * @param {string} theme - Theme name
   * @param {Set} properties - Properties used in theme
   * @returns {string} Theme CSS
   */
  generateThemeCSS(theme, properties) {
    let css = `[data-theme="${theme}"] {\n`
    
    Array.from(properties).sort().forEach(prop => {
      const usage = this.themeUsage.get(`${theme}:${prop}`)
      css += `  /* Used by: ${Array.from(usage).join(', ')} */\n`
      css += `  ${prop}: var(${prop});\n`
    })
    
    css += '}\n'
    return css
  }

  /**
   * Optimize theme switching performance
   * @returns {Object} Optimization strategies
   */
  optimizeThemeSwitching() {
    const commonProperties = this.findCommonProperties()
    const themeSpecificProperties = this.findThemeSpecificProperties()
    
    return {
      common: commonProperties,
      themeSpecific: themeSpecificProperties,
      strategy: 'Use CSS custom properties for common values, theme-specific overrides for differences'
    }
  }

  /**
   * Find properties common across all themes
   * @returns {Array} Common properties
   */
  findCommonProperties() {
    const themes = Array.from(this.themeProperties.keys())
    if (themes.length === 0) return []
    
    let common = new Set(this.themeProperties.get(themes[0]))
    
    for (let i = 1; i < themes.length; i++) {
      const themeProps = this.themeProperties.get(themes[i])
      common = new Set([...common].filter(prop => themeProps.has(prop)))
    }
    
    return Array.from(common)
  }

  /**
   * Find properties specific to individual themes
   * @returns {Object} Theme-specific properties
   */
  findThemeSpecificProperties() {
    const specific = {}
    const common = new Set(this.findCommonProperties())
    
    for (const [theme, properties] of this.themeProperties) {
      specific[theme] = Array.from(properties).filter(prop => !common.has(prop))
    }
    
    return specific
  }
}

/**
 * CSS Performance Monitor
 * Tracks CSS performance metrics in production
 */
export class CSSPerformanceMonitor {
  constructor() {
    this.metrics = {
      loadTimes: [],
      renderTimes: [],
      themeSwitch: []
    }
  }

  /**
   * Measure CSS load time
   * @param {string} cssFile - CSS file name
   * @returns {Promise} Load time measurement
   */
  measureCSSLoadTime(cssFile) {
    const startTime = performance.now()
    
    return new Promise((resolve) => {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = cssFile
      
      link.onload = () => {
        const loadTime = performance.now() - startTime
        this.metrics.loadTimes.push({ file: cssFile, time: loadTime })
        resolve(loadTime)
      }
      
      document.head.appendChild(link)
    })
  }

  /**
   * Measure theme switch performance
   * @param {Function} switchFunction - Theme switching function
   * @returns {number} Switch time in milliseconds
   */
  measureThemeSwitch(switchFunction) {
    const startTime = performance.now()
    
    switchFunction()
    
    // Use requestAnimationFrame to measure after paint
    return new Promise((resolve) => {
      requestAnimationFrame(() => {
        const switchTime = performance.now() - startTime
        this.metrics.themeSwitch.push(switchTime)
        resolve(switchTime)
      })
    })
  }

  /**
   * Get performance summary
   * @returns {Object} Performance metrics
   */
  getPerformanceSummary() {
    return {
      averageLoadTime: this.calculateAverage(this.metrics.loadTimes.map(m => m.time)),
      averageThemeSwitchTime: this.calculateAverage(this.metrics.themeSwitch),
      totalMeasurements: {
        loads: this.metrics.loadTimes.length,
        switches: this.metrics.themeSwitch.length
      }
    }
  }

  /**
   * Calculate average from array of numbers
   * @param {Array} numbers - Array of numbers
   * @returns {number} Average value
   */
  calculateAverage(numbers) {
    if (numbers.length === 0) return 0
    return numbers.reduce((sum, num) => sum + num, 0) / numbers.length
  }
}

// Export singleton instances for global use
export const cssOptimizer = new CSSOptimizer()
export const themeCSSOptimizer = new ThemeCSSOptimizer()
export const cssPerformanceMonitor = new CSSPerformanceMonitor()

// Development-only utilities
if (process.env.NODE_ENV === 'development') {
  // Add CSS optimization debugging to window object
  window.cssOptimizer = cssOptimizer
  window.themeCSSOptimizer = themeCSSOptimizer
  window.cssPerformanceMonitor = cssPerformanceMonitor
}