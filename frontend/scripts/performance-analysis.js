#!/usr/bin/env node

/**
 * Performance Analysis Script
 * Analyzes the theme system performance and provides optimization recommendations
 */

const fs = require('fs')
const path = require('path')
const { execSync } = require('child_process')

class PerformanceAnalyzer {
  constructor() {
    this.results = {
      bundleSize: {},
      buildTime: {},
      themeSystemImpact: {},
      recommendations: []
    }
  }

  /**
   * Analyze bundle sizes
   */
  analyzeBundleSize() {
    console.log('📊 Analyzing bundle sizes...')
    
    try {
      // Build the project
      const buildStart = Date.now()
      execSync('npm run build', { stdio: 'pipe' })
      const buildTime = Date.now() - buildStart
      
      this.results.buildTime.total = buildTime
      console.log(`✅ Build completed in ${buildTime}ms`)
      
      // Analyze dist directory
      const distPath = path.join(process.cwd(), 'dist')
      if (fs.existsSync(distPath)) {
        this.analyzeBundleFiles(distPath)
      }
      
    } catch (error) {
      console.error('❌ Build failed:', error.message)
      this.results.recommendations.push({
        type: 'error',
        message: 'Build process failed',
        action: 'Fix compilation errors before performance analysis'
      })
    }
  }

  /**
   * Analyze bundle files
   */
  analyzeBundleFiles(distPath) {
    const jsDir = path.join(distPath, 'js')
    const cssDir = path.join(distPath, 'css')
    
    // Analyze JavaScript files
    if (fs.existsSync(jsDir)) {
      const jsFiles = fs.readdirSync(jsDir).filter(file => file.endsWith('.js'))
      let totalJsSize = 0
      let themeJsSize = 0
      
      jsFiles.forEach(file => {
        const filePath = path.join(jsDir, file)
        const stats = fs.statSync(filePath)
        totalJsSize += stats.size
        
        // Check if file contains theme-related code
        if (file.includes('theme') || this.containsThemeCode(filePath)) {
          themeJsSize += stats.size
        }
      })
      
      this.results.bundleSize.totalJs = totalJsSize
      this.results.bundleSize.themeJs = themeJsSize
      this.results.bundleSize.jsFiles = jsFiles.length
      
      console.log(`📦 JavaScript: ${this.formatBytes(totalJsSize)} (${jsFiles.length} files)`)
      console.log(`🎨 Theme JS: ${this.formatBytes(themeJsSize)} (${((themeJsSize/totalJsSize)*100).toFixed(1)}%)`)
    }
    
    // Analyze CSS files
    if (fs.existsSync(cssDir)) {
      const cssFiles = fs.readdirSync(cssDir).filter(file => file.endsWith('.css'))
      let totalCssSize = 0
      let themeCssSize = 0
      
      cssFiles.forEach(file => {
        const filePath = path.join(cssDir, file)
        const stats = fs.statSync(filePath)
        totalCssSize += stats.size
        
        if (file.includes('theme') || this.containsThemeStyles(filePath)) {
          themeCssSize += stats.size
        }
      })
      
      this.results.bundleSize.totalCss = totalCssSize
      this.results.bundleSize.themeCss = themeCssSize
      this.results.bundleSize.cssFiles = cssFiles.length
      
      console.log(`🎨 CSS: ${this.formatBytes(totalCssSize)} (${cssFiles.length} files)`)
      console.log(`🌙 Theme CSS: ${this.formatBytes(themeCssSize)} (${((themeCssSize/totalCssSize)*100).toFixed(1)}%)`)
    }
  }

  /**
   * Check if JS file contains theme-related code
   */
  containsThemeCode(filePath) {
    try {
      const content = fs.readFileSync(filePath, 'utf8')
      return content.includes('theme') || 
             content.includes('data-theme') || 
             content.includes('matchMedia') ||
             content.includes('prefers-color-scheme')
    } catch {
      return false
    }
  }

  /**
   * Check if CSS file contains theme-related styles
   */
  containsThemeStyles(filePath) {
    try {
      const content = fs.readFileSync(filePath, 'utf8')
      return content.includes('--color-') || 
             content.includes('[data-theme') ||
             content.includes(':root')
    } catch {
      return false
    }
  }

  /**
   * Analyze theme system impact
   */
  analyzeThemeSystemImpact() {
    console.log('\n🔍 Analyzing theme system impact...')
    
    const srcPath = path.join(process.cwd(), 'src')
    const themeFiles = this.findThemeFiles(srcPath)
    
    let totalThemeSize = 0
    themeFiles.forEach(file => {
      const stats = fs.statSync(file)
      totalThemeSize += stats.size
    })
    
    this.results.themeSystemImpact = {
      files: themeFiles.length,
      totalSize: totalThemeSize,
      fileList: themeFiles.map(f => path.relative(srcPath, f))
    }
    
    console.log(`📁 Theme files: ${themeFiles.length}`)
    console.log(`📏 Source size: ${this.formatBytes(totalThemeSize)}`)
    
    // Calculate impact percentage
    const totalSrcSize = this.calculateDirectorySize(srcPath)
    const impactPercentage = ((totalThemeSize / totalSrcSize) * 100).toFixed(1)
    console.log(`📊 Theme system impact: ${impactPercentage}% of source code`)
  }

  /**
   * Find theme-related files
   */
  findThemeFiles(dir) {
    const themeFiles = []
    
    const scanDirectory = (currentDir) => {
      const items = fs.readdirSync(currentDir)
      
      items.forEach(item => {
        const itemPath = path.join(currentDir, item)
        const stats = fs.statSync(itemPath)
        
        if (stats.isDirectory()) {
          scanDirectory(itemPath)
        } else if (this.isThemeFile(itemPath)) {
          themeFiles.push(itemPath)
        }
      })
    }
    
    scanDirectory(dir)
    return themeFiles
  }

  /**
   * Check if file is theme-related
   */
  isThemeFile(filePath) {
    const fileName = path.basename(filePath).toLowerCase()
    const fileContent = this.getFileContent(filePath)
    
    return fileName.includes('theme') ||
           filePath.includes('/themes/') ||
           filePath.includes('ThemeToggle') ||
           (fileContent && (
             fileContent.includes('useTheme') ||
             fileContent.includes('theme/') ||
             fileContent.includes('data-theme') ||
             fileContent.includes('--color-')
           ))
  }

  /**
   * Get file content safely
   */
  getFileContent(filePath) {
    try {
      return fs.readFileSync(filePath, 'utf8')
    } catch {
      return null
    }
  }

  /**
   * Calculate directory size
   */
  calculateDirectorySize(dir) {
    let totalSize = 0
    
    const scanDirectory = (currentDir) => {
      const items = fs.readdirSync(currentDir)
      
      items.forEach(item => {
        const itemPath = path.join(currentDir, item)
        const stats = fs.statSync(itemPath)
        
        if (stats.isDirectory()) {
          scanDirectory(itemPath)
        } else {
          totalSize += stats.size
        }
      })
    }
    
    scanDirectory(dir)
    return totalSize
  }

  /**
   * Generate performance recommendations
   */
  generateRecommendations() {
    console.log('\n💡 Generating recommendations...')
    
    const { bundleSize, themeSystemImpact } = this.results
    
    // Bundle size recommendations
    if (bundleSize.totalJs > 2 * 1024 * 1024) { // 2MB
      this.results.recommendations.push({
        type: 'optimization',
        category: 'bundle-size',
        message: `JavaScript bundle is large (${this.formatBytes(bundleSize.totalJs)})`,
        action: 'Consider code splitting and lazy loading'
      })
    }
    
    if (bundleSize.themeJs > 100 * 1024) { // 100KB
      this.results.recommendations.push({
        type: 'optimization',
        category: 'theme-size',
        message: `Theme JavaScript is large (${this.formatBytes(bundleSize.themeJs)})`,
        action: 'Optimize theme utilities and consider lazy loading'
      })
    }
    
    // Theme system recommendations
    if (themeSystemImpact.files > 20) {
      this.results.recommendations.push({
        type: 'architecture',
        category: 'file-count',
        message: `Many theme files (${themeSystemImpact.files})`,
        action: 'Consider consolidating theme utilities'
      })
    }
    
    // Performance budget recommendations
    this.results.recommendations.push({
      type: 'budget',
      category: 'performance',
      message: 'Theme switching should complete within 16ms (60fps)',
      action: 'Use CSS custom properties for instant theme updates'
    })
    
    this.results.recommendations.push({
      type: 'budget',
      category: 'performance',
      message: 'Theme initialization should complete within 100ms',
      action: 'Optimize theme detection and localStorage access'
    })
  }

  /**
   * Format bytes to human readable
   */
  formatBytes(bytes) {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  /**
   * Generate performance report
   */
  generateReport() {
    console.log('\n📋 Performance Analysis Report')
    console.log('================================')
    
    // Bundle Analysis
    console.log('\n📦 Bundle Analysis:')
    if (this.results.bundleSize.totalJs) {
      console.log(`  JavaScript: ${this.formatBytes(this.results.bundleSize.totalJs)}`)
      console.log(`  Theme JS: ${this.formatBytes(this.results.bundleSize.themeJs)}`)
    }
    if (this.results.bundleSize.totalCss) {
      console.log(`  CSS: ${this.formatBytes(this.results.bundleSize.totalCss)}`)
      console.log(`  Theme CSS: ${this.formatBytes(this.results.bundleSize.themeCss)}`)
    }
    
    // Theme System Impact
    console.log('\n🎨 Theme System Impact:')
    console.log(`  Files: ${this.results.themeSystemImpact.files}`)
    console.log(`  Source size: ${this.formatBytes(this.results.themeSystemImpact.totalSize)}`)
    
    // Build Performance
    console.log('\n⏱️  Build Performance:')
    console.log(`  Build time: ${this.results.buildTime.total}ms`)
    
    // Recommendations
    console.log('\n💡 Recommendations:')
    this.results.recommendations.forEach((rec, index) => {
      console.log(`  ${index + 1}. [${rec.category}] ${rec.message}`)
      console.log(`     Action: ${rec.action}`)
    })
    
    // Performance Budgets
    console.log('\n🎯 Performance Budgets:')
    console.log('  Theme switching: < 16ms (60fps)')
    console.log('  Theme initialization: < 100ms')
    console.log('  Bundle size: < 2MB total')
    console.log('  Theme overhead: < 10% of bundle')
    
    return this.results
  }

  /**
   * Run complete analysis
   */
  async run() {
    console.log('🚀 Starting performance analysis...\n')
    
    this.analyzeBundleSize()
    this.analyzeThemeSystemImpact()
    this.generateRecommendations()
    
    const report = this.generateReport()
    
    // Save report to file
    const reportPath = path.join(process.cwd(), 'performance-report.json')
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2))
    console.log(`\n📄 Report saved to: ${reportPath}`)
    
    return report
  }
}

// Run analysis if called directly
if (require.main === module) {
  const analyzer = new PerformanceAnalyzer()
  analyzer.run().catch(console.error)
}

module.exports = PerformanceAnalyzer