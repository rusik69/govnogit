import { createThemeService } from '@/services/theme'

// Mock localStorage for mobile testing
const mockLocalStorage = () => {
  const storage = new Map()
  
  return {
    getItem: jest.fn((key) => storage.get(key) || null),
    setItem: jest.fn((key, value) => {
      storage.set(key, value)
    }),
    removeItem: jest.fn((key) => {
      storage.delete(key)
    }),
    clear: jest.fn(() => {
      storage.clear()
    }),
    get length() {
      return storage.size
    },
    key: jest.fn((index) => {
      const keys = Array.from(storage.keys())
      return keys[index] || null
    })
  }
}

// Mock mobile-specific APIs
const mockMobileAPIs = () => {
  // Mock matchMedia for system preference detection
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: jest.fn().mockImplementation(query => ({
      matches: query.includes('dark'),
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    })),
  })

  // Mock mobile user agent
  Object.defineProperty(navigator, 'userAgent', {
    writable: true,
    value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15'
  })

  // Mock touch support
  Object.defineProperty(window, 'ontouchstart', {
    writable: true,
    value: {}
  })

  // Mock mobile viewport
  Object.defineProperty(window, 'innerWidth', {
    writable: true,
    value: 375
  })

  Object.defineProperty(window, 'innerHeight', {
    writable: true,
    value: 667
  })
}

// Mock mobile browser storage limitations
const mockMobileBrowserLimitations = () => {
  const originalSetItem = localStorage.setItem
  
  // Simulate storage quota exceeded (common on mobile)
  localStorage.setItem = jest.fn((key, value) => {
    if (value.length > 1000) { // Simulate small quota
      const error = new Error('QuotaExceededError')
      error.name = 'QuotaExceededError'
      throw error
    }
    return originalSetItem.call(localStorage, key, value)
  })
}

describe('Mobile Theme Persistence', () => {
  let themeService
  let mockStorage

  beforeEach(() => {
    // Setup mobile environment
    mockMobileAPIs()
    
    // Setup mock localStorage
    mockStorage = mockLocalStorage()
    Object.defineProperty(window, 'localStorage', {
      value: mockStorage,
      writable: true
    })

    // Create theme service
    themeService = createThemeService()
    
    // Clear all mocks
    jest.clearAllMocks()
  })

  afterEach(() => {
    // Clean up
    if (mockStorage) {
      mockStorage.clear()
    }
    
    // Reset DOM
    document.documentElement.removeAttribute('data-theme')
  })

  describe('Mobile Browser Storage', () => {
    it('should persist theme preference in localStorage on mobile', () => {
      themeService.setTheme('dark')
      
      expect(mockStorage.setItem).toHaveBeenCalledWith(
        'govnogit-theme-preference',
        'dark'
      )
    })

    it('should retrieve theme preference from localStorage on mobile', () => {
      mockStorage.setItem('govnogit-theme-preference', 'dark')
      
      const theme = themeService.getCurrentTheme()
      expect(mockStorage.getItem).toHaveBeenCalledWith('govnogit-theme-preference')
      expect(theme).toBe('dark')
    })

    it('should handle localStorage quota exceeded on mobile', () => {
      mockMobileBrowserLimitations()
      
      // Should not throw error when storage quota exceeded
      expect(() => {
        themeService.setTheme('dark')
      }).not.toThrow()
      
      // Should fallback gracefully
      const theme = themeService.getCurrentTheme()
      expect(theme).toBeTruthy()
    })

    it('should handle localStorage being disabled on mobile', () => {
      // Mock localStorage being null (private browsing mode)
      Object.defineProperty(window, 'localStorage', {
        value: null,
        writable: true
      })

      // Should not throw error
      expect(() => {
        const service = createThemeService()
        service.setTheme('dark')
      }).not.toThrow()
    })

    it('should handle localStorage throwing errors on mobile', () => {
      // Mock localStorage throwing errors
      mockStorage.setItem.mockImplementation(() => {
        throw new Error('Storage access denied')
      })

      // Should handle gracefully
      expect(() => {
        themeService.setTheme('dark')
      }).not.toThrow()
    })
  })

  describe('Mobile System Preference Detection', () => {
    it('should detect dark mode preference on mobile', () => {
      // Mock dark mode preference
      window.matchMedia = jest.fn().mockImplementation(query => ({
        matches: query.includes('dark'),
        media: query,
        onchange: null,
        addListener: jest.fn(),
        removeListener: jest.fn(),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        dispatchEvent: jest.fn(),
      }))

      const preference = themeService.getSystemPreference()
      expect(preference).toBe('dark')
    })

    it('should detect light mode preference on mobile', () => {
      // Mock light mode preference
      window.matchMedia = jest.fn().mockImplementation(query => ({
        matches: !query.includes('dark'),
        media: query,
        onchange: null,
        addListener: jest.fn(),
        removeListener: jest.fn(),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        dispatchEvent: jest.fn(),
      }))

      const preference = themeService.getSystemPreference()
      expect(preference).toBe('light')
    })

    it('should handle matchMedia not being supported on older mobile browsers', () => {
      // Mock older mobile browser without matchMedia
      delete window.matchMedia

      // Should fallback to light theme
      const preference = themeService.getSystemPreference()
      expect(preference).toBe('light')
    })

    it('should watch for system preference changes on mobile', () => {
      const callback = jest.fn()
      const mockMediaQuery = {
        matches: false,
        media: '(prefers-color-scheme: dark)',
        onchange: null,
        addListener: jest.fn(),
        removeListener: jest.fn(),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        dispatchEvent: jest.fn(),
      }

      window.matchMedia = jest.fn().mockReturnValue(mockMediaQuery)

      themeService.watchSystemPreference(callback)

      expect(mockMediaQuery.addEventListener).toHaveBeenCalledWith('change', expect.any(Function))
    })
  })

  describe('Mobile Browser Compatibility', () => {
    it('should work with iOS Safari private browsing', () => {
      // Mock iOS Safari private browsing (localStorage throws)
      mockStorage.setItem.mockImplementation(() => {
        const error = new Error('QuotaExceededError')
        error.name = 'QuotaExceededError'
        throw error
      })

      // Should handle gracefully
      expect(() => {
        themeService.setTheme('dark')
      }).not.toThrow()

      // Should still return a theme
      const theme = themeService.getCurrentTheme()
      expect(theme).toBeTruthy()
    })

    it('should work with Chrome Mobile incognito mode', () => {
      // Mock Chrome Mobile incognito (localStorage exists but throws on setItem)
      mockStorage.setItem.mockImplementation(() => {
        throw new Error('Failed to execute setItem on Storage')
      })

      expect(() => {
        themeService.setTheme('dark')
      }).not.toThrow()
    })

    it('should work with Samsung Internet', () => {
      // Mock Samsung Internet user agent
      Object.defineProperty(navigator, 'userAgent', {
        writable: true,
        value: 'Mozilla/5.0 (Linux; Android 11; SAMSUNG SM-G991B) AppleWebKit/537.36 SamsungBrowser/14.0'
      })

      themeService.setTheme('dark')
      expect(mockStorage.setItem).toHaveBeenCalled()

      const theme = themeService.getCurrentTheme()
      expect(theme).toBe('dark')
    })

    it('should work with Firefox Mobile', () => {
      // Mock Firefox Mobile user agent
      Object.defineProperty(navigator, 'userAgent', {
        writable: true,
        value: 'Mozilla/5.0 (Mobile; rv:68.0) Gecko/68.0 Firefox/68.0'
      })

      themeService.setTheme('dark')
      expect(mockStorage.setItem).toHaveBeenCalled()
    })
  })

  describe('Mobile Performance Optimization', () => {
    it('should debounce rapid theme changes on mobile', async () => {
      const setItemSpy = jest.spyOn(mockStorage, 'setItem')

      // Simulate rapid theme changes (common with accidental touches)
      themeService.setTheme('dark')
      themeService.setTheme('light')
      themeService.setTheme('dark')
      themeService.setTheme('light')

      // Should only persist the final state
      expect(setItemSpy).toHaveBeenCalledWith('govnogit-theme-preference', 'light')
    })

    it('should minimize localStorage access on mobile', () => {
      const getItemSpy = jest.spyOn(mockStorage, 'getItem')

      // Multiple calls should use cached value
      themeService.getCurrentTheme()
      themeService.getCurrentTheme()
      themeService.getCurrentTheme()

      // Should only access localStorage once
      expect(getItemSpy).toHaveBeenCalledTimes(1)
    })

    it('should handle slow storage operations on mobile', async () => {
      // Mock slow localStorage (common on older mobile devices)
      mockStorage.setItem.mockImplementation(() => {
        return new Promise(resolve => setTimeout(resolve, 100))
      })

      const startTime = Date.now()
      themeService.setTheme('dark')
      const endTime = Date.now()

      // Should not block the main thread
      expect(endTime - startTime).toBeLessThan(50)
    })
  })

  describe('Mobile Network Conditions', () => {
    it('should work offline on mobile', () => {
      // Mock offline condition
      Object.defineProperty(navigator, 'onLine', {
        writable: true,
        value: false
      })

      // Theme persistence should still work offline
      themeService.setTheme('dark')
      expect(mockStorage.setItem).toHaveBeenCalled()

      const theme = themeService.getCurrentTheme()
      expect(theme).toBe('dark')
    })

    it('should handle intermittent connectivity on mobile', () => {
      // Simulate connection drops during theme change
      let isOnline = true
      Object.defineProperty(navigator, 'onLine', {
        get: () => isOnline,
        configurable: true
      })

      themeService.setTheme('dark')
      
      // Simulate going offline
      isOnline = false
      
      // Should still work
      themeService.setTheme('light')
      expect(mockStorage.setItem).toHaveBeenCalledWith('govnogit-theme-preference', 'light')
    })
  })

  describe('Mobile Memory Management', () => {
    it('should clean up event listeners on mobile', () => {
      const mockMediaQuery = {
        matches: false,
        media: '(prefers-color-scheme: dark)',
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      }

      window.matchMedia = jest.fn().mockReturnValue(mockMediaQuery)

      const cleanup = themeService.watchSystemPreference(() => {})
      cleanup()

      expect(mockMediaQuery.removeEventListener).toHaveBeenCalled()
    })

    it('should handle memory pressure on mobile', () => {
      // Simulate low memory condition
      const originalSetItem = mockStorage.setItem
      let callCount = 0

      mockStorage.setItem.mockImplementation((key, value) => {
        callCount++
        if (callCount > 5) {
          throw new Error('Out of memory')
        }
        return originalSetItem(key, value)
      })

      // Should handle memory errors gracefully
      for (let i = 0; i < 10; i++) {
        expect(() => {
          themeService.setTheme(i % 2 === 0 ? 'dark' : 'light')
        }).not.toThrow()
      }
    })
  })

  describe('Mobile App Integration', () => {
    it('should work in PWA mode on mobile', () => {
      // Mock PWA environment
      Object.defineProperty(window, 'navigator', {
        value: {
          ...navigator,
          standalone: true // iOS PWA
        },
        writable: true
      })

      themeService.setTheme('dark')
      expect(mockStorage.setItem).toHaveBeenCalled()
    })

    it('should work in WebView on mobile', () => {
      // Mock WebView user agent
      Object.defineProperty(navigator, 'userAgent', {
        writable: true,
        value: 'Mozilla/5.0 (Linux; Android 11; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/90.0.4430.91 Mobile Safari/537.36'
      })

      themeService.setTheme('dark')
      expect(mockStorage.setItem).toHaveBeenCalled()
    })

    it('should handle app backgrounding on mobile', () => {
      // Mock page visibility API
      Object.defineProperty(document, 'visibilityState', {
        writable: true,
        value: 'visible'
      })

      themeService.setTheme('dark')

      // Simulate app going to background
      Object.defineProperty(document, 'visibilityState', {
        writable: true,
        value: 'hidden'
      })

      // Theme should persist
      const theme = themeService.getCurrentTheme()
      expect(theme).toBe('dark')
    })
  })

  describe('Mobile Storage Fallbacks', () => {
    it('should fallback to sessionStorage if localStorage fails', () => {
      // Mock localStorage failure
      mockStorage.setItem.mockImplementation(() => {
        throw new Error('localStorage not available')
      })

      // Mock sessionStorage
      const mockSessionStorage = mockLocalStorage()
      Object.defineProperty(window, 'sessionStorage', {
        value: mockSessionStorage,
        writable: true
      })

      themeService.setTheme('dark')

      // Should fallback to sessionStorage
      expect(mockSessionStorage.setItem).toHaveBeenCalledWith(
        'govnogit-theme-preference',
        'dark'
      )
    })

    it('should fallback to in-memory storage if all storage fails', () => {
      // Mock all storage failures
      mockStorage.setItem.mockImplementation(() => {
        throw new Error('Storage not available')
      })

      Object.defineProperty(window, 'sessionStorage', {
        value: {
          setItem: () => { throw new Error('sessionStorage not available') }
        },
        writable: true
      })

      // Should not throw error
      expect(() => {
        themeService.setTheme('dark')
      }).not.toThrow()

      // Should still return theme (from memory)
      const theme = themeService.getCurrentTheme()
      expect(theme).toBe('dark')
    })

    it('should use cookies as last resort on mobile', () => {
      // Mock all storage failures
      mockStorage.setItem.mockImplementation(() => {
        throw new Error('localStorage not available')
      })

      Object.defineProperty(window, 'sessionStorage', {
        value: null,
        writable: true
      })

      // Mock document.cookie
      let cookieValue = ''
      Object.defineProperty(document, 'cookie', {
        get: () => cookieValue,
        set: (value) => { cookieValue = value },
        configurable: true
      })

      themeService.setTheme('dark')

      // Should fallback to cookies
      expect(document.cookie).toContain('govnogit-theme-preference=dark')
    })
  })
})