/**
 * @jest-environment jsdom
 */

import {
  hexToRgb,
  getLuminance,
  getContrastRatio,
  meetsWCAGStandard,
  getCSSCustomProperty,
  cssColorToHex,
  validateThemeContrast,
  generateContrastReport
} from '@/utils/contrast-validator';

describe('Contrast Validator', () => {
  beforeEach(() => {
    // Reset DOM
    document.documentElement.removeAttribute('data-theme');
    
    // Mock CSS custom properties
    const mockGetComputedStyle = jest.fn(() => ({
      getPropertyValue: jest.fn((prop) => {
        const mockValues = {
          '--color-text-primary': '#1e293b',
          '--color-bg-primary': '#ffffff',
          '--color-text-secondary': '#64748b',
          '--color-bg-secondary': '#f8fafc',
          '--btn-primary-text': '#ffffff',
          '--btn-primary-bg': '#3b82f6',
          '--btn-secondary-text': '#1e293b',
          '--btn-secondary-bg': '#f8fafc',
          '--btn-danger-text': '#ffffff',
          '--btn-danger-bg': '#ef4444',
          '--input-text': '#1e293b',
          '--input-bg': '#ffffff',
          '--nav-text': '#1e293b',
          '--nav-bg': '#ffffff',
          '--card-bg': '#ffffff',
          '--table-header-text': '#1e293b',
          '--table-header-bg': '#f8fafc',
          '--code-text': '#1e293b',
          '--code-bg': '#f1f5f9',
          '--badge-success-text': '#047857',
          '--badge-success-bg': '#d1fae5',
          '--badge-warning-text': '#b45309',
          '--badge-warning-bg': '#fef3c7',
          '--badge-error-text': '#b91c1c',
          '--badge-error-bg': '#fee2e2'
        };
        return mockValues[prop] || '';
      })
    }));
    
    Object.defineProperty(window, 'getComputedStyle', {
      value: mockGetComputedStyle
    });
  });

  describe('hexToRgb', () => {
    it('should convert 6-digit hex to RGB', () => {
      expect(hexToRgb('#ffffff')).toEqual({ r: 255, g: 255, b: 255 });
      expect(hexToRgb('#000000')).toEqual({ r: 0, g: 0, b: 0 });
      expect(hexToRgb('#3b82f6')).toEqual({ r: 59, g: 130, b: 246 });
    });

    it('should convert 3-digit hex to RGB', () => {
      expect(hexToRgb('#fff')).toEqual({ r: 255, g: 255, b: 255 });
      expect(hexToRgb('#000')).toEqual({ r: 0, g: 0, b: 0 });
      expect(hexToRgb('#f0f')).toEqual({ r: 255, g: 0, b: 255 });
    });

    it('should handle hex without # prefix', () => {
      expect(hexToRgb('ffffff')).toEqual({ r: 255, g: 255, b: 255 });
      expect(hexToRgb('000000')).toEqual({ r: 0, g: 0, b: 0 });
    });
  });

  describe('getLuminance', () => {
    it('should calculate correct luminance for white', () => {
      const white = { r: 255, g: 255, b: 255 };
      expect(getLuminance(white)).toBeCloseTo(1, 2);
    });

    it('should calculate correct luminance for black', () => {
      const black = { r: 0, g: 0, b: 0 };
      expect(getLuminance(black)).toBeCloseTo(0, 2);
    });

    it('should calculate luminance for mid-tone colors', () => {
      const gray = { r: 128, g: 128, b: 128 };
      const luminance = getLuminance(gray);
      expect(luminance).toBeGreaterThan(0);
      expect(luminance).toBeLessThan(1);
    });
  });

  describe('getContrastRatio', () => {
    it('should calculate maximum contrast ratio for black and white', () => {
      const ratio = getContrastRatio('#000000', '#ffffff');
      expect(ratio).toBeCloseTo(21, 1);
    });

    it('should calculate minimum contrast ratio for identical colors', () => {
      const ratio = getContrastRatio('#ffffff', '#ffffff');
      expect(ratio).toBeCloseTo(1, 1);
    });

    it('should calculate correct ratio for blue on white', () => {
      const ratio = getContrastRatio('#3b82f6', '#ffffff');
      expect(ratio).toBeGreaterThan(3);
      expect(ratio).toBeLessThan(10);
    });

    it('should handle colors in either order', () => {
      const ratio1 = getContrastRatio('#000000', '#ffffff');
      const ratio2 = getContrastRatio('#ffffff', '#000000');
      expect(ratio1).toBeCloseTo(ratio2, 2);
    });
  });

  describe('meetsWCAGStandard', () => {
    it('should pass AA normal text with 4.5:1 ratio', () => {
      expect(meetsWCAGStandard(4.5, 'AA', 'normal')).toBe(true);
      expect(meetsWCAGStandard(4.4, 'AA', 'normal')).toBe(false);
    });

    it('should pass AA large text with 3:1 ratio', () => {
      expect(meetsWCAGStandard(3.0, 'AA', 'large')).toBe(true);
      expect(meetsWCAGStandard(2.9, 'AA', 'large')).toBe(false);
    });

    it('should pass AAA normal text with 7:1 ratio', () => {
      expect(meetsWCAGStandard(7.0, 'AAA', 'normal')).toBe(true);
      expect(meetsWCAGStandard(6.9, 'AAA', 'normal')).toBe(false);
    });

    it('should pass AAA large text with 4.5:1 ratio', () => {
      expect(meetsWCAGStandard(4.5, 'AAA', 'large')).toBe(true);
      expect(meetsWCAGStandard(4.4, 'AAA', 'large')).toBe(false);
    });

    it('should default to AA normal text', () => {
      expect(meetsWCAGStandard(4.5)).toBe(true);
      expect(meetsWCAGStandard(4.4)).toBe(false);
    });
  });

  describe('getCSSCustomProperty', () => {
    it('should retrieve CSS custom property values', () => {
      const value = getCSSCustomProperty('--color-text-primary');
      expect(value).toBe('#1e293b');
    });

    it('should return empty string for non-existent properties', () => {
      const value = getCSSCustomProperty('--non-existent-property');
      expect(value).toBe('');
    });
  });

  describe('cssColorToHex', () => {
    beforeEach(() => {
      // Mock document.createElement and appendChild/removeChild
      const mockElement = {
        style: {},
        remove: jest.fn()
      };
      
      const originalCreateElement = document.createElement;
      document.createElement = jest.fn(() => mockElement);
      
      const originalAppendChild = document.body.appendChild;
      document.body.appendChild = jest.fn();
      
      const originalRemoveChild = document.body.removeChild;
      document.body.removeChild = jest.fn();
      
      // Mock getComputedStyle for the temporary element
      const originalGetComputedStyle = window.getComputedStyle;
      window.getComputedStyle = jest.fn(() => ({
        color: 'rgb(30, 41, 59)' // Mock computed color
      }));
    });

    it('should return hex colors as-is', () => {
      expect(cssColorToHex('#ffffff')).toBe('#ffffff');
      expect(cssColorToHex('#000000')).toBe('#000000');
    });

    it('should convert named colors to hex', () => {
      expect(cssColorToHex('white')).toBe('#ffffff');
      expect(cssColorToHex('black')).toBe('#000000');
      expect(cssColorToHex('red')).toBe('#ff0000');
    });
  });

  describe('validateThemeContrast', () => {
    it('should validate light theme contrast ratios', () => {
      const results = validateThemeContrast('light');
      
      expect(results).toHaveProperty('theme', 'light');
      expect(results).toHaveProperty('passed');
      expect(results).toHaveProperty('failed');
      expect(results).toHaveProperty('tests');
      expect(Array.isArray(results.tests)).toBe(true);
      expect(results.tests.length).toBeGreaterThan(0);
    });

    it('should validate dark theme contrast ratios', () => {
      const results = validateThemeContrast('dark');
      
      expect(results).toHaveProperty('theme', 'dark');
      expect(results).toHaveProperty('passed');
      expect(results).toHaveProperty('failed');
      expect(results).toHaveProperty('tests');
      expect(Array.isArray(results.tests)).toBe(true);
    });

    it('should restore original theme after validation', () => {
      document.documentElement.setAttribute('data-theme', 'original');
      validateThemeContrast('light');
      expect(document.documentElement.getAttribute('data-theme')).toBe('original');
    });

    it('should handle missing theme attribute', () => {
      validateThemeContrast('light');
      expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
    });
  });

  describe('generateContrastReport', () => {
    it('should generate complete contrast report', () => {
      const report = generateContrastReport();
      
      expect(report).toHaveProperty('timestamp');
      expect(report).toHaveProperty('themes');
      expect(report).toHaveProperty('summary');
      
      expect(report.themes).toHaveProperty('light');
      expect(report.themes).toHaveProperty('dark');
      
      expect(report.summary).toHaveProperty('totalTests');
      expect(report.summary).toHaveProperty('totalPassed');
      expect(report.summary).toHaveProperty('totalFailed');
      expect(report.summary).toHaveProperty('overallStatus');
      
      expect(['pass', 'partial', 'fail']).toContain(report.summary.overallStatus);
    });

    it('should calculate correct summary statistics', () => {
      const report = generateContrastReport();
      
      const lightTests = report.themes.light.tests.length;
      const darkTests = report.themes.dark.tests.length;
      const expectedTotal = lightTests + darkTests;
      
      expect(report.summary.totalTests).toBe(expectedTotal);
      
      const expectedPassed = report.themes.light.passed + report.themes.dark.passed;
      const expectedFailed = report.themes.light.failed + report.themes.dark.failed;
      
      expect(report.summary.totalPassed).toBe(expectedPassed);
      expect(report.summary.totalFailed).toBe(expectedFailed);
    });

    it('should set overall status correctly', () => {
      const report = generateContrastReport();
      
      if (report.summary.totalFailed === 0) {
        expect(report.summary.overallStatus).toBe('pass');
      } else if (report.summary.totalPassed > 0) {
        expect(report.summary.overallStatus).toBe('partial');
      } else {
        expect(report.summary.overallStatus).toBe('fail');
      }
    });
  });

  describe('Integration Tests', () => {
    it('should validate common color combinations meet WCAG AA', () => {
      // Test common high-contrast combinations
      const blackOnWhite = getContrastRatio('#000000', '#ffffff');
      expect(meetsWCAGStandard(blackOnWhite, 'AA', 'normal')).toBe(true);
      
      const whiteOnBlack = getContrastRatio('#ffffff', '#000000');
      expect(meetsWCAGStandard(whiteOnBlack, 'AA', 'normal')).toBe(true);
      
      // Test primary blue on white (should pass AA)
      const blueOnWhite = getContrastRatio('#3b82f6', '#ffffff');
      expect(meetsWCAGStandard(blueOnWhite, 'AA', 'normal')).toBe(true);
    });

    it('should identify failing color combinations', () => {
      // Light gray on white (should fail AA)
      const lightGrayOnWhite = getContrastRatio('#e5e5e5', '#ffffff');
      expect(meetsWCAGStandard(lightGrayOnWhite, 'AA', 'normal')).toBe(false);
      
      // Yellow on white (typically fails AA)
      const yellowOnWhite = getContrastRatio('#ffff00', '#ffffff');
      expect(meetsWCAGStandard(yellowOnWhite, 'AA', 'normal')).toBe(false);
    });

    it('should handle edge cases gracefully', () => {
      // Test with invalid hex colors
      expect(() => hexToRgb('#gggggg')).not.toThrow();
      
      // Test with empty strings
      expect(() => getContrastRatio('', '')).not.toThrow();
      
      // Test with malformed colors
      expect(() => cssColorToHex('invalid-color')).not.toThrow();
    });
  });

  describe('Performance Tests', () => {
    it('should complete validation within reasonable time', () => {
      const startTime = performance.now();
      generateContrastReport();
      const endTime = performance.now();
      
      // Should complete within 1 second
      expect(endTime - startTime).toBeLessThan(1000);
    });

    it('should handle multiple rapid validations', () => {
      const results = [];
      
      for (let i = 0; i < 10; i++) {
        results.push(validateThemeContrast('light'));
      }
      
      expect(results).toHaveLength(10);
      results.forEach(result => {
        expect(result).toHaveProperty('theme', 'light');
        expect(result).toHaveProperty('tests');
      });
    });
  });
});