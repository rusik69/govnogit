/**
 * Performance Optimizer Unit Tests
 * Tests for performance measurement and optimization utilities
 */

import { PerformanceOptimizer, ThemePerformanceUtils } from '@/utils/performance-optimizer'

// Mock performance API
global.performance = {
  now: jest.fn(() => Date.now()),
  mark: jest.fn(),
  measure: jest.fn(),
  clearMarks: jest.fn(),
  clearMeasures: jest.fn(),
  memory: {
    usedJSHeapSize: 1000000,
    totalJSHeapSize: 2000000,
    jsHeapSizeLimit: 4000000
  }
}

// Mock requestAnimationFrame
global.requestAnimationFrame = jest.fn(cb => setTimeout(cb, 16))

describe('PerformanceOptimizer', () => {
  let optimizer

  beforeEach(() => {
    optimizer = new PerformanceOptimizer()
    performance.now.mockClear()
    performance.mark.mockClear()
    performance.measure.mockClear()
  })

  describe('Measurement Functions', () => {
    test('should start and end measurements correctly', () => {
      performance.now.mockReturnValueOnce(100).mockReturnValueOnce(150)

      optimizer.startMeasurement('test-operation')
      const duration = optimizer.endMeasurement('test-operation')

      expect(duration).toBe(50)
      expect(performance.mark).toHaveBeenCalledWith('test-operation-start')
      expect(performance.mark).toHaveBeenCalledWith('test-operation-end')
      expect(performance.measure).toHaveBeenCalledWith('test-operation', 'test-operation-start', 'test-operation-end')
    })

    test('should handle missing measurements gracefully', () => {
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
      
      const duration = optimizer.endMeasurement('non-existent')
      
      expect(duration).toBe(0)
      expect(consoleSpy).toHaveBeenCalledWith('No measurement started for: non-existent')
      
      consoleSpy.mockRestore()
    })

    test('should get measurement data', () => {
      performance.now.mockReturnValueOnce(100).mockReturnValueOnce(150)

      optimizer.startMeasurement('test')
      optimizer.endMeasurement('test')

      const measurement = optimizer.getMeasurement('test')
      expect(measurement).toEqual({
        startTime: 100,
        endTime: 150,
        duration: 50
      })
    })
  })

  describe('Threshold Checking', () => {
    test('should detect threshold violations', () => {
      performance.now.mockReturnValueOnce(0).mockReturnValueOnce(100)

      optimizer.startMeasurement('slow-theme-switch')
      optimizer.endMeasurement('slow-theme-switch')

      expect(optimizer.exceedsThreshold('slow-theme-switch', 'themeSwitch')).toBe(true)
    })

    test('should pass when within threshold', () => {
      performance.now.mockReturnValueOnce(0).mockReturnValueOnce(10)

      optimizer.startMeasurement('fast-theme-switch')
      optimizer.endMeasurement('fast-theme-switch')

      expect(optimizer.exceedsThreshold('fast-theme-switch', 'themeSwitch')).toBe(false)
    })
  })

  describe('Performance Report Generation', () => {
    test('should generate comprehensive performance report', () => {
      // Add some measurements
      performance.now
        .mockReturnValueOnce(0).mockReturnValueOnce(10)  // Fast operation
        .mockReturnValueOnce(0).mockReturnValueOnce(100) // Slow operation

      optimizer.startMeasurement('fast-op')
      optimizer.endMeasurement('fast-op')

      optimizer.startMeasurement('slow-op')
      optimizer.endMeasurement('slow-op')

      const report = optimizer.generateReport()

      expect(report.measurements).toHaveProperty('fast-op')
      expect(report.measurements).toHaveProperty('slow-op')
      expect(report.violations).toHaveLength(1)
      expect(report.violations[0].label).toBe('slow-op')
      expect(report.recommendations).toHaveLength(1)
    })

    test('should generate appropriate recommendations', () => {
      performance.now.mockReturnValueOnce(0).mockReturnValueOnce(200)

      optimizer.startMeasurement('slow-init')
      optimizer.endMeasurement('slow-init')

      const report = optimizer.generateReport()
      const recommendation = report.recommendations[0]

      expect(recommendation.type).toBe('optimization')
      expect(recommendation.message).toContain('initialization is slow')
      expect(recommendation.action).toContain('lazy loading')
    })
  })

  describe('Memory Monitoring', () => {
    test('should return memory information when available', () => {
      const memoryInfo = optimizer.getMemoryInfo()

      expect(memoryInfo).toEqual({
        usedJSHeapSize: 1000000,
        totalJSHeapSize: 2000000,
        jsHeapSizeLimit: 4000000,
        usagePercentage: 25
      })
    })

    test('should handle missing memory API', () => {
      const originalMemory = performance.memory
      delete performance.memory

      const memoryInfo = optimizer.getMemoryInfo()

      expect(memoryInfo.available).toBe(false)
      expect(memoryInfo.message).toBe('Memory API not available')

      performance.memory = originalMemory
    })
  })

  describe('Bottleneck Detection', () => {
    test('should detect slow operations', () => {
      performance.now.mockReturnValueOnce(0).mockReturnValueOnce(600)

      optimizer.startMeasurement('very-slow-op')
      optimizer.endMeasurement('very-slow-op')

      const bottlenecks = optimizer.detectBottlenecks()

      expect(bottlenecks).toHaveLength(1)
      expect(bottlenecks[0].type).toBe('slow-operation')
      expect(bottlenecks[0].severity).toBe('high')
    })

    test('should detect high memory usage', () => {
      // Mock high memory usage
      performance.memory.usedJSHeapSize = 3500000 // 87.5% usage

      const bottlenecks = optimizer.detectBottlenecks()

      expect(bottlenecks.some(b => b.type === 'high-memory-usage')).toBe(true)
    })
  })

  describe('Async Measurement Functions', () => {
    test('should measure theme switching performance', async () => {
      performance.now.mockReturnValueOnce(0).mockReturnValueOnce(20)

      const mockThemeSwitch = jest.fn().mockResolvedValue()
      const duration = await optimizer.measureThemeSwitch(mockThemeSwitch)

      expect(mockThemeSwitch).toHaveBeenCalled()
      expect(duration).toBe(20)
      expect(requestAnimationFrame).toHaveBeenCalled()
    })

    test('should measure initialization performance', async () => {
      performance.now.mockReturnValueOnce(0).mockReturnValueOnce(50)

      const mockInit = jest.fn().mockResolvedValue()
      const duration = await optimizer.measureInitialization(mockInit)

      expect(mockInit).toHaveBeenCalled()
      expect(duration).toBe(50)
    })
  })

  describe('Cleanup Functions', () => {
    test('should clear all measurements', () => {
      optimizer.startMeasurement('test')
      optimizer.clear()

      expect(optimizer.getMeasurement('test')).toBeUndefined()
      expect(performance.clearMarks).toHaveBeenCalled()
      expect(performance.clearMeasures).toHaveBeenCalled()
    })
  })
})

describe('ThemePerformanceUtils', () => {
  let mockElement

  beforeEach(() => {
    mockElement = {
      style: {
        setProperty: jest.fn(),
        cssText: '',
        transition: '',
        willChange: ''
      },
      addEventListener: jest.fn(),
      removeEventListener: jest.fn()
    }
  })

  describe('CSS Property Updates', () => {
    test('should update CSS properties efficiently for small sets', () => {
      const properties = {
        '--color-primary': '#000',
        '--color-secondary': '#fff'
      }

      ThemePerformanceUtils.updateCSSProperties(mockElement, properties)

      expect(mockElement.style.setProperty).toHaveBeenCalledWith('--color-primary', '#000')
      expect(mockElement.style.setProperty).toHaveBeenCalledWith('--color-secondary', '#fff')
    })

    test('should batch CSS properties for large sets', () => {
      const properties = {}
      for (let i = 0; i < 15; i++) {
        properties[`--prop-${i}`] = `value-${i}`
      }

      ThemePerformanceUtils.updateCSSProperties(mockElement, properties)

      // Should use cssText for batching
      expect(mockElement.style.cssText).toContain('--prop-0: value-0')
    })
  })

  describe('Asset Preloading', () => {
    test('should preload theme assets', () => {
      const originalCreateElement = document.createElement
      const mockLink = {
        rel: '',
        as: '',
        href: ''
      }
      
      document.createElement = jest.fn().mockReturnValue(mockLink)
      document.head = { appendChild: jest.fn() }

      const themes = [
        { cssFile: '/themes/dark.css' },
        { cssFile: '/themes/light.css' }
      ]

      ThemePerformanceUtils.preloadThemeAssets(themes)

      expect(document.createElement).toHaveBeenCalledWith('link')
      expect(document.head.appendChild).toHaveBeenCalledTimes(2)
      expect(mockLink.rel).toBe('preload')
      expect(mockLink.as).toBe('style')

      document.createElement = originalCreateElement
    })
  })

  describe('Transition Optimization', () => {
    test('should optimize theme transitions', () => {
      ThemePerformanceUtils.optimizeTransitions(mockElement)

      expect(mockElement.style.transition).toContain('background-color 0.2s ease-in-out')
      expect(mockElement.style.willChange).toContain('background-color')
      expect(mockElement.addEventListener).toHaveBeenCalledWith('transitionend', expect.any(Function))
    })

    test('should clean up after transitions', () => {
      ThemePerformanceUtils.optimizeTransitions(mockElement)

      // Simulate transition end
      const transitionEndCallback = mockElement.addEventListener.mock.calls[0][1]
      transitionEndCallback()

      expect(mockElement.style.willChange).toBe('auto')
      expect(mockElement.removeEventListener).toHaveBeenCalledWith('transitionend', transitionEndCallback)
    })
  })
})

describe('Performance Optimization Integration', () => {
  test('should provide performance budgets', () => {
    const optimizer = new PerformanceOptimizer()
    
    expect(optimizer.thresholds.themeSwitch).toBe(16) // 60fps
    expect(optimizer.thresholds.initialization).toBe(100)
    expect(optimizer.thresholds.rendering).toBe(50)
  })

  test('should track multiple performance metrics', () => {
    const optimizer = new PerformanceOptimizer()
    
    performance.now
      .mockReturnValueOnce(0).mockReturnValueOnce(10)   // Theme switch
      .mockReturnValueOnce(0).mockReturnValueOnce(80)   // Initialization
      .mockReturnValueOnce(0).mockReturnValueOnce(30)   // Rendering

    optimizer.startMeasurement('theme-switch')
    optimizer.endMeasurement('theme-switch')

    optimizer.startMeasurement('init')
    optimizer.endMeasurement('init')

    optimizer.startMeasurement('render')
    optimizer.endMeasurement('render')

    const report = optimizer.generateReport()

    expect(Object.keys(report.measurements)).toHaveLength(3)
    expect(report.violations).toHaveLength(0) // All within thresholds
  })
})