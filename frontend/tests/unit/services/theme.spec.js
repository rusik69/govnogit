/**
 * Theme Service Unit Tests
 * Comprehensive tests for theme detection, persistence, and management functionality
 */

import themeService, { ThemeService } from '@/services/theme'

describe('ThemeService', () => {
  let service
  let mockMatchMedia
  let mockLocalStorage

  beforeEach(() => {
    // Create fresh service instance for each test
    service = new ThemeService()

    // Mock matchMedia
    mockMatchMedia = {
      matches: false,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn()
    }
    
    global.window = {
      matchMedia: jest.fn(() => mockMatchMedia),
      dispatchEvent: jest.fn()
    }

    // Mock localStorage with proper implementation
    mockLocalStorage = {
      getItem: jest.fn(() => null),
      setItem: jest.fn(),
      removeItem: jest.fn()
    }
    
    Object.defineProperty(global, 'localStorage', {
      value: mockLocalStorage,
      writable: true
    })

    // Mock navigator
    global.navigator = {
      userAgent: 'Mozilla/5.0 (Test Browser)'
    }

    // Mock console methods
    global.console = {
      ...console,
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn()
    }
  })

  afterEach(() => {
    jest.clearAllMocks()
    service.destroy()
  })

  describe('Initialization', () => {
    it('should initialize successfully', () => {
      service.initialize()
      
      expect(service.initialized).toBe(true)
      expect(window.matchMedia).toHaveBeenCalledWith('(prefers-color-scheme: dark)')
      expect(mockMatchMedia.addEventListener).toHaveBeenCalledWith('change', expect.any(Function))
    })

    it('should handle initialization without matchMedia', () => {
      global.window.matchMedia = undefined
      
      service.initialize()
      
      expect(service.initialized).toBe(true)
      expect(console.warn).toHaveBeenCalledWith('matchMedia not available, system preference detection disabled')
    })

    it('should handle initialization errors gracefully', () => {
      global.window.matchMedia = jest.fn(() => {
        throw new Error('matchMedia error')
      })
      
      service.initialize()
      
      expect(service.initialized).toBe(false)
      expect(console.error).toHaveBeenCalledWith('Failed to initialize theme service:', expect.any(Error))
    })

    it('should not reinitialize if already initialized', () => {
      service.initialize()
      const firstCall = window.matchMedia.mock.calls.length
      
      service.initialize()
      
      expect(window.matchMedia.mock.calls.length).toBe(firstCall)
    })
  })

  describe('System Preference Detection', () => {
    it('should detect light system preference', () => {
      mockMatchMedia.matches = false
      
      const preference = service.getSystemPreference()
      
      expect(preference).toBe('light')
    })

    it('should detect dark system preference', () => {
      mockMatchMedia.matches = true
      
      const preference = service.getSystemPreference()
      
      expect(preference).toBe('dark')
    })

    it('should create matchMedia query if not exists', () => {
      service.mediaQuery = null
      
      service.getSystemPreference()
      
      expect(window.matchMedia).toHaveBeenCalledWith('(prefers-color-scheme: dark)')
    })
  })

  describe('Theme Storage', () => {
    describe('getStoredTheme', () => {
      it('should return null when no stored theme', () => {
        mockLocalStorage.getItem.mockReturnValue(null)
        
        const theme = service.getStoredTheme()
        
        expect(theme).toBeNull()
        expect(mockLocalStorage.getItem).toHaveBeenCalledWith('govnogit-theme-preference')
      })

      it('should return stored theme from current format', () => {
        const storedData = {
          theme: 'dark',
          version: '1.0',
          timestamp: Date.now()
        }
        mockLocalStorage.getItem.mockReturnValue(JSON.stringify(storedData))
        
        const theme = service.getStoredTheme()
        
        expect(theme).toBe('dark')
      })

      it('should migrate legacy string format', () => {
        mockLocalStorage.getItem.mockReturnValue('"light"')
        service.setStoredTheme = jest.fn()
        
        const theme = service.getStoredTheme()
        
        expect(theme).toBe('light')
        expect(service.setStoredTheme).toHaveBeenCalledWith('light')
      })

      it('should handle invalid JSON gracefully', () => {
        mockLocalStorage.getItem.mockReturnValue('invalid json')
        service.clearStoredTheme = jest.fn()
        
        const theme = service.getStoredTheme()
        
        expect(theme).toBeNull()
        expect(service.clearStoredTheme).toHaveBeenCalled()
        expect(console.warn).toHaveBeenCalledWith('Failed to read theme preference from localStorage:', expect.any(Error))
      })

      it('should handle invalid theme values', () => {
        const storedData = {
          theme: 'invalid-theme',
          version: '1.0',
          timestamp: Date.now()
        }
        mockLocalStorage.getItem.mockReturnValue(JSON.stringify(storedData))
        service.clearStoredTheme = jest.fn()
        
        const theme = service.getStoredTheme()
        
        expect(theme).toBeNull()
        expect(service.clearStoredTheme).toHaveBeenCalled()
      })

      it('should migrate old version data', () => {
        const storedData = {
          theme: 'dark',
          version: '0.9',
          timestamp: Date.now()
        }
        mockLocalStorage.getItem.mockReturnValue(JSON.stringify(storedData))
        service.setStoredTheme = jest.fn()
        
        const theme = service.getStoredTheme()
        
        expect(theme).toBe('dark')
        expect(service.setStoredTheme).toHaveBeenCalledWith('dark')
      })

      it('should refresh very old data', () => {
        const oneYearAgo = Date.now() - (366 * 24 * 60 * 60 * 1000)
        const storedData = {
          theme: 'dark',
          version: '1.0',
          timestamp: oneYearAgo
        }
        mockLocalStorage.getItem.mockReturnValue(JSON.stringify(storedData))
        service.setStoredTheme = jest.fn()
        
        const theme = service.getStoredTheme()
        
        expect(theme).toBe('dark')
        expect(service.setStoredTheme).toHaveBeenCalledWith('dark')
      })

      it('should handle localStorage unavailability', () => {
        service.isLocalStorageAvailable = jest.fn().mockReturnValue(false)
        
        const theme = service.getStoredTheme()
        
        expect(theme).toBeNull()
      })
    })

    describe('setStoredTheme', () => {
      it('should store valid theme successfully', () => {
        const result = service.setStoredTheme('dark')
        
        expect(result).toBe(true)
        expect(mockLocalStorage.setItem).toHaveBeenCalledWith(
          'govnogit-theme-preference',
          expect.stringContaining('"theme":"dark"')
        )
      })

      it('should reject invalid theme', () => {
        const result = service.setStoredTheme('invalid-theme')
        
        expect(result).toBe(false)
        expect(console.warn).toHaveBeenCalledWith('Invalid theme value:', 'invalid-theme')
        expect(mockLocalStorage.setItem).not.toHaveBeenCalled()
      })

      it('should handle localStorage unavailability', () => {
        service.isLocalStorageAvailable = jest.fn().mockReturnValue(false)
        
        const result = service.setStoredTheme('dark')
        
        expect(result).toBe(false)
        expect(console.warn).toHaveBeenCalledWith('localStorage is not available')
      })

      it('should handle storage errors', () => {
        mockLocalStorage.setItem.mockImplementation(() => {
          throw new Error('Storage error')
        })
        
        const result = service.setStoredTheme('dark')
        
        expect(result).toBe(false)
        expect(console.warn).toHaveBeenCalledWith('Failed to store theme preference:', expect.any(Error))
      })

      it('should handle quota exceeded error', () => {
        const quotaError = new Error('Quota exceeded')
        quotaError.name = 'QuotaExceededError'
        mockLocalStorage.setItem
          .mockImplementationOnce(() => { throw quotaError })
          .mockImplementationOnce(() => {}) // Second call succeeds
        service.clearStoredTheme = jest.fn()
        
        const result = service.setStoredTheme('dark')
        
        expect(result).toBe(true)
        expect(service.clearStoredTheme).toHaveBeenCalled()
        expect(mockLocalStorage.setItem).toHaveBeenCalledTimes(2)
      })

      it('should verify storage after setting', () => {
        // First call for setItem, second call for verification returns null (fails)
        mockLocalStorage.getItem.mockReturnValueOnce(null).mockReturnValueOnce(null)
        
        const result = service.setStoredTheme('dark')
        
        expect(result).toBe(false)
        expect(console.warn).toHaveBeenCalledWith('Failed to verify theme storage')
      })
    })

    describe('clearStoredTheme', () => {
      it('should clear stored theme successfully', () => {
        // Mock localStorage availability check to return true
        service.isLocalStorageAvailable = jest.fn().mockReturnValue(true)
        mockLocalStorage.getItem.mockReturnValue(null) // Verification passes
        
        const result = service.clearStoredTheme()
        
        expect(result).toBe(true)
        expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('govnogit-theme-preference')
      })

      it('should handle localStorage unavailability', () => {
        service.isLocalStorageAvailable = jest.fn().mockReturnValue(false)
        
        const result = service.clearStoredTheme()
        
        expect(result).toBe(false)
      })

      it('should handle removal errors', () => {
        service.isLocalStorageAvailable = jest.fn().mockReturnValue(true)
        mockLocalStorage.removeItem.mockImplementation(() => {
          throw new Error('Removal error')
        })
        
        const result = service.clearStoredTheme()
        
        expect(result).toBe(false)
        expect(console.warn).toHaveBeenCalledWith('Failed to clear theme preference:', expect.any(Error))
      })

      it('should verify removal', () => {
        service.isLocalStorageAvailable = jest.fn().mockReturnValue(true)
        mockLocalStorage.getItem.mockReturnValue('still-there') // Verification fails
        
        const result = service.clearStoredTheme()
        
        expect(result).toBe(false)
        expect(console.warn).toHaveBeenCalledWith('Failed to verify theme storage removal')
      })
    })
  })

  describe('Theme Resolution', () => {
    beforeEach(() => {
      // Reset window.matchMedia for each test
      global.window.matchMedia = jest.fn(() => mockMatchMedia)
    })

    it('should resolve auto theme to system preference', () => {
      mockMatchMedia.matches = true
      
      const effective = service.getEffectiveTheme('auto')
      
      expect(effective).toBe('dark')
    })

    it('should return explicit theme as-is', () => {
      const effective = service.getEffectiveTheme('light')
      
      expect(effective).toBe('light')
    })

    it('should handle invalid theme with fallback', () => {
      mockMatchMedia.matches = false
      
      const effective = service.getEffectiveTheme('invalid')
      
      expect(effective).toBe('light') // Falls back to system preference
    })

    it('should get current theme with stored preference', () => {
      service.getStoredTheme = jest.fn().mockReturnValue('dark')
      
      const current = service.getCurrentTheme()
      
      expect(current).toBe('dark')
    })

    it('should get current theme with default fallback', () => {
      service.getStoredTheme = jest.fn().mockReturnValue(null)
      
      const current = service.getCurrentTheme()
      
      expect(current).toBe('auto')
    })
  })

  describe('Theme Initialization', () => {
    it('should initialize theme with stored preference', () => {
      service.getStoredTheme = jest.fn().mockReturnValue('dark')
      service.getSystemPreference = jest.fn().mockReturnValue('light')
      
      const result = service.initializeTheme()
      
      expect(result).toEqual({
        currentTheme: 'dark',
        systemPreference: 'light',
        effectiveTheme: 'dark',
        isStored: true
      })
    })

    it('should initialize theme without stored preference', () => {
      service.getStoredTheme = jest.fn().mockReturnValue(null)
      service.getSystemPreference = jest.fn().mockReturnValue('dark')
      
      const result = service.initializeTheme()
      
      expect(result).toEqual({
        currentTheme: 'auto',
        systemPreference: 'dark',
        effectiveTheme: 'dark',
        isStored: false
      })
    })
  })

  describe('System Preference Watching', () => {
    beforeEach(() => {
      // Reset window.matchMedia for each test
      global.window.matchMedia = jest.fn(() => mockMatchMedia)
    })

    it('should register system preference callback', () => {
      const callback = jest.fn()
      mockMatchMedia.matches = false
      
      const unsubscribe = service.watchSystemPreference(callback)
      
      expect(typeof unsubscribe).toBe('function')
      expect(callback).toHaveBeenCalledWith('light') // Initial call
    })

    it('should throw error for invalid callback', () => {
      expect(() => {
        service.watchSystemPreference('not-a-function')
      }).toThrow('Callback must be a function')
    })

    it('should handle callback errors gracefully', () => {
      const callback = jest.fn().mockImplementation(() => {
        throw new Error('Callback error')
      })
      
      service.watchSystemPreference(callback)
      
      expect(console.error).toHaveBeenCalledWith('Error in initial system preference callback:', expect.any(Error))
    })

    it('should unsubscribe callback', () => {
      const callback = jest.fn()
      
      const unsubscribe = service.watchSystemPreference(callback)
      unsubscribe()
      
      expect(service.systemPreferenceCallbacks.has(callback)).toBe(false)
    })

    it('should handle system preference changes', () => {
      const callback = jest.fn()
      global.window.dispatchEvent = jest.fn()
      service.watchSystemPreference(callback)
      service.previousSystemPreference = 'light'
      
      // Simulate system preference change
      const event = { matches: true }
      service.handleSystemPreferenceChange(event)
      
      expect(callback).toHaveBeenCalledWith('dark', 'light')
      expect(window.dispatchEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'system-theme-changed'
        })
      )
    })

    it('should not notify if preference unchanged', () => {
      const callback = jest.fn()
      service.watchSystemPreference(callback)
      service.previousSystemPreference = 'dark'
      callback.mockClear() // Clear initial call
      
      // Simulate same preference
      const event = { matches: true }
      service.handleSystemPreferenceChange(event)
      
      expect(callback).not.toHaveBeenCalled()
    })

    it('should handle callback errors in preference change', () => {
      const callback = jest.fn().mockImplementation(() => {
        throw new Error('Callback error')
      })
      service.watchSystemPreference(callback)
      service.previousSystemPreference = 'light'
      
      const event = { matches: true }
      service.handleSystemPreferenceChange(event)
      
      expect(console.error).toHaveBeenCalledWith('Error in system preference callback:', expect.any(Error))
    })
  })

  describe('Utility Methods', () => {
    it('should check localStorage availability', () => {
      // Mock successful localStorage test
      mockLocalStorage.getItem.mockReturnValue('test')
      
      const available = service.isLocalStorageAvailable()
      
      expect(available).toBe(true)
      expect(mockLocalStorage.setItem).toHaveBeenCalledWith('__theme_storage_test__', 'test')
      expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('__theme_storage_test__')
    })

    it('should handle localStorage unavailability', () => {
      mockLocalStorage.setItem.mockImplementation(() => {
        throw new Error('Storage error')
      })
      
      const available = service.isLocalStorageAvailable()
      
      expect(available).toBe(false)
    })

    it('should validate theme values', () => {
      expect(service.isValidTheme('light')).toBe(true)
      expect(service.isValidTheme('dark')).toBe(true)
      expect(service.isValidTheme('auto')).toBe(true)
      expect(service.isValidTheme('invalid')).toBe(false)
      expect(service.isValidTheme(null)).toBe(false)
      expect(service.isValidTheme(undefined)).toBe(false)
    })

    it('should get available themes', () => {
      const themes = service.getAvailableThemes()
      
      expect(themes).toEqual(['light', 'dark', 'auto'])
    })

    it('should get storage info', () => {
      const storedData = { theme: 'dark', version: '1.0' }
      // Mock localStorage availability check
      service.isLocalStorageAvailable = jest.fn().mockReturnValue(true)
      mockLocalStorage.getItem.mockReturnValue(JSON.stringify(storedData))
      
      const info = service.getStorageInfo()
      
      expect(info).toEqual({
        isAvailable: true,
        key: 'govnogit-theme-preference',
        version: '1.0',
        hasData: true,
        data: storedData,
        error: null
      })
    })

    it('should get storage info with error', () => {
      service.isLocalStorageAvailable = jest.fn().mockReturnValue(true)
      mockLocalStorage.getItem.mockReturnValue('invalid json')
      
      const info = service.getStorageInfo()
      
      expect(info.error).toBeTruthy()
    })

    it('should get theme config', () => {
      const config = service.getThemeConfig()
      
      expect(config).toHaveProperty('themes')
      expect(config).toHaveProperty('storage')
      expect(config).toHaveProperty('default')
      expect(config.themes).toHaveProperty('light')
      expect(config.themes).toHaveProperty('dark')
      expect(config.themes).toHaveProperty('auto')
    })
  })

  describe('Cleanup', () => {
    it('should cleanup resources properly', () => {
      global.window.matchMedia = jest.fn(() => mockMatchMedia)
      service.initialize()
      service.watchSystemPreference(jest.fn())
      
      service.destroy()
      
      expect(mockMatchMedia.removeEventListener).toHaveBeenCalled()
      expect(service.systemPreferenceCallbacks.size).toBe(0)
      expect(service.initialized).toBe(false)
    })

    it('should handle cleanup errors gracefully', () => {
      global.window.matchMedia = jest.fn(() => mockMatchMedia)
      service.initialize()
      mockMatchMedia.removeEventListener.mockImplementation(() => {
        throw new Error('Cleanup error')
      })
      
      service.destroy()
      
      expect(console.error).toHaveBeenCalledWith('Error during theme service cleanup:', expect.any(Error))
    })
  })

  describe('Singleton Instance', () => {
    it('should export singleton instance', () => {
      expect(themeService).toBeInstanceOf(ThemeService)
    })

    it('should export ThemeService class', () => {
      expect(ThemeService).toBeDefined()
      expect(typeof ThemeService).toBe('function')
    })
  })
})