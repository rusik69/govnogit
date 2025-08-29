#!/usr/bin/env node

/**
 * JavaScript Bundle Optimization Script
 * 
 * This script analyzes and optimizes JavaScript bundles by:
 * - Analyzing code splitting effectiveness
 * - Identifying unused code
 * - Optimizing lazy loading strategies
 * - Generating bundle size reports
 */

const fs = require('fs').promises
const path = require('path')
const { execSync } = require('child_process')

class JSBundleOptimizer {
  constructor() {
    this.srcDir = path.join(__dirname, '../src')
    this.distDir = path.join(__dirname, '../dist')
    this.reportDir = path.join(__dirname, '../reports')
    
    this.stats = {
      totalFiles: 0,
      lazyLoadedFiles: 0,
      bundleSize: 0,
      chunkSizes: {},
      unusedExports: [],
      optimizationOpportunities: []
    }
  }

  /**
   * Run JavaScript optimization analysis
   */
  async optimize() {
    console.log('🚀 Starting JavaScript bundle optimization...')
    
    try {
      // Ensure directories exist
      await this.ensureDirectories()
      
      // Analyze source code
      console.log('📊 Analyzing source code...')
      await this.analyzeSourceCode()
      
      // Check lazy loading implementation
      console.log('⚡ Analyzing lazy loading...')
      await this.analyzeLazyLoading()
      
      // Analyze bundle composition
      console.log('📦 Analyzing bundle composition...')
      await this.analyzeBundleComposition()
      
      // Check for optimization opportunities
      console.log('🔍 Finding optimization opportunities...')
      await this.findOptimizationOpportunities()
      
      // Generate webpack bundle analyzer report
      console.log('📈 Generating bundle analysis...')
      await this.generateBundleAnalysis()
      
      // Create optimization report
      console.log('📋 Generating optimization report...')
      await this.generateReport()
      
      console.log('✅ JavaScript optimization analysis complete!')
      this.printSummary()
      
    } catch (error) {
      console.error('❌ JavaScript optimization failed:', error)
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
   * Analyze source code structure
   */
  async analyzeSourceCode() {
    const jsFiles = await this.findJSFiles()
    const vueFiles = await this.findVueFiles()
    
    this.stats.totalFiles = jsFiles.length + vueFiles.length
    
    // Analyze imports and exports
    const importAnalysis = await this.analyzeImports([...jsFiles, ...vueFiles])
    const exportAnalysis = await this.analyzeExports(jsFiles)
    
    // Find unused exports
    this.stats.unusedExports = this.findUnusedExports(exportAnalysis, importAnalysis)
    
    // Analyze file sizes
    await this.analyzeFileSizes([...jsFiles, ...vueFiles])
  }

  /**
   * Analyze lazy loading implementation
   */
  async analyzeLazyLoading() {
    const files = await this.findJSFiles()
    let lazyLoadedCount = 0
    const lazyLoadingPatterns = []
    
    for (const file of files) {
      const content = await fs.readFile(file, 'utf8')
      
      // Check for dynamic imports
      const dynamicImports = content.match(/import\s*\(/g) || []
      if (dynamicImports.length > 0) {
        lazyLoadedCount++
        lazyLoadingPatterns.push({
          file: path.relative(this.srcDir, file),
          imports: dynamicImports.length
        })
      }
      
      // Check for webpack magic comments
      const webpackComments = content.match(/\/\*\s*webpackChunkName:/g) || []
      if (webpackComments.length > 0) {
        const existing = lazyLoadingPatterns.find(p => p.file === path.relative(this.srcDir, file))
        if (existing) {
          existing.webpackComments = webpackComments.length
        }
      }
    }
    
    this.stats.lazyLoadedFiles = lazyLoadedCount
    this.stats.lazyLoadingPatterns = lazyLoadingPatterns
  }

  /**
   * Analyze bundle composition
   */
  async analyzeBundleComposition() {
    // Check if dist directory exists (from previous build)
    try {
      await fs.access(this.distDir)
      
      const distFiles = await this.findDistFiles()
      let totalSize = 0
      const chunkSizes = {}
      
      for (const file of distFiles) {
        const stats = await fs.stat(file)
        const filename = path.basename(file)
        const size = stats.size
        
        totalSize += size
        chunkSizes[filename] = {
          size,
          sizeKB: (size / 1024).toFixed(2),
          type: this.getFileType(filename)
        }
      }
      
      this.stats.bundleSize = totalSize
      this.stats.chunkSizes = chunkSizes
      
    } catch (error) {
      console.warn('⚠️  No dist directory found, skipping bundle analysis')
    }
  }

  /**
   * Find optimization opportunities
   */
  async findOptimizationOpportunities() {
    const opportunities = []
    
    // Check for large files that could be split
    const jsFiles = await this.findJSFiles()
    for (const file of jsFiles) {
      const stats = await fs.stat(file)
      const content = await fs.readFile(file, 'utf8')
      
      if (stats.size > 50000) { // 50KB
        opportunities.push({
          type: 'large-file',
          file: path.relative(this.srcDir, file),
          size: stats.size,
          sizeKB: (stats.size / 1024).toFixed(2),
          suggestion: 'Consider splitting this large file into smaller modules'
        })
      }
      
      // Check for missing lazy loading
      if (content.includes('import ') && !content.includes('import(')) {
        const imports = content.match(/import\s+.*\s+from\s+['"][^'"]+['"]/g) || []
        if (imports.length > 10) {
          opportunities.push({
            type: 'missing-lazy-loading',
            file: path.relative(this.srcDir, file),
            imports: imports.length,
            suggestion: 'Consider implementing lazy loading for some imports'
          })
        }
      }
      
      // Check for potential tree shaking issues
      const defaultExports = content.match(/export\s+default/g) || []
      const namedExports = content.match(/export\s+(?:const|function|class)/g) || []
      
      if (defaultExports.length > 0 && namedExports.length === 0) {
        opportunities.push({
          type: 'tree-shaking',
          file: path.relative(this.srcDir, file),
          suggestion: 'Consider using named exports for better tree shaking'
        })
      }
    }
    
    // Check for unused dependencies
    const packageJson = await this.readPackageJson()
    if (packageJson) {
      const unusedDeps = await this.findUnusedDependencies(packageJson)
      if (unusedDeps.length > 0) {
        opportunities.push({
          type: 'unused-dependencies',
          dependencies: unusedDeps,
          suggestion: 'Remove unused dependencies to reduce bundle size'
        })
      }
    }
    
    this.stats.optimizationOpportunities = opportunities
  }

  /**
   * Generate webpack bundle analyzer report
   */
  async generateBundleAnalysis() {
    try {
      // Check if webpack-bundle-analyzer is available
      const analyzerPath = path.join(__dirname, '../node_modules/.bin/webpack-bundle-analyzer')
      
      try {
        await fs.access(analyzerPath)
      } catch {
        console.warn('⚠️  webpack-bundle-analyzer not found, skipping bundle analysis')
        return
      }
      
      // Look for stats.json file
      const statsPath = path.join(this.distDir, 'stats.json')
      
      try {
        await fs.access(statsPath)
        
        // Generate HTML report
        const reportPath = path.join(this.reportDir, 'bundle-analysis.html')
        execSync(`npx webpack-bundle-analyzer ${statsPath} --mode static --report ${reportPath}`, {
          cwd: path.dirname(__dirname),
          stdio: 'pipe'
        })
        
        console.log(`📊 Bundle analysis report generated: ${reportPath}`)
        
      } catch {
        console.warn('⚠️  No webpack stats found, run build with --analyze flag first')
      }
      
    } catch (error) {
      console.warn('⚠️  Failed to generate bundle analysis:', error.message)
    }
  }

  /**
   * Find JavaScript files
   */
  async findJSFiles() {
    return this.findFiles(this.srcDir, '.js')
  }

  /**
   * Find Vue files
   */
  async findVueFiles() {
    return this.findFiles(this.srcDir, '.vue')
  }

  /**
   * Find dist files
   */
  async findDistFiles() {
    return this.findFiles(this.distDir, ['.js', '.css'])
  }

  /**
   * Recursively find files with specific extensions
   */
  async findFiles(dir, extensions) {
    const files = []
    const exts = Array.isArray(extensions) ? extensions : [extensions]
    
    try {
      const entries = await fs.readdir(dir, { withFileTypes: true })
      
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name)
        
        if (entry.isDirectory()) {
          const subFiles = await this.findFiles(fullPath, extensions)
          files.push(...subFiles)
        } else if (exts.some(ext => entry.name.endsWith(ext))) {
          files.push(fullPath)
        }
      }
    } catch (error) {
      // Directory doesn't exist or can't be read
    }
    
    return files
  }

  /**
   * Analyze imports in files
   */
  async analyzeImports(files) {
    const imports = new Map()
    
    for (const file of files) {
      const content = await fs.readFile(file, 'utf8')
      const fileImports = this.extractImports(content)
      
      for (const imp of fileImports) {
        if (!imports.has(imp.module)) {
          imports.set(imp.module, new Set())
        }
        imports.get(imp.module).add(imp.imported)
      }
    }
    
    return imports
  }

  /**
   * Analyze exports in files
   */
  async analyzeExports(files) {
    const exports = new Map()
    
    for (const file of files) {
      const content = await fs.readFile(file, 'utf8')
      const fileExports = this.extractExports(content)
      
      const relativePath = path.relative(this.srcDir, file)
      exports.set(relativePath, fileExports)
    }
    
    return exports
  }

  /**
   * Extract imports from file content
   */
  extractImports(content) {
    const imports = []
    
    // Named imports: import { a, b } from 'module'
    const namedImportRegex = /import\s*{\s*([^}]+)\s*}\s*from\s*['"]([^'"]+)['"]/g
    let match
    
    while ((match = namedImportRegex.exec(content)) !== null) {
      const importedItems = match[1].split(',').map(item => item.trim())
      for (const item of importedItems) {
        imports.push({
          type: 'named',
          imported: item,
          module: match[2]
        })
      }
    }
    
    // Default imports: import module from 'module'
    const defaultImportRegex = /import\s+(\w+)\s+from\s*['"]([^'"]+)['"]/g
    while ((match = defaultImportRegex.exec(content)) !== null) {
      imports.push({
        type: 'default',
        imported: match[1],
        module: match[2]
      })
    }
    
    // Dynamic imports: import('module')
    const dynamicImportRegex = /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g
    while ((match = dynamicImportRegex.exec(content)) !== null) {
      imports.push({
        type: 'dynamic',
        imported: '*',
        module: match[1]
      })
    }
    
    return imports
  }

  /**
   * Extract exports from file content
   */
  extractExports(content) {
    const exports = []
    
    // Named exports: export const/function/class name
    const namedExportRegex = /export\s+(?:const|function|class)\s+(\w+)/g
    let match
    
    while ((match = namedExportRegex.exec(content)) !== null) {
      exports.push({
        type: 'named',
        name: match[1]
      })
    }
    
    // Export object: export { a, b }
    const objectExportRegex = /export\s*{\s*([^}]+)\s*}/g
    while ((match = objectExportRegex.exec(content)) !== null) {
      const exportedItems = match[1].split(',').map(item => item.trim())
      for (const item of exportedItems) {
        exports.push({
          type: 'named',
          name: item
        })
      }
    }
    
    // Default export
    if (content.includes('export default')) {
      exports.push({
        type: 'default',
        name: 'default'
      })
    }
    
    return exports
  }

  /**
   * Find unused exports
   */
  findUnusedExports(exportAnalysis, importAnalysis) {
    const unused = []
    
    for (const [file, fileExports] of exportAnalysis) {
      for (const exp of fileExports) {
        if (exp.type === 'default') continue // Skip default exports
        
        let isUsed = false
        for (const [, importedItems] of importAnalysis) {
          if (importedItems.has(exp.name)) {
            isUsed = true
            break
          }
        }
        
        if (!isUsed) {
          unused.push({
            file,
            export: exp.name,
            type: exp.type
          })
        }
      }
    }
    
    return unused
  }

  /**
   * Analyze file sizes
   */
  async analyzeFileSizes(files) {
    const sizes = []
    
    for (const file of files) {
      const stats = await fs.stat(file)
      sizes.push({
        file: path.relative(this.srcDir, file),
        size: stats.size,
        sizeKB: (stats.size / 1024).toFixed(2)
      })
    }
    
    // Sort by size descending
    sizes.sort((a, b) => b.size - a.size)
    
    this.stats.fileSizes = sizes.slice(0, 20) // Top 20 largest files
  }

  /**
   * Read package.json
   */
  async readPackageJson() {
    try {
      const packagePath = path.join(path.dirname(this.srcDir), 'package.json')
      const content = await fs.readFile(packagePath, 'utf8')
      return JSON.parse(content)
    } catch (error) {
      console.warn('⚠️  Could not read package.json')
      return null
    }
  }

  /**
   * Find unused dependencies
   */
  async findUnusedDependencies(packageJson) {
    const dependencies = Object.keys(packageJson.dependencies || {})
    const devDependencies = Object.keys(packageJson.devDependencies || {})
    const allDeps = [...dependencies, ...devDependencies]
    
    const files = await this.findJSFiles()
    const vueFiles = await this.findVueFiles()
    const allFiles = [...files, ...vueFiles]
    
    const usedDeps = new Set()
    
    for (const file of allFiles) {
      const content = await fs.readFile(file, 'utf8')
      
      for (const dep of allDeps) {
        if (content.includes(`'${dep}'`) || content.includes(`"${dep}"`)) {
          usedDeps.add(dep)
        }
      }
    }
    
    return allDeps.filter(dep => !usedDeps.has(dep))
  }

  /**
   * Get file type from filename
   */
  getFileType(filename) {
    if (filename.includes('vendor')) return 'vendor'
    if (filename.includes('chunk')) return 'chunk'
    if (filename.includes('runtime')) return 'runtime'
    if (filename.endsWith('.css')) return 'css'
    if (filename.endsWith('.js')) return 'js'
    return 'other'
  }

  /**
   * Generate optimization report
   */
  async generateReport() {
    const report = {
      timestamp: new Date().toISOString(),
      stats: this.stats,
      recommendations: this.generateRecommendations(),
      summary: this.generateSummary()
    }
    
    // JSON report
    const jsonPath = path.join(this.reportDir, 'js-optimization.json')
    await fs.writeFile(jsonPath, JSON.stringify(report, null, 2))
    
    // Markdown report
    const markdownReport = this.generateMarkdownReport(report)
    const markdownPath = path.join(this.reportDir, 'js-optimization.md')
    await fs.writeFile(markdownPath, markdownReport)
  }

  /**
   * Generate recommendations
   */
  generateRecommendations() {
    const recommendations = []
    
    // Lazy loading recommendations
    const lazyLoadingRatio = this.stats.lazyLoadedFiles / this.stats.totalFiles
    if (lazyLoadingRatio < 0.3) {
      recommendations.push({
        type: 'performance',
        priority: 'high',
        title: 'Implement More Lazy Loading',
        description: `Only ${(lazyLoadingRatio * 100).toFixed(1)}% of files use lazy loading`,
        action: 'Consider implementing lazy loading for route components and large modules'
      })
    }
    
    // Bundle size recommendations
    if (this.stats.bundleSize > 1000000) { // 1MB
      recommendations.push({
        type: 'performance',
        priority: 'high',
        title: 'Large Bundle Size',
        description: `Total bundle size is ${(this.stats.bundleSize / 1024 / 1024).toFixed(2)}MB`,
        action: 'Implement code splitting and remove unused dependencies'
      })
    }
    
    // Unused exports
    if (this.stats.unusedExports.length > 0) {
      recommendations.push({
        type: 'cleanup',
        priority: 'medium',
        title: 'Unused Exports',
        description: `${this.stats.unusedExports.length} unused exports found`,
        action: 'Remove unused exports to improve tree shaking'
      })
    }
    
    // Optimization opportunities
    this.stats.optimizationOpportunities.forEach(opp => {
      recommendations.push({
        type: 'optimization',
        priority: opp.type === 'large-file' ? 'high' : 'medium',
        title: opp.suggestion,
        description: `${opp.file}: ${opp.suggestion}`,
        action: opp.suggestion
      })
    })
    
    return recommendations
  }

  /**
   * Generate summary
   */
  generateSummary() {
    return {
      totalFiles: this.stats.totalFiles,
      lazyLoadedFiles: this.stats.lazyLoadedFiles,
      lazyLoadingRatio: (this.stats.lazyLoadedFiles / this.stats.totalFiles * 100).toFixed(1),
      bundleSizeMB: (this.stats.bundleSize / 1024 / 1024).toFixed(2),
      unusedExports: this.stats.unusedExports.length,
      optimizationOpportunities: this.stats.optimizationOpportunities.length
    }
  }

  /**
   * Generate markdown report
   */
  generateMarkdownReport(report) {
    const { stats, recommendations, summary } = report
    
    let markdown = '# JavaScript Bundle Optimization Report\n\n'
    markdown += `Generated: ${new Date(report.timestamp).toLocaleString()}\n\n`
    
    markdown += '## Summary\n\n'
    markdown += `- **Total Files**: ${summary.totalFiles}\n`
    markdown += `- **Lazy Loaded Files**: ${summary.lazyLoadedFiles} (${summary.lazyLoadingRatio}%)\n`
    markdown += `- **Bundle Size**: ${summary.bundleSizeMB}MB\n`
    markdown += `- **Unused Exports**: ${summary.unusedExports}\n`
    markdown += `- **Optimization Opportunities**: ${summary.optimizationOpportunities}\n\n`
    
    if (recommendations.length > 0) {
      markdown += '## Recommendations\n\n'
      recommendations.forEach((rec, index) => {
        markdown += `### ${index + 1}. ${rec.title}\n\n`
        markdown += `**Priority**: ${rec.priority}\n\n`
        markdown += `**Type**: ${rec.type}\n\n`
        markdown += `**Description**: ${rec.description}\n\n`
        markdown += `**Action**: ${rec.action}\n\n`
      })
    }
    
    if (stats.fileSizes && stats.fileSizes.length > 0) {
      markdown += '## Largest Files\n\n'
      markdown += '| File | Size (KB) |\n'
      markdown += '|------|----------|\n'
      stats.fileSizes.slice(0, 10).forEach(file => {
        markdown += `| \`${file.file}\` | ${file.sizeKB} |\n`
      })
      markdown += '\n'
    }
    
    if (stats.unusedExports.length > 0) {
      markdown += '## Unused Exports\n\n'
      stats.unusedExports.slice(0, 20).forEach(exp => {
        markdown += `- \`${exp.file}\`: ${exp.export} (${exp.type})\n`
      })
      markdown += '\n'
    }
    
    return markdown
  }

  /**
   * Print optimization summary
   */
  printSummary() {
    const summary = this.generateSummary()
    
    console.log('\n📊 JavaScript Optimization Summary:')
    console.log(`   Total Files: ${summary.totalFiles}`)
    console.log(`   Lazy Loaded: ${summary.lazyLoadedFiles} (${summary.lazyLoadingRatio}%)`)
    console.log(`   Bundle Size: ${summary.bundleSizeMB}MB`)
    console.log(`   Unused Exports: ${summary.unusedExports}`)
    console.log(`   Optimization Opportunities: ${summary.optimizationOpportunities}`)
    
    console.log(`\n📋 Report saved to: reports/js-optimization.md`)
  }
}

// Run optimization if called directly
if (require.main === module) {
  const optimizer = new JSBundleOptimizer()
  optimizer.optimize().catch(console.error)
}

module.exports = JSBundleOptimizer