#!/usr/bin/env node

/**
 * CSS Optimization Build Script
 * 
 * This script optimizes CSS for production builds by:
 * - Analyzing CSS custom property usage
 * - Removing unused styles
 * - Optimizing theme CSS bundles
 * - Generating performance reports
 */

const fs = require('fs').promises
const path = require('path')
const { PurgeCSS } = require('purgecss')

class CSSBuildOptimizer {
  constructor() {
    this.srcDir = path.join(__dirname, '../src')
    this.assetsDir = path.join(this.srcDir, 'assets/css')
    this.distDir = path.join(__dirname, '../dist')
    this.reportDir = path.join(__dirname, '../reports')
    
    this.stats = {
      originalSize: 0,
      optimizedSize: 0,
      removedSelectors: 0,
      keptSelectors: 0,
      customProperties: {
        defined: 0,
        used: 0,
        unused: []
      }
    }
  }

  /**
   * Run the complete CSS optimization process
   */
  async optimize() {
    console.log('🎨 Starting CSS optimization...')
    
    try {
      // Ensure directories exist
      await this.ensureDirectories()
      
      // Analyze current CSS
      console.log('📊 Analyzing CSS usage...')
      await this.analyzeCSSUsage()
      
      // Optimize theme CSS
      console.log('🌙 Optimizing theme CSS...')
      await this.optimizeThemeCSS()
      
      // Purge unused CSS
      console.log('🧹 Purging unused CSS...')
      await this.purgeUnusedCSS()
      
      // Generate critical CSS
      console.log('⚡ Generating critical CSS...')
      await this.generateCriticalCSS()
      
      // Create optimization report
      console.log('📋 Generating optimization report...')
      await this.generateReport()
      
      console.log('✅ CSS optimization complete!')
      this.printSummary()
      
    } catch (error) {
      console.error('❌ CSS optimization failed:', error)
      process.exit(1)
    }
  }

  /**
   * Ensure required directories exist
   */
  async ensureDirectories() {
    const dirs = [this.distDir, this.reportDir]
    
    for (const dir of dirs) {
      try {
        await fs.access(dir)
      } catch {
        await fs.mkdir(dir, { recursive: true })
      }
    }
  }

  /**
   * Analyze CSS custom property usage
   */
  async analyzeCSSUsage() {
    const cssFiles = await this.findCSSFiles()
    const vueFiles = await this.findVueFiles()
    
    const definedProperties = new Set()
    const usedProperties = new Set()
    
    // Analyze CSS files for defined properties
    for (const file of cssFiles) {
      const content = await fs.readFile(file, 'utf8')
      const defined = this.extractDefinedProperties(content)
      defined.forEach(prop => definedProperties.add(prop))
      
      const used = this.extractUsedProperties(content)
      used.forEach(prop => usedProperties.add(prop))
    }
    
    // Analyze Vue files for used properties
    for (const file of vueFiles) {
      const content = await fs.readFile(file, 'utf8')
      const used = this.extractUsedProperties(content)
      used.forEach(prop => usedProperties.add(prop))
    }
    
    this.stats.customProperties.defined = definedProperties.size
    this.stats.customProperties.used = usedProperties.size
    this.stats.customProperties.unused = Array.from(definedProperties)
      .filter(prop => !usedProperties.has(prop))
  }

  /**
   * Optimize theme-specific CSS
   */
  async optimizeThemeCSS() {
    const themeFiles = [
      'themes/variables.css',
      'themes/light.css',
      'themes/dark.css'
    ]
    
    const optimizedThemes = {}
    
    for (const themeFile of themeFiles) {
      const filePath = path.join(this.assetsDir, themeFile)
      
      try {
        const content = await fs.readFile(filePath, 'utf8')
        const optimized = await this.optimizeThemeFile(content, themeFile)
        optimizedThemes[themeFile] = optimized
        
        // Write optimized version
        const outputPath = path.join(this.distDir, 'css', themeFile)
        await fs.mkdir(path.dirname(outputPath), { recursive: true })
        await fs.writeFile(outputPath, optimized)
        
      } catch (error) {
        console.warn(`⚠️  Could not optimize ${themeFile}:`, error.message)
      }
    }
    
    return optimizedThemes
  }

  /**
   * Optimize individual theme file
   */
  async optimizeThemeFile(content, filename) {
    // Remove comments in production
    let optimized = content.replace(/\/\*[\s\S]*?\*\//g, '')
    
    // Minimize whitespace
    optimized = optimized
      .replace(/\s+/g, ' ')
      .replace(/;\s*}/g, '}')
      .replace(/{\s*/g, '{')
      .replace(/:\s*/g, ':')
      .replace(/,\s*/g, ',')
      .trim()
    
    // Optimize CSS custom properties
    if (filename.includes('variables')) {
      optimized = this.optimizeCustomProperties(optimized)
    }
    
    return optimized
  }

  /**
   * Optimize CSS custom properties
   */
  optimizeCustomProperties(css) {
    const lines = css.split('\n')
    const optimizedLines = []
    const seenProperties = new Set()
    
    for (const line of lines) {
      const trimmed = line.trim()
      
      // Skip duplicate property definitions
      if (trimmed.startsWith('--')) {
        const propName = trimmed.split(':')[0].trim()
        if (seenProperties.has(propName)) {
          continue
        }
        seenProperties.add(propName)
      }
      
      optimizedLines.push(trimmed)
    }
    
    return optimizedLines.join('\n')
  }

  /**
   * Purge unused CSS using PurgeCSS
   */
  async purgeUnusedCSS() {
    const purgeCSSConfig = require('../purgecss.config.js')
    
    try {
      const purgeCSSResults = await new PurgeCSS().purge({
        ...purgeCSSConfig,
        css: [path.join(this.assetsDir, '**/*.css')]
      })
      
      for (const result of purgeCSSResults) {
        const filename = path.basename(result.file)
        const outputPath = path.join(this.distDir, 'css', 'purged', filename)
        
        await fs.mkdir(path.dirname(outputPath), { recursive: true })
        await fs.writeFile(outputPath, result.css)
        
        // Update stats
        this.stats.originalSize += result.css.length
        this.stats.removedSelectors += result.rejected ? result.rejected.length : 0
      }
      
    } catch (error) {
      console.warn('⚠️  PurgeCSS optimization failed:', error.message)
    }
  }

  /**
   * Generate critical CSS for above-the-fold content
   */
  async generateCriticalCSS() {
    const criticalSelectors = [
      ':root',
      'html',
      'body',
      '.app',
      '.navbar',
      '.main-content',
      '.container',
      '.btn',
      '.btn-primary',
      '.form-control',
      '.card',
      '.loading-spinner',
      '.error-boundary'
    ]
    
    const criticalCSS = this.generateMinimalCriticalCSS(criticalSelectors)
    
    const outputPath = path.join(this.distDir, 'css', 'critical.css')
    await fs.writeFile(outputPath, criticalCSS)
    
    // Also generate inline version for HTML
    const inlineCSS = this.minifyCSS(criticalCSS)
    const inlinePath = path.join(this.distDir, 'css', 'critical.inline.css')
    await fs.writeFile(inlinePath, inlineCSS)
  }

  /**
   * Generate minimal critical CSS
   */
  generateMinimalCriticalCSS(selectors) {
    const criticalProperties = [
      '--color-bg-primary: #ffffff',
      '--color-text-primary: #1e293b',
      '--font-family-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      '--font-size-base: 1rem',
      '--line-height-normal: 1.5',
      '--space-4: 1rem',
      '--radius-md: 0.375rem',
      '--shadow-sm: 0 1px 2px 0 rgb(0 0 0 / 0.05)',
      '--transition-fast: 150ms ease-in-out'
    ]
    
    let css = ':root {\n'
    criticalProperties.forEach(prop => {
      css += `  ${prop};\n`
    })
    css += '}\n\n'
    
    // Add dark theme overrides
    css += '[data-theme="dark"] {\n'
    css += '  --color-bg-primary: #0f172a;\n'
    css += '  --color-text-primary: #f8fafc;\n'
    css += '}\n\n'
    
    // Add basic component styles
    css += 'body { font-family: var(--font-family-sans); color: var(--color-text-primary); background: var(--color-bg-primary); }\n'
    css += '.btn { padding: var(--space-4); border-radius: var(--radius-md); transition: var(--transition-fast); }\n'
    css += '.loading-spinner { animation: spin 1s linear infinite; }\n'
    css += '@keyframes spin { to { transform: rotate(360deg); } }\n'
    
    return css
  }

  /**
   * Minify CSS content
   */
  minifyCSS(css) {
    return css
      .replace(/\/\*[\s\S]*?\*\//g, '') // Remove comments
      .replace(/\s+/g, ' ') // Collapse whitespace
      .replace(/;\s*}/g, '}') // Remove last semicolon in blocks
      .replace(/{\s*/g, '{') // Remove space after opening brace
      .replace(/:\s*/g, ':') // Remove space after colon
      .replace(/,\s*/g, ',') // Remove space after comma
      .trim()
  }

  /**
   * Find all CSS files
   */
  async findCSSFiles() {
    return this.findFiles(this.assetsDir, '.css')
  }

  /**
   * Find all Vue files
   */
  async findVueFiles() {
    return this.findFiles(this.srcDir, '.vue')
  }

  /**
   * Recursively find files with specific extension
   */
  async findFiles(dir, extension) {
    const files = []
    
    try {
      const entries = await fs.readdir(dir, { withFileTypes: true })
      
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name)
        
        if (entry.isDirectory()) {
          const subFiles = await this.findFiles(fullPath, extension)
          files.push(...subFiles)
        } else if (entry.name.endsWith(extension)) {
          files.push(fullPath)
        }
      }
    } catch (error) {
      // Directory doesn't exist or can't be read
    }
    
    return files
  }

  /**
   * Extract defined CSS custom properties
   */
  extractDefinedProperties(content) {
    const matches = content.match(/--[\w-]+(?=\s*:)/g)
    return matches ? [...new Set(matches)] : []
  }

  /**
   * Extract used CSS custom properties
   */
  extractUsedProperties(content) {
    const matches = content.match(/var\(\s*(--[\w-]+)/g)
    return matches ? [...new Set(matches.map(match => match.replace(/var\(\s*/, '')))] : []
  }

  /**
   * Generate optimization report
   */
  async generateReport() {
    const report = {
      timestamp: new Date().toISOString(),
      stats: this.stats,
      recommendations: this.generateRecommendations(),
      files: {
        analyzed: await this.getFileStats(),
        generated: [
          'css/critical.css',
          'css/critical.inline.css',
          'css/themes/variables.css',
          'css/themes/light.css',
          'css/themes/dark.css'
        ]
      }
    }
    
    const reportPath = path.join(this.reportDir, 'css-optimization.json')
    await fs.writeFile(reportPath, JSON.stringify(report, null, 2))
    
    // Generate human-readable report
    const readableReport = this.generateReadableReport(report)
    const readablePath = path.join(this.reportDir, 'css-optimization.md')
    await fs.writeFile(readablePath, readableReport)
  }

  /**
   * Get file statistics
   */
  async getFileStats() {
    const cssFiles = await this.findCSSFiles()
    const vueFiles = await this.findVueFiles()
    
    return {
      css: cssFiles.length,
      vue: vueFiles.length,
      total: cssFiles.length + vueFiles.length
    }
  }

  /**
   * Generate optimization recommendations
   */
  generateRecommendations() {
    const recommendations = []
    
    if (this.stats.customProperties.unused.length > 0) {
      recommendations.push({
        type: 'warning',
        title: 'Unused CSS Custom Properties',
        description: `${this.stats.customProperties.unused.length} CSS custom properties are defined but not used`,
        action: 'Consider removing unused properties to reduce bundle size',
        properties: this.stats.customProperties.unused.slice(0, 10) // Show first 10
      })
    }
    
    const efficiency = (this.stats.customProperties.used / this.stats.customProperties.defined) * 100
    if (efficiency < 80) {
      recommendations.push({
        type: 'info',
        title: 'CSS Property Efficiency',
        description: `Only ${efficiency.toFixed(1)}% of defined CSS properties are being used`,
        action: 'Review and remove unused properties to improve efficiency'
      })
    }
    
    if (this.stats.originalSize > 100000) { // 100KB
      recommendations.push({
        type: 'warning',
        title: 'Large CSS Bundle',
        description: `CSS bundle size is ${(this.stats.originalSize / 1024).toFixed(1)}KB`,
        action: 'Consider code splitting or lazy loading non-critical CSS'
      })
    }
    
    return recommendations
  }

  /**
   * Generate human-readable report
   */
  generateReadableReport(report) {
    const { stats, recommendations } = report
    
    let markdown = '# CSS Optimization Report\n\n'
    markdown += `Generated: ${new Date(report.timestamp).toLocaleString()}\n\n`
    
    markdown += '## Summary\n\n'
    markdown += `- **CSS Custom Properties**: ${stats.customProperties.defined} defined, ${stats.customProperties.used} used\n`
    markdown += `- **Efficiency**: ${((stats.customProperties.used / stats.customProperties.defined) * 100).toFixed(1)}%\n`
    markdown += `- **Bundle Size**: ${(stats.originalSize / 1024).toFixed(1)}KB\n`
    markdown += `- **Files Analyzed**: ${report.files.analyzed.total}\n\n`
    
    if (recommendations.length > 0) {
      markdown += '## Recommendations\n\n'
      recommendations.forEach((rec, index) => {
        markdown += `### ${index + 1}. ${rec.title}\n\n`
        markdown += `**Type**: ${rec.type}\n\n`
        markdown += `**Description**: ${rec.description}\n\n`
        markdown += `**Action**: ${rec.action}\n\n`
        
        if (rec.properties) {
          markdown += '**Affected Properties**:\n'
          rec.properties.forEach(prop => {
            markdown += `- \`${prop}\`\n`
          })
          markdown += '\n'
        }
      })
    }
    
    markdown += '## Generated Files\n\n'
    report.files.generated.forEach(file => {
      markdown += `- \`${file}\`\n`
    })
    
    return markdown
  }

  /**
   * Print optimization summary
   */
  printSummary() {
    console.log('\n📊 CSS Optimization Summary:')
    console.log(`   Custom Properties: ${this.stats.customProperties.used}/${this.stats.customProperties.defined} used`)
    console.log(`   Efficiency: ${((this.stats.customProperties.used / this.stats.customProperties.defined) * 100).toFixed(1)}%`)
    console.log(`   Bundle Size: ${(this.stats.originalSize / 1024).toFixed(1)}KB`)
    
    if (this.stats.customProperties.unused.length > 0) {
      console.log(`   ⚠️  ${this.stats.customProperties.unused.length} unused properties found`)
    }
    
    console.log(`\n📋 Report saved to: reports/css-optimization.md`)
  }
}

// Run optimization if called directly
if (require.main === module) {
  const optimizer = new CSSBuildOptimizer()
  optimizer.optimize().catch(console.error)
}

module.exports = CSSBuildOptimizer