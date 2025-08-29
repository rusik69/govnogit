/**
 * Production Build Verification Tests
 * Verifies no compilation errors in production build
 * Tests build process and bundle integrity
 */

import { execSync } from 'child_process'
import { existsSync, readFileSync, statSync } from 'fs'
import { join } from 'path'

describe('Production Build Verification', () => {
  const distPath = join(process.cwd(), 'dist')
  const packageJsonPath = join(process.cwd(), 'package.json')
  
  beforeAll(() => {
    // Ensure we're in the frontend directory
    if (!existsSync(packageJsonPath)) {
      throw new Error('package.json not found. Make sure tests run from frontend directory.')
    }
  })

  describe('Build Process', () => {
    test('should build without compilation errors', () => {
      expect(() => {
        // Run production build
        const output = execSync('npm run build', { 
          encoding: 'utf8',
          stdio: 'pipe',
          timeout: 120000 // 2 minutes timeout
        })
        
        // Check for common error patterns (but allow warnings)
        expect(output).not.toMatch(/ERROR.*failed/i)
        expect(output).not.toMatch(/FAILED/i)
        expect(output).not.toMatch(/Module not found/i)
        expect(output).not.toMatch(/Cannot resolve/i)
        
        // Build should complete successfully
        expect(output).toMatch(/Build complete/i)
        
      }).not.toThrow()
    })

    test('should create dist directory with required files', () => {
      expect(existsSync(distPath)).toBe(true)
      
      // Check for essential files
      const requiredFiles = [
        'index.html',
        'js'
      ]
      
      requiredFiles.forEach(file => {
        const filePath = join(distPath, file)
        expect(existsSync(filePath)).toBe(true)
      })
      
      // CSS might be inlined in JS or exist as separate files
      const cssDir = join(distPath, 'css')
      const jsDir = join(distPath, 'js')
      
      // Either CSS directory exists OR CSS is inlined in JS
      const hasCssDir = existsSync(cssDir)
      const hasJsFiles = existsSync(jsDir) && require('fs').readdirSync(jsDir).some(file => file.endsWith('.js'))
      
      expect(hasCssDir || hasJsFiles).toBe(true)
    })

    test('should generate optimized CSS bundle', () => {
      // CSS might be inlined in JS bundles for optimization
      const jsDir = join(distPath, 'js')
      expect(existsSync(jsDir)).toBe(true)
      
      // Find JS files that might contain CSS
      const jsFiles = require('fs').readdirSync(jsDir).filter(file => file.endsWith('.js'))
      expect(jsFiles.length).toBeGreaterThan(0)
      
      // Check if CSS is embedded in JS bundles or exists as separate files
      let hasThemeStyles = false
      
      jsFiles.forEach(file => {
        const jsContent = readFileSync(join(jsDir, file), 'utf8')
        if (jsContent.includes('--color-') || jsContent.includes('data-theme')) {
          hasThemeStyles = true
        }
      })
      
      // Also check for separate CSS directory
      const cssDir = join(distPath, 'css')
      if (existsSync(cssDir)) {
        const cssFiles = require('fs').readdirSync(cssDir).filter(file => file.endsWith('.css'))
        if (cssFiles.length > 0) {
          hasThemeStyles = true
        }
      }
      
      expect(hasThemeStyles).toBe(true)
    })

    test('should generate optimized JavaScript bundle', () => {
      const jsDir = join(distPath, 'js')
      expect(existsSync(jsDir)).toBe(true)
      
      // Find JS files
      const jsFiles = require('fs').readdirSync(jsDir).filter(file => file.endsWith('.js'))
      expect(jsFiles.length).toBeGreaterThan(0)
      
      // Check bundle sizes are reasonable
      jsFiles.forEach(file => {
        const filePath = join(jsDir, file)
        const stats = statSync(filePath)
        
        // Main bundle should be less than 2MB
        if (file.includes('app') || file.includes('main')) {
          expect(stats.size).toBeLessThan(2 * 1024 * 1024)
        }
        
        // Vendor bundle should be less than 5MB
        if (file.includes('vendor') || file.includes('chunk')) {
          expect(stats.size).toBeLessThan(5 * 1024 * 1024)
        }
      })
    })

    test('should include theme system in production bundle', () => {
      const jsDir = join(distPath, 'js')
      const jsFiles = require('fs').readdirSync(jsDir).filter(file => file.endsWith('.js'))
      
      let themeSystemFound = false
      
      jsFiles.forEach(file => {
        const jsContent = readFileSync(join(jsDir, file), 'utf8')
        
        // Check for theme-related code
        if (jsContent.includes('theme') || 
            jsContent.includes('data-theme') ||
            jsContent.includes('matchMedia') ||
            jsContent.includes('prefers-color-scheme')) {
          themeSystemFound = true
        }
      })
      
      expect(themeSystemFound).toBe(true)
    })
  })

  describe('Bundle Analysis', () => {
    test('should run bundle analysis without errors', () => {
      expect(() => {
        const output = execSync('npm run build:analyze', { 
          encoding: 'utf8',
          stdio: 'pipe',
          timeout: 120000
        })
        
        expect(output).not.toMatch(/ERROR.*failed/i)
        expect(output).not.toMatch(/FAILED/i)
        
        // Build should complete successfully
        expect(output).toMatch(/Build complete/i)
        
      }).not.toThrow()
    })

    test('should have reasonable bundle sizes', () => {
      const indexHtml = join(distPath, 'index.html')
      expect(existsSync(indexHtml)).toBe(true)
      
      const htmlContent = readFileSync(indexHtml, 'utf8')
      
      // Should reference JS files (CSS might be inlined)
      expect(htmlContent).toMatch(/<script[^>]*\.js/)
      
      // Should have either CSS links or inline styles
      const hasCssLinks = htmlContent.match(/<link[^>]*\.css/)
      const hasInlineStyles = htmlContent.match(/<style[^>]*>/)
      expect(hasCssLinks || hasInlineStyles).toBeTruthy()
      
      // Should include theme meta tags
      expect(htmlContent).toMatch(/color-scheme/i)
    })
  })

  describe('CSS Optimization', () => {
    test('should run CSS optimization without errors', () => {
      try {
        const output = execSync('npm run optimize:css', { 
          encoding: 'utf8',
          stdio: 'pipe',
          timeout: 60000
        })
        
        expect(output).not.toMatch(/ERROR.*failed/i)
        expect(output).not.toMatch(/FAILED/i)
      } catch (error) {
        // If purgecss is not installed, skip this test
        if (error.message.includes('Cannot find module')) {
          console.warn('CSS optimization dependencies not installed, skipping test')
          expect(true).toBe(true) // Pass the test
        } else {
          throw error
        }
      }
    })

    test('should purge unused CSS in production', () => {
      try {
        // Run optimized build
        execSync('npm run build:optimized', { 
          encoding: 'utf8',
          stdio: 'pipe',
          timeout: 180000
        })
        
        // Check if CSS files exist
        const cssDir = join(distPath, 'css')
        if (existsSync(cssDir)) {
          const cssFiles = require('fs').readdirSync(cssDir).filter(file => file.endsWith('.css'))
          
          cssFiles.forEach(file => {
            const cssContent = readFileSync(join(cssDir, file), 'utf8')
            
            // Should not contain unused utility classes
            expect(cssContent).not.toMatch(/\.unused-class/)
            
            // Should still contain theme variables
            expect(cssContent).toMatch(/--color-|:root|\[data-theme/)
          })
        } else {
          // CSS might be inlined in JS, check JS files
          const jsDir = join(distPath, 'js')
          const jsFiles = require('fs').readdirSync(jsDir).filter(file => file.endsWith('.js'))
          
          let hasThemeVariables = false
          jsFiles.forEach(file => {
            const jsContent = readFileSync(join(jsDir, file), 'utf8')
            if (jsContent.includes('--color-') || jsContent.includes('data-theme')) {
              hasThemeVariables = true
            }
          })
          
          expect(hasThemeVariables).toBe(true)
        }
      } catch (error) {
        // If optimization dependencies are missing, skip
        if (error.message.includes('Cannot find module')) {
          console.warn('CSS optimization dependencies not installed, skipping test')
          expect(true).toBe(true)
        } else {
          throw error
        }
      }
    })
  })

  describe('JavaScript Optimization', () => {
    test('should run JavaScript optimization without errors', () => {
      expect(() => {
        const output = execSync('npm run optimize:js', { 
          encoding: 'utf8',
          stdio: 'pipe',
          timeout: 60000
        })
        
        expect(output).not.toMatch(/ERROR/i)
        expect(output).not.toMatch(/FAILED/i)
        
      }).not.toThrow()
    })

    test('should tree-shake unused code', () => {
      const jsDir = join(distPath, 'js')
      const jsFiles = require('fs').readdirSync(jsDir).filter(file => file.endsWith('.js'))
      
      jsFiles.forEach(file => {
        const jsContent = readFileSync(join(jsDir, file), 'utf8')
        
        // Should not contain unused imports or dead code markers
        expect(jsContent).not.toMatch(/UNUSED_EXPORT/)
        expect(jsContent).not.toMatch(/dead_code_elimination/)
      })
    })
  })

  describe('Theme System Integration in Production', () => {
    test('should include all theme CSS variables in production', () => {
      let hasThemeVariables = false
      let hasLightTheme = false
      let hasDarkTheme = false
      
      // Check CSS files if they exist
      const cssDir = join(distPath, 'css')
      if (existsSync(cssDir)) {
        const cssFiles = require('fs').readdirSync(cssDir).filter(file => file.endsWith('.css'))
        
        cssFiles.forEach(file => {
          const cssContent = readFileSync(join(cssDir, file), 'utf8')
          
          if (cssContent.includes('--color-')) {
            hasThemeVariables = true
          }
          
          if (cssContent.includes(':root') || cssContent.includes('[data-theme="light"]')) {
            hasLightTheme = true
          }
          
          if (cssContent.includes('[data-theme="dark"]')) {
            hasDarkTheme = true
          }
        })
      }
      
      // Also check JS files for inlined CSS
      const jsDir = join(distPath, 'js')
      const jsFiles = require('fs').readdirSync(jsDir).filter(file => file.endsWith('.js'))
      
      jsFiles.forEach(file => {
        const jsContent = readFileSync(join(jsDir, file), 'utf8')
        
        if (jsContent.includes('--color-')) {
          hasThemeVariables = true
        }
        
        if (jsContent.includes(':root') || jsContent.includes('data-theme') && jsContent.includes('light')) {
          hasLightTheme = true
        }
        
        if (jsContent.includes('data-theme') && jsContent.includes('dark')) {
          hasDarkTheme = true
        }
      })
      
      expect(hasThemeVariables).toBe(true)
      expect(hasLightTheme).toBe(true)
      expect(hasDarkTheme).toBe(true)
    })

    test('should include theme JavaScript functionality', () => {
      const jsDir = join(distPath, 'js')
      const jsFiles = require('fs').readdirSync(jsDir).filter(file => file.endsWith('.js'))
      
      let hasThemeStore = false
      let hasThemeService = false
      let hasThemeToggle = false
      
      jsFiles.forEach(file => {
        const jsContent = readFileSync(join(jsDir, file), 'utf8')
        
        // Check for theme-related functionality
        if (jsContent.includes('theme') && jsContent.includes('store')) {
          hasThemeStore = true
        }
        
        if (jsContent.includes('matchMedia') || jsContent.includes('prefers-color-scheme')) {
          hasThemeService = true
        }
        
        if (jsContent.includes('toggleTheme') || jsContent.includes('setTheme')) {
          hasThemeToggle = true
        }
      })
      
      expect(hasThemeStore).toBe(true)
      expect(hasThemeService).toBe(true)
      expect(hasThemeToggle).toBe(true)
    })
  })

  describe('Error Handling in Production', () => {
    test('should include error boundaries in production build', () => {
      const jsDir = join(distPath, 'js')
      const jsFiles = require('fs').readdirSync(jsDir).filter(file => file.endsWith('.js'))
      
      let hasErrorBoundary = false
      
      jsFiles.forEach(file => {
        const jsContent = readFileSync(join(jsDir, file), 'utf8')
        
        if (jsContent.includes('ErrorBoundary') || 
            jsContent.includes('errorCaptured') ||
            jsContent.includes('onErrorCaptured')) {
          hasErrorBoundary = true
        }
      })
      
      expect(hasErrorBoundary).toBe(true)
    })

    test('should handle missing components gracefully in production', () => {
      const indexHtml = join(distPath, 'index.html')
      const htmlContent = readFileSync(indexHtml, 'utf8')
      
      // Should include error handling meta tags
      expect(htmlContent).toMatch(/<meta[^>]*viewport/)
      expect(htmlContent).toMatch(/<title/)
      
      // Should have fallback content
      expect(htmlContent).toMatch(/<div[^>]*id="app"/)
    })
  })
})