/**
 * useTheme Composable Tests
 * Comprehensive tests for theme management composable functionality
 */

import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useStore } from 'vuex'
import useTheme, { useThemeState, useThemeToggle, useGlobalTheme } from '@/composables/useTheme'
import themeService from '@/services/theme'

// Mock Vue composition API
jest.mock('vue', () => ({
  ref: jest.fn((val) => ({ value: val })),
  computed: jest.fn((fn) => ({ value: fn() })),
  watch: jest.fn(() => () => {}),
  onMounted: jest.fn(),
  onUnmounted: jest.fn()
}))

// Mock Vuex
const mockStore = {
  getters: {
    'theme/currentTheme': 'auto',
    'theme/systemPreference': 'light',
    'theme/effectiveTheme': 'light',
    'theme/isInitialized': true,
    'theme/isChanging': false,
    'theme/hasError': false,
    'theme/error': null,
    'theme/isDarkTheme': false,
    'theme/isLightTheme': true,
    'theme/isAutoTheme': true,
    'theme/hasManualOverride': false,
    'theme/themeConfig': {
      themes: {
        light: { name: 'Light', icon: 'sun' },
        dark: { name: 'Dark', icon: 'moon' },
        auto: { name: 'Auto', icon: 'monitor' }
      }
    },
    'theme/availableThemes': ['light', 'dark', 'auto']
  },
  dispatch: jest.fn().mockResolvedValue({ success: true })
}

jest.mock('vuex', () => ({
  useStore: jest.fn(() => mockStore)
}))

// Mock theme service
jest.mock('@/services/theme', () => ({
  watchSystemPreference: jest.fn().mockReturnValue(() => {}),
  getThemeConfig: jest.fn().mockReturnValue({
    themes: {
      light: { name: 'Light', icon: 'sun' },
      dark: { name: 'Dark', icon: 'moon' },
      auto: { name: 'Auto', icon: 'monitor' }
    }
  }),
  getAvailableThemes: jest.fn().mockReturnValue(['light', 'dark', 'auto'])
}))

describe('useTheme Composable', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    
    // Reset computed mock to return actual values
    computed.mockImplementation((fn) => ({ value: fn() }))
    
    // Mock DOM
    global.window = {
      dispatchEvent: jest.fn()
    }

    // Mock console
    global.console = {
      ...console,
      error: jest.fn()
    }
  })

  describe('Basic Functionality', () => {
    it('should return theme composable interface', () => {
      const theme = useTheme()
      
      expect(theme).toHaveProperty('currentTheme')
      expect(theme).toHaveProperty('effectiveTheme')
      expect(theme).toHaveProperty('isInitialized')
      expect(theme).toHaveProperty('initializeTheme')
      expect(theme).toHaveProperty('setTheme')
      expect(theme).toHaveProperty('toggleTheme')
      expect(theme).toHaveProperty('resetTheme')
      expect(theme).toHaveProperty('onThemeChange')
    })

    it('should provide reactive state from store', () => {
      const theme = useTheme()
      
      expect(theme.currentTheme.value).toBe('auto')
      expect(theme.effectiveTheme.value).toBe('light')
      expect(theme.isInitialized.value).toBe(true)
      expect(theme.isDarkTheme.value).toBe(false)
      expect(theme.isLightTheme.value).toBe(true)
      expect(theme.isAutoTheme.value).toBe(true)
    })

    it('should provide computed helpers', () => {
      const theme = useTheme()
      
      expect(theme.getThemeIcon.value).toBe('monitor')
      expect(theme.getThemeName.value).toBe('Auto')
      expect(theme.getNextTheme.value).toBe('dark')
      expect(theme.getThemeClass.value).toBe('theme-light')
    })
  })

  describe('Theme Actions', () => {
    it('should initialize theme', async () => {
      const theme = useTheme()
      
      const result = await theme.initializeTheme()
      
      expect(mockStore.dispatch).toHaveBeenCalledWith('theme/initializeTheme')
      expect(result.success).toBe(true)
    })

    it('should handle initialization errors', async () => {
      mockStore.dispatch.mockRejectedValueOnce(new Error('Init error'))
      const theme = useTheme()
      
      const result = await theme.initializeTheme()
      
      expect(result.success).toBe(false)
      expect(result.error).toBe('Init error')
      expect(console.error).toHaveBeenCalledWith('Failed to initialize theme:', expect.any(Error))
    })

    it('should set theme', async () => {
      const theme = useTheme()
      
      const result = await theme.setTheme('dark')
      
      expect(mockStore.dispatch).toHaveBeenCalledWith('theme/setTheme', 'dark')
      expect(result.success).toBe(true)
    })

    it('should handle set theme errors', async () => {
      mockStore.dispatch.mockRejectedValueOnce(new Error('Set error'))
      const theme = useTheme()
      
      const result = await theme.setTheme('dark')
      
      expect(result.success).toBe(false)
      expect(result.error).toBe('Set error')
    })

    it('should toggle theme', async () => {
      const theme = useTheme()
      
      const result = await theme.toggleTheme()
      
      expect(mockStore.dispatch).toHaveBeenCalledWith('theme/toggleTheme')
      expect(result.success).toBe(true)
    })

    it('should reset theme', async () => {
      const theme = useTheme()
      
      const result = await theme.resetTheme()
      
      expect(mockStore.dispatch).toHaveBeenCalledWith('theme/setTheme', 'auto')
      expect(result.success).toBe(true)
    })

    it('should clear error', () => {
      const theme = useTheme()
      
      theme.clearError()
      
      expect(mockStore.dispatch).toHaveBeenCalledWith('theme/clearError')
    })
  })

  describe('Event Handling', () => {
    it('should register theme change listener', () => {
      const theme = useTheme()
      const callback = jest.fn()
      
      const unsubscribe = theme.onThemeChange(callback)
      
      expect(typeof unsubscribe).toBe('function')
    })

    it('should throw error for invalid callback', () => {
      const theme = useTheme()
      
      expect(() => {
        theme.onThemeChange('not-a-function')
      }).toThrow('Theme change callback must be a function')
    })

    it('should unsubscribe theme change listener', () => {
      const theme = useTheme()
      const callback = jest.fn()
      
      const unsubscribe = theme.onThemeChange(callback)
      unsubscribe()
      
      // Should not throw or cause issues
      expect(typeof unsubscribe).toBe('function')
    })

    it('should emit theme change events', async () => {
      const theme = useTheme()
      const callback = jest.fn()
      theme.onThemeChange(callback)
      
      await theme.setTheme('dark')
      
      // Check if DOM event was dispatched
      expect(window.dispatchEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'vue-theme-changed'
        })
      )
    })

    it('should handle callback errors gracefully', () => {
      const theme = useTheme()
      const callback = jest.fn().mockImplementation(() => {
        throw new Error('Callback error')
      })
      theme.onThemeChange(callback)
      
      // Simulate theme change
      theme.emitThemeChange('dark', 'dark')
      
      expect(console.error).toHaveBeenCalledWith('Error in theme change callback:', expect.any(Error))
    })
  })

  describe('Utilities', () => {
    it('should check theme availability', () => {
      const theme = useTheme()
      
      expect(theme.isThemeAvailable('light')).toBe(true)
      expect(theme.isThemeAvailable('dark')).toBe(true)
      expect(theme.isThemeAvailable('auto')).toBe(true)
      expect(theme.isThemeAvailable('invalid')).toBe(false)
    })

    it('should cleanup resources', () => {
      const theme = useTheme()
      
      theme.cleanup()
      
      // Should not throw errors
      expect(typeof theme.cleanup).toBe('function')
    })
  })

  describe('Configuration Options', () => {
    it('should respect autoInit option', () => {
      useTheme({ autoInit: false })
      
      // onMounted should still be called but with different behavior
      expect(onMounted).toHaveBeenCalled()
    })

    it('should respect watchSystem option', async () => {
      const theme = useTheme({ watchSystem: false })
      
      await theme.initializeTheme()
      
      // Should still initialize but may not set up system watching
      expect(mockStore.dispatch).toHaveBeenCalledWith('theme/initializeTheme')
    })
  })

  describe('Lifecycle Hooks', () => {
    it('should set up onMounted hook', () => {
      useTheme()
      
      expect(onMounted).toHaveBeenCalled()
    })

    it('should set up onUnmounted hook', () => {
      useTheme()
      
      expect(onUnmounted).toHaveBeenCalled()
    })

    it('should auto-initialize on mount when not initialized', () => {
      mockStore.getters['theme/isInitialized'] = false
      
      useTheme({ autoInit: true })
      
      // Simulate onMounted callback
      const mountedCallback = onMounted.mock.calls[0][0]
      mountedCallback()
      
      expect(mockStore.dispatch).toHaveBeenCalledWith('theme/initializeTheme')
    })

    it('should cleanup on unmount', () => {
      useTheme()
      
      // Simulate onUnmounted callback
      const unmountedCallback = onUnmounted.mock.calls[0][0]
      unmountedCallback()
      
      // Should not throw errors
      expect(typeof unmountedCallback).toBe('function')
    })
  })

  describe('Watch Effects', () => {
    it('should watch effective theme changes', () => {
      useTheme()
      
      expect(watch).toHaveBeenCalled()
      
      // Get the watch callback
      const watchCallback = watch.mock.calls[0][1]
      expect(typeof watchCallback).toBe('function')
    })

    it('should emit events on effective theme change', () => {
      const theme = useTheme()
      
      // Simulate watch callback
      const watchCallback = watch.mock.calls[0][1]
      watchCallback('dark', 'light')
      
      expect(window.dispatchEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'vue-theme-changed'
        })
      )
    })
  })
})

describe('useThemeState', () => {
  it('should provide read-only theme state', () => {
    const themeState = useThemeState()
    
    expect(themeState).toHaveProperty('currentTheme')
    expect(themeState).toHaveProperty('effectiveTheme')
    expect(themeState).toHaveProperty('isDarkTheme')
    expect(themeState).toHaveProperty('isLightTheme')
    expect(themeState).toHaveProperty('isAutoTheme')
    expect(themeState).toHaveProperty('isInitialized')
    
    // Should not have action methods
    expect(themeState).not.toHaveProperty('setTheme')
    expect(themeState).not.toHaveProperty('toggleTheme')
  })
})

describe('useThemeToggle', () => {
  it('should provide toggle-specific interface', () => {
    const themeToggle = useThemeToggle()
    
    expect(themeToggle).toHaveProperty('effectiveTheme')
    expect(themeToggle).toHaveProperty('isChanging')
    expect(themeToggle).toHaveProperty('toggle')
    
    expect(typeof themeToggle.toggle).toBe('function')
  })

  it('should toggle theme', async () => {
    const themeToggle = useThemeToggle()
    
    await themeToggle.toggle()
    
    expect(mockStore.dispatch).toHaveBeenCalledWith('theme/toggleTheme')
  })
})

describe('useGlobalTheme', () => {
  it('should provide singleton theme instance', () => {
    const theme1 = useGlobalTheme()
    const theme2 = useGlobalTheme()
    
    // Should return the same instance
    expect(theme1).toBe(theme2)
  })

  it('should initialize with default options', () => {
    const globalTheme = useGlobalTheme()
    
    expect(globalTheme).toHaveProperty('currentTheme')
    expect(globalTheme).toHaveProperty('initializeTheme')
    expect(globalTheme).toHaveProperty('setTheme')
  })
})
