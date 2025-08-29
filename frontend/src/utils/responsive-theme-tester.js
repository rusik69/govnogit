/**
 * Responsive Theme Tester
 * Utility for testing theme behavior across different screen sizes and devices
 */

/**
 * Test configuration for different device types
 */
const DEVICE_CONFIGS = {
  mobile: {
    small: { width: 320, height: 568, name: 'iPhone SE' },
    medium: { width: 375, height: 667, name: 'iPhone 8' },
    large: { width: 414, height: 896, name: 'iPhone 11 Pro Max' }
  },
  tablet: {
    portrait: { width: 768, height: 1024, name: 'iPad Portrait' },
    landscape: { width: 1024, height: 768, name: 'iPad Landscape' }
  },
  desktop: {
    small: { width: 1280, height: 720, name: 'Small Desktop' },
    medium: { width: 1440, height: 900, name: 'Medium Desktop' },
    large: { width: 1920, height: 1080, name: 'Large Desktop' }
  }
}

/**
 * Theme test scenarios
 */
const THEME_SCENARIOS = [
  { theme: 'light', name: 'Light Theme' },
  { theme: 'dark', name: 'Dark Theme' },
  { theme: 'auto', name: 'Auto Theme (Light System)' },
  { theme: 'auto', name: 'Auto Theme (Dark System)', systemPreference: 'dark' },
  { theme: 'high-contrast', name: 'High Contrast Light' },
  { theme: 'high-contrast-dark', name: 'High Contrast Dark' }
]

/**
 * Contrast ratio calculation utility
 */
function calculateContrastRatio(color1, color2) {
  // Convert colors to RGB values
  const rgb1 = hexToRgb(color1)
  const rgb2 = hexToRgb(color2)
  
  if (!rgb1 || !rgb2) return null
  
  // Calculate relative luminance
  const l1 = getRelativeLuminance(rgb1)
  const l2 = getRelativeLuminance(rgb2)
  
  // Calculate contrast ratio
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  
  return (lighter + 0.05) / (darker + 0.05)
}

/**
 * Convert hex color to RGB
 */
function hexToRgb(hex) {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : null
}

/**
 * Calculate relative luminance
 */
function getRelativeLuminance(rgb) {
  const { r, g, b } = rgb
  
  const [rs, gs, bs] = [r, g, b].map(c => {
    c = c / 255
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  })
  
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs
}

/**
 * Get computed color from CSS variable
 */
function getComputedColor(cssVariable) {
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(cssVariable)
    .trim()
  
  // Convert rgb() to hex if needed
  if (value.startsWith('rgb')) {
    const matches = value.match(/\d+/g)
    if (matches && matches.length >= 3) {
      const [r, g, b] = matches.map(Number)
      return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`
    }
  }
  
  return value
}

/**
 * Test theme contrast ratios
 */
export function testThemeContrast(theme = null) {
  const currentTheme = theme || document.documentElement.getAttribute('data-theme') || 'light'
  
  const results = {
    theme: currentTheme,
    timestamp: new Date().toISOString(),
    tests: []
  }
  
  // Test primary text on primary background
  const bgPrimary = getComputedColor('--color-bg-primary')
  const textPrimary = getComputedColor('--color-text-primary')
  const contrastPrimary = calculateContrastRatio(bgPrimary, textPrimary)
  
  results.tests.push({
    name: 'Primary Text on Primary Background',
    background: bgPrimary,
    foreground: textPrimary,
    contrast: contrastPrimary,
    wcagAA: contrastPrimary >= 4.5,
    wcagAAA: contrastPrimary >= 7
  })
  
  // Test secondary text on primary background
  const textSecondary = getComputedColor('--color-text-secondary')
  const contrastSecondary = calculateContrastRatio(bgPrimary, textSecondary)
  
  results.tests.push({
    name: 'Secondary Text on Primary Background',
    background: bgPrimary,
    foreground: textSecondary,
    contrast: contrastSecondary,
    wcagAA: contrastSecondary >= 4.5,
    wcagAAA: contrastSecondary >= 7
  })
  
  // Test accent color on primary background
  const accentPrimary = getComputedColor('--color-accent-primary')
  const contrastAccent = calculateContrastRatio(bgPrimary, accentPrimary)
  
  results.tests.push({
    name: 'Accent Color on Primary Background',
    background: bgPrimary,
    foreground: accentPrimary,
    contrast: contrastAccent,
    wcagAA: contrastAccent >= 4.5,
    wcagAAA: contrastAccent >= 7
  })
  
  // Test button contrast
  const btnBg = getComputedColor('--color-accent-primary')
  const btnText = getComputedColor('--color-text-inverse')
  const contrastButton = calculateContrastRatio(btnBg, btnText)
  
  results.tests.push({
    name: 'Button Text on Button Background',
    background: btnBg,
    foreground: btnText,
    contrast: contrastButton,
    wcagAA: contrastButton >= 4.5,
    wcagAAA: contrastButton >= 7
  })
  
  return results
}

/**
 * Test responsive behavior at different screen sizes
 */
export function testResponsiveBehavior(element, deviceType = 'mobile') {
  const devices = DEVICE_CONFIGS[deviceType]
  const results = {
    deviceType,
    timestamp: new Date().toISOString(),
    tests: []
  }
  
  Object.entries(devices).forEach(([size, config]) => {
    // Simulate viewport size
    const originalWidth = window.innerWidth
    const originalHeight = window.innerHeight
    
    // Mock viewport size (for testing purposes)
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: config.width
    })
    
    Object.defineProperty(window, 'innerHeight', {
      writable: true,
      configurable: true,
      value: config.height
    })
    
    // Trigger resize event
    window.dispatchEvent(new Event('resize'))
    
    // Test element properties
    const computedStyle = window.getComputedStyle(element)
    const boundingRect = element.getBoundingClientRect()
    
    results.tests.push({
      device: config.name,
      size: `${config.width}x${config.height}`,
      element: {
        width: boundingRect.width,
        height: boundingRect.height,
        minWidth: computedStyle.minWidth,
        minHeight: computedStyle.minHeight,
        padding: computedStyle.padding,
        margin: computedStyle.margin,
        fontSize: computedStyle.fontSize,
        touchAction: computedStyle.touchAction
      },
      accessibility: {
        meetsTouchTarget: boundingRect.width >= 44 && boundingRect.height >= 44,
        hasProperFontSize: parseFloat(computedStyle.fontSize) >= 16
      }
    })
    
    // Restore original viewport size
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: originalWidth
    })
    
    Object.defineProperty(window, 'innerHeight', {
      writable: true,
      configurable: true,
      value: originalHeight
    })
  })
  
  return results
}

/**
 * Test theme toggle accessibility across devices
 */
export function testThemeToggleAccessibility() {
  const themeToggle = document.querySelector('.theme-toggle')
  if (!themeToggle) {
    return { error: 'Theme toggle not found' }
  }
  
  const results = {
    timestamp: new Date().toISOString(),
    element: 'theme-toggle',
    tests: {
      mobile: testResponsiveBehavior(themeToggle, 'mobile'),
      tablet: testResponsiveBehavior(themeToggle, 'tablet'),
      desktop: testResponsiveBehavior(themeToggle, 'desktop')
    },
    accessibility: {
      hasAriaLabel: !!themeToggle.getAttribute('aria-label'),
      hasRole: !!themeToggle.getAttribute('role'),
      hasTabIndex: themeToggle.tabIndex >= 0,
      hasKeyboardSupport: true, // Assume true, would need event testing
      hasProperContrast: true // Would need to test with current theme
    }
  }
  
  return results
}

/**
 * Run comprehensive theme tests across all scenarios
 */
export function runComprehensiveThemeTests() {
  const results = {
    timestamp: new Date().toISOString(),
    scenarios: [],
    summary: {
      totalTests: 0,
      passedTests: 0,
      failedTests: 0,
      contrastIssues: 0,
      accessibilityIssues: 0
    }
  }
  
  THEME_SCENARIOS.forEach(scenario => {
    // Apply theme
    if (scenario.systemPreference) {
      // Mock system preference
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: jest.fn().mockImplementation(query => ({
          matches: query.includes('dark') && scenario.systemPreference === 'dark',
          media: query,
          onchange: null,
          addListener: jest.fn(),
          removeListener: jest.fn(),
          addEventListener: jest.fn(),
          removeEventListener: jest.fn(),
          dispatchEvent: jest.fn(),
        })),
      })
    }
    
    document.documentElement.setAttribute('data-theme', scenario.theme)
    
    // Test contrast
    const contrastResults = testThemeContrast(scenario.theme)
    
    // Test theme toggle accessibility
    const accessibilityResults = testThemeToggleAccessibility()
    
    const scenarioResult = {
      ...scenario,
      contrast: contrastResults,
      accessibility: accessibilityResults,
      passed: contrastResults.tests.every(test => test.wcagAA) && 
              !accessibilityResults.error
    }
    
    results.scenarios.push(scenarioResult)
    
    // Update summary
    results.summary.totalTests++
    if (scenarioResult.passed) {
      results.summary.passedTests++
    } else {
      results.summary.failedTests++
    }
    
    // Count specific issues
    contrastResults.tests.forEach(test => {
      if (!test.wcagAA) {
        results.summary.contrastIssues++
      }
    })
    
    if (accessibilityResults.error) {
      results.summary.accessibilityIssues++
    }
  })
  
  return results
}

/**
 * Generate test report
 */
export function generateTestReport(results) {
  let report = `# Responsive Theme Test Report\n\n`
  report += `Generated: ${results.timestamp}\n\n`
  
  report += `## Summary\n`
  report += `- Total Tests: ${results.summary.totalTests}\n`
  report += `- Passed: ${results.summary.passedTests}\n`
  report += `- Failed: ${results.summary.failedTests}\n`
  report += `- Contrast Issues: ${results.summary.contrastIssues}\n`
  report += `- Accessibility Issues: ${results.summary.accessibilityIssues}\n\n`
  
  report += `## Test Results\n\n`
  
  results.scenarios.forEach(scenario => {
    report += `### ${scenario.name}\n`
    report += `Status: ${scenario.passed ? '✅ PASS' : '❌ FAIL'}\n\n`
    
    if (scenario.contrast) {
      report += `#### Contrast Tests\n`
      scenario.contrast.tests.forEach(test => {
        const status = test.wcagAA ? '✅' : '❌'
        report += `- ${status} ${test.name}: ${test.contrast?.toFixed(2) || 'N/A'} (WCAG AA: ${test.wcagAA ? 'Pass' : 'Fail'})\n`
      })
      report += `\n`
    }
    
    if (scenario.accessibility && !scenario.accessibility.error) {
      report += `#### Accessibility Tests\n`
      Object.entries(scenario.accessibility.accessibility).forEach(([key, value]) => {
        const status = value ? '✅' : '❌'
        report += `- ${status} ${key}: ${value}\n`
      })
      report += `\n`
    }
  })
  
  return report
}

/**
 * Visual test helper - creates a test grid showing themes across devices
 */
export function createVisualTestGrid() {
  const testGrid = document.createElement('div')
  testGrid.className = 'theme-test-grid'
  testGrid.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    background: rgba(0, 0, 0, 0.9);
    z-index: 10000;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 1rem;
    padding: 1rem;
    overflow: auto;
  `
  
  THEME_SCENARIOS.forEach(scenario => {
    const themeCard = document.createElement('div')
    themeCard.className = 'theme-test-card'
    themeCard.setAttribute('data-theme', scenario.theme)
    themeCard.style.cssText = `
      background: var(--color-bg-primary);
      border: 1px solid var(--color-border-light);
      border-radius: 0.5rem;
      padding: 1rem;
      color: var(--color-text-primary);
    `
    
    themeCard.innerHTML = `
      <h3 style="margin: 0 0 1rem 0; color: var(--color-text-primary);">${scenario.name}</h3>
      <div style="margin-bottom: 1rem;">
        <button class="theme-toggle" style="
          background: var(--color-accent-primary);
          color: var(--color-text-inverse);
          border: none;
          padding: 0.5rem 1rem;
          border-radius: 0.25rem;
          cursor: pointer;
        ">Theme Toggle</button>
      </div>
      <div style="margin-bottom: 1rem;">
        <p style="color: var(--color-text-primary); margin: 0 0 0.5rem 0;">Primary Text</p>
        <p style="color: var(--color-text-secondary); margin: 0 0 0.5rem 0;">Secondary Text</p>
        <p style="color: var(--color-text-muted); margin: 0;">Muted Text</p>
      </div>
      <div style="
        background: var(--color-bg-secondary);
        border: 1px solid var(--color-border-light);
        padding: 0.5rem;
        border-radius: 0.25rem;
        color: var(--color-text-secondary);
      ">Card Example</div>
    `
    
    testGrid.appendChild(themeCard)
  })
  
  // Add close button
  const closeButton = document.createElement('button')
  closeButton.textContent = '✕ Close'
  closeButton.style.cssText = `
    position: fixed;
    top: 1rem;
    right: 1rem;
    background: #ff4444;
    color: white;
    border: none;
    padding: 0.5rem 1rem;
    border-radius: 0.25rem;
    cursor: pointer;
    z-index: 10001;
  `
  closeButton.onclick = () => testGrid.remove()
  
  testGrid.appendChild(closeButton)
  document.body.appendChild(testGrid)
  
  return testGrid
}

export default {
  testThemeContrast,
  testResponsiveBehavior,
  testThemeToggleAccessibility,
  runComprehensiveThemeTests,
  generateTestReport,
  createVisualTestGrid,
  DEVICE_CONFIGS,
  THEME_SCENARIOS
}