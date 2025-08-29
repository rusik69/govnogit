/**
 * Contrast Ratio Validation Utility
 * 
 * This utility provides functions to validate color contrast ratios
 * according to WCAG AA and AAA standards.
 */

/**
 * Convert hex color to RGB values
 * @param {string} hex - Hex color string (e.g., '#ffffff' or 'ffffff')
 * @returns {Object} RGB values {r, g, b}
 */
function hexToRgb(hex) {
  // Remove # if present
  hex = hex.replace('#', '');
  
  // Handle 3-digit hex
  if (hex.length === 3) {
    hex = hex.split('').map(char => char + char).join('');
  }
  
  const r = parseInt(hex.substr(0, 2), 16);
  const g = parseInt(hex.substr(2, 2), 16);
  const b = parseInt(hex.substr(4, 2), 16);
  
  return { r, g, b };
}

/**
 * Convert RGB to relative luminance
 * @param {Object} rgb - RGB values {r, g, b}
 * @returns {number} Relative luminance value
 */
function getLuminance(rgb) {
  const { r, g, b } = rgb;
  
  // Convert to sRGB
  const rsRGB = r / 255;
  const gsRGB = g / 255;
  const bsRGB = b / 255;
  
  // Apply gamma correction
  const rLinear = rsRGB <= 0.03928 ? rsRGB / 12.92 : Math.pow((rsRGB + 0.055) / 1.055, 2.4);
  const gLinear = gsRGB <= 0.03928 ? gsRGB / 12.92 : Math.pow((gsRGB + 0.055) / 1.055, 2.4);
  const bLinear = bsRGB <= 0.03928 ? bsRGB / 12.92 : Math.pow((bsRGB + 0.055) / 1.055, 2.4);
  
  // Calculate relative luminance
  return 0.2126 * rLinear + 0.7152 * gLinear + 0.0722 * bLinear;
}

/**
 * Calculate contrast ratio between two colors
 * @param {string} color1 - First color (hex)
 * @param {string} color2 - Second color (hex)
 * @returns {number} Contrast ratio
 */
function getContrastRatio(color1, color2) {
  const rgb1 = hexToRgb(color1);
  const rgb2 = hexToRgb(color2);
  
  const luminance1 = getLuminance(rgb1);
  const luminance2 = getLuminance(rgb2);
  
  // Ensure lighter color is in numerator
  const lighter = Math.max(luminance1, luminance2);
  const darker = Math.min(luminance1, luminance2);
  
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Check if contrast ratio meets WCAG standards
 * @param {number} ratio - Contrast ratio
 * @param {string} level - WCAG level ('AA' or 'AAA')
 * @param {string} size - Text size ('normal' or 'large')
 * @returns {boolean} Whether the ratio meets the standard
 */
function meetsWCAGStandard(ratio, level = 'AA', size = 'normal') {
  const standards = {
    AA: {
      normal: 4.5,
      large: 3.0
    },
    AAA: {
      normal: 7.0,
      large: 4.5
    }
  };
  
  return ratio >= standards[level][size];
}

/**
 * Get CSS custom property value from computed styles
 * @param {string} property - CSS custom property name (e.g., '--color-text-primary')
 * @param {Element} element - Element to get computed style from (defaults to document.documentElement)
 * @returns {string} CSS property value
 */
function getCSSCustomProperty(property, element = document.documentElement) {
  return getComputedStyle(element).getPropertyValue(property).trim();
}

/**
 * Convert CSS color value to hex
 * @param {string} cssColor - CSS color value (rgb, rgba, hex, named color)
 * @returns {string} Hex color value
 */
function cssColorToHex(cssColor) {
  // If already hex, return as is
  if (cssColor && cssColor.startsWith('#')) {
    return cssColor;
  }
  
  // Fallback for named colors
  const namedColors = {
    'white': '#ffffff',
    'black': '#000000',
    'red': '#ff0000',
    'green': '#008000',
    'blue': '#0000ff',
    'yellow': '#ffff00',
    'cyan': '#00ffff',
    'magenta': '#ff00ff',
    'silver': '#c0c0c0',
    'gray': '#808080',
    'maroon': '#800000',
    'olive': '#808000',
    'lime': '#00ff00',
    'aqua': '#00ffff',
    'teal': '#008080',
    'navy': '#000080',
    'fuchsia': '#ff00ff',
    'purple': '#800080'
  };
  
  // Check named colors first
  if (cssColor && namedColors[cssColor.toLowerCase()]) {
    return namedColors[cssColor.toLowerCase()];
  }
  
  // Handle RGB/RGBA values
  if (cssColor && cssColor.includes('rgb')) {
    const rgbMatch = cssColor.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
    if (rgbMatch) {
      const r = parseInt(rgbMatch[1]).toString(16).padStart(2, '0');
      const g = parseInt(rgbMatch[2]).toString(16).padStart(2, '0');
      const b = parseInt(rgbMatch[3]).toString(16).padStart(2, '0');
      return `#${r}${g}${b}`;
    }
  }
  
  // Try to use DOM if available (not in test environment)
  if (typeof document !== 'undefined' && document.createElement && cssColor) {
    try {
      const tempElement = document.createElement('div');
      tempElement.style.color = cssColor;
      document.body.appendChild(tempElement);
      
      const computedColor = getComputedStyle(tempElement).color;
      document.body.removeChild(tempElement);
      
      // Parse RGB values from computed color
      if (computedColor) {
        const rgbMatch = computedColor.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
        if (rgbMatch) {
          const r = parseInt(rgbMatch[1]).toString(16).padStart(2, '0');
          const g = parseInt(rgbMatch[2]).toString(16).padStart(2, '0');
          const b = parseInt(rgbMatch[3]).toString(16).padStart(2, '0');
          return `#${r}${g}${b}`;
        }
      }
    } catch (error) {
      // Fallback if DOM manipulation fails
      console.warn('Failed to convert CSS color using DOM:', error);
    }
  }
  
  // Final fallback
  return '#000000';
}

/**
 * Validate contrast ratio for theme colors
 * @param {string} theme - Theme name ('light' or 'dark')
 * @returns {Object} Validation results
 */
function validateThemeContrast(theme = 'light') {
  // Set theme attribute for testing
  const originalTheme = document.documentElement.getAttribute('data-theme');
  document.documentElement.setAttribute('data-theme', theme);
  
  const results = {
    theme,
    passed: 0,
    failed: 0,
    tests: []
  };
  
  // Define color combinations to test
  const colorTests = [
    {
      name: 'Primary text on primary background',
      foreground: '--color-text-primary',
      background: '--color-bg-primary',
      size: 'normal',
      level: 'AA'
    },
    {
      name: 'Secondary text on primary background',
      foreground: '--color-text-secondary',
      background: '--color-bg-primary',
      size: 'normal',
      level: 'AA'
    },
    {
      name: 'Muted text on primary background',
      foreground: '--color-text-muted',
      background: '--color-bg-primary',
      size: 'normal',
      level: 'AA'
    },
    {
      name: 'Primary text on secondary background',
      foreground: '--color-text-primary',
      background: '--color-bg-secondary',
      size: 'normal',
      level: 'AA'
    },
    {
      name: 'Primary text on tertiary background',
      foreground: '--color-text-primary',
      background: '--color-bg-tertiary',
      size: 'normal',
      level: 'AA'
    },
    {
      name: 'Primary button text on primary button background',
      foreground: '--btn-primary-text',
      background: '--btn-primary-bg',
      size: 'normal',
      level: 'AA'
    },
    {
      name: 'Secondary button text on secondary button background',
      foreground: '--btn-secondary-text',
      background: '--btn-secondary-bg',
      size: 'normal',
      level: 'AA'
    },
    {
      name: 'Danger button text on danger button background',
      foreground: '--btn-danger-text',
      background: '--btn-danger-bg',
      size: 'normal',
      level: 'AA'
    },
    {
      name: 'Input text on input background',
      foreground: '--input-text',
      background: '--input-bg',
      size: 'normal',
      level: 'AA'
    },
    {
      name: 'Navigation text on navigation background',
      foreground: '--nav-text',
      background: '--nav-bg',
      size: 'normal',
      level: 'AA'
    },
    {
      name: 'Card text on card background',
      foreground: '--color-text-primary',
      background: '--card-bg',
      size: 'normal',
      level: 'AA'
    },
    {
      name: 'Table header text on table header background',
      foreground: '--table-header-text',
      background: '--table-header-bg',
      size: 'normal',
      level: 'AA'
    },
    {
      name: 'Code text on code background',
      foreground: '--code-text',
      background: '--code-bg',
      size: 'normal',
      level: 'AA'
    },
    {
      name: 'Success text on success background',
      foreground: '--badge-success-text',
      background: '--badge-success-bg',
      size: 'normal',
      level: 'AA'
    },
    {
      name: 'Warning text on warning background',
      foreground: '--badge-warning-text',
      background: '--badge-warning-bg',
      size: 'normal',
      level: 'AA'
    },
    {
      name: 'Error text on error background',
      foreground: '--badge-error-text',
      background: '--badge-error-bg',
      size: 'normal',
      level: 'AA'
    }
  ];
  
  // Test each color combination
  colorTests.forEach(test => {
    try {
      const foregroundColor = getCSSCustomProperty(test.foreground);
      const backgroundColor = getCSSCustomProperty(test.background);
      
      if (!foregroundColor || !backgroundColor) {
        results.tests.push({
          ...test,
          status: 'error',
          message: 'Could not retrieve CSS custom property values',
          ratio: null
        });
        results.failed++;
        return;
      }
      
      const foregroundHex = cssColorToHex(foregroundColor);
      const backgroundHex = cssColorToHex(backgroundColor);
      
      const ratio = getContrastRatio(foregroundHex, backgroundHex);
      const passes = meetsWCAGStandard(ratio, test.level, test.size);
      
      results.tests.push({
        ...test,
        foregroundColor: foregroundHex,
        backgroundColor: backgroundHex,
        ratio: Math.round(ratio * 100) / 100,
        status: passes ? 'pass' : 'fail',
        message: passes 
          ? `Passes ${test.level} standard (${ratio.toFixed(2)}:1)`
          : `Fails ${test.level} standard (${ratio.toFixed(2)}:1, needs ${test.level === 'AA' ? (test.size === 'large' ? '3.0' : '4.5') : (test.size === 'large' ? '4.5' : '7.0')}:1)`
      });
      
      if (passes) {
        results.passed++;
      } else {
        results.failed++;
      }
    } catch (error) {
      results.tests.push({
        ...test,
        status: 'error',
        message: `Error testing contrast: ${error.message}`,
        ratio: null
      });
      results.failed++;
    }
  });
  
  // Restore original theme
  if (originalTheme) {
    document.documentElement.setAttribute('data-theme', originalTheme);
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
  
  return results;
}

/**
 * Generate contrast validation report
 * @returns {Object} Complete validation report for all themes
 */
function generateContrastReport() {
  const report = {
    timestamp: new Date().toISOString(),
    themes: {},
    summary: {
      totalTests: 0,
      totalPassed: 0,
      totalFailed: 0,
      overallStatus: 'unknown'
    }
  };
  
  // Test both light and dark themes
  const themes = ['light', 'dark'];
  
  themes.forEach(theme => {
    const themeResults = validateThemeContrast(theme);
    report.themes[theme] = themeResults;
    
    report.summary.totalTests += themeResults.tests.length;
    report.summary.totalPassed += themeResults.passed;
    report.summary.totalFailed += themeResults.failed;
  });
  
  // Determine overall status
  if (report.summary.totalFailed === 0) {
    report.summary.overallStatus = 'pass';
  } else if (report.summary.totalPassed > 0) {
    report.summary.overallStatus = 'partial';
  } else {
    report.summary.overallStatus = 'fail';
  }
  
  return report;
}

/**
 * Log contrast validation results to console
 * @param {Object} report - Validation report from generateContrastReport()
 */
function logContrastReport(report) {
  console.group('🎨 WCAG Contrast Validation Report');
  console.log(`Generated: ${report.timestamp}`);
  console.log(`Overall Status: ${report.summary.overallStatus.toUpperCase()}`);
  console.log(`Total Tests: ${report.summary.totalTests}`);
  console.log(`Passed: ${report.summary.totalPassed}`);
  console.log(`Failed: ${report.summary.totalFailed}`);
  
  Object.entries(report.themes).forEach(([themeName, themeResults]) => {
    console.group(`${themeName.charAt(0).toUpperCase() + themeName.slice(1)} Theme`);
    console.log(`Status: ${themeResults.failed === 0 ? 'PASS' : 'FAIL'}`);
    console.log(`Passed: ${themeResults.passed}/${themeResults.tests.length}`);
    
    // Log failed tests
    const failedTests = themeResults.tests.filter(test => test.status === 'fail');
    if (failedTests.length > 0) {
      console.group('❌ Failed Tests');
      failedTests.forEach(test => {
        console.log(`${test.name}: ${test.message}`);
        console.log(`  Foreground: ${test.foregroundColor}`);
        console.log(`  Background: ${test.backgroundColor}`);
      });
      console.groupEnd();
    }
    
    // Log error tests
    const errorTests = themeResults.tests.filter(test => test.status === 'error');
    if (errorTests.length > 0) {
      console.group('⚠️ Error Tests');
      errorTests.forEach(test => {
        console.log(`${test.name}: ${test.message}`);
      });
      console.groupEnd();
    }
    
    console.groupEnd();
  });
  
  console.groupEnd();
}

/**
 * Create high contrast mode CSS
 * @returns {string} CSS for high contrast mode
 */
function generateHighContrastCSS() {
  return `
/* High Contrast Mode */
@media (prefers-contrast: high), [data-theme="high-contrast"] {
  :root {
    /* High contrast color overrides */
    --color-bg-primary: #ffffff;
    --color-bg-secondary: #ffffff;
    --color-bg-tertiary: #f0f0f0;
    --color-text-primary: #000000;
    --color-text-secondary: #000000;
    --color-text-muted: #333333;
    --color-border-light: #000000;
    --color-border-medium: #000000;
    --color-border-strong: #000000;
    
    /* High contrast button colors */
    --btn-primary-bg: #0000ff;
    --btn-primary-text: #ffffff;
    --btn-secondary-bg: #ffffff;
    --btn-secondary-text: #000000;
    --btn-secondary-border: #000000;
    --btn-danger-bg: #ff0000;
    --btn-danger-text: #ffffff;
    
    /* High contrast form colors */
    --input-bg: #ffffff;
    --input-text: #000000;
    --input-border: #000000;
    --input-border-focus: #0000ff;
    
    /* Enhanced focus indicators */
    --focus-ring-width: 3px;
    --focus-ring-offset: 2px;
    --focus-ring-color: #0000ff;
    
    /* High contrast semantic colors */
    --color-success: #008000;
    --color-warning: #ff8c00;
    --color-error: #ff0000;
    --color-info: #0000ff;
  }
  
  /* Force borders on all interactive elements */
  button, .btn, input, textarea, select {
    border: 2px solid #000000 !important;
  }
  
  /* Enhanced focus indicators */
  *:focus {
    outline: 3px solid #0000ff !important;
    outline-offset: 2px !important;
  }
  
  /* Remove subtle styling */
  .card, .modal, .dropdown {
    border: 2px solid #000000 !important;
    box-shadow: none !important;
  }
  
  /* High contrast links */
  a {
    color: #0000ff !important;
    text-decoration: underline !important;
  }
  
  a:visited {
    color: #800080 !important;
  }
  
  a:hover, a:focus {
    background-color: #ffff00 !important;
    color: #000000 !important;
  }
}

[data-theme="high-contrast-dark"] {
  :root {
    /* High contrast dark mode */
    --color-bg-primary: #000000;
    --color-bg-secondary: #000000;
    --color-bg-tertiary: #1a1a1a;
    --color-text-primary: #ffffff;
    --color-text-secondary: #ffffff;
    --color-text-muted: #cccccc;
    --color-border-light: #ffffff;
    --color-border-medium: #ffffff;
    --color-border-strong: #ffffff;
    
    /* High contrast dark button colors */
    --btn-primary-bg: #00ffff;
    --btn-primary-text: #000000;
    --btn-secondary-bg: #000000;
    --btn-secondary-text: #ffffff;
    --btn-secondary-border: #ffffff;
    --btn-danger-bg: #ff0000;
    --btn-danger-text: #ffffff;
    
    /* High contrast dark form colors */
    --input-bg: #000000;
    --input-text: #ffffff;
    --input-border: #ffffff;
    --input-border-focus: #00ffff;
    
    /* Enhanced focus indicators */
    --focus-ring-color: #00ffff;
    
    /* High contrast dark semantic colors */
    --color-success: #00ff00;
    --color-warning: #ffff00;
    --color-error: #ff0000;
    --color-info: #00ffff;
  }
  
  /* Force borders on all interactive elements */
  button, .btn, input, textarea, select {
    border: 2px solid #ffffff !important;
  }
  
  /* Enhanced focus indicators */
  *:focus {
    outline: 3px solid #00ffff !important;
    outline-offset: 2px !important;
  }
  
  /* Remove subtle styling */
  .card, .modal, .dropdown {
    border: 2px solid #ffffff !important;
    box-shadow: none !important;
  }
  
  /* High contrast dark links */
  a {
    color: #00ffff !important;
    text-decoration: underline !important;
  }
  
  a:visited {
    color: #ff00ff !important;
  }
  
  a:hover, a:focus {
    background-color: #ffff00 !important;
    color: #000000 !important;
  }
}
`;
}

// Export functions
export {
  hexToRgb,
  getLuminance,
  getContrastRatio,
  meetsWCAGStandard,
  getCSSCustomProperty,
  cssColorToHex,
  validateThemeContrast,
  generateContrastReport,
  logContrastReport,
  generateHighContrastCSS
};

// Auto-run validation in development mode
if (process.env.NODE_ENV === 'development') {
  // Wait for DOM to be ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      setTimeout(() => {
        const report = generateContrastReport();
        logContrastReport(report);
      }, 1000);
    });
  } else {
    setTimeout(() => {
      const report = generateContrastReport();
      logContrastReport(report);
    }, 1000);
  }
}