/**
 * Theme Switching Integration Tests
 * Tests complete theme switching workflow, persistence, and system preference detection
 */

import { createApp } from 'vue'
import { createStore } from 'vuex'
import { mount } from '@vue/test-utils'
import themeModule from '@/store/modules/theme'
import useTheme from '@/composables/useTheme'
import ThemeToggle from '@/components/common/ThemeToggle.vue'

// Mock theme service with realistic behavior
const createMockThemeService = () => {
  let storedTheme = null
  let systemPreference = 'light'
  let callbacks = new Set()

  return {
    initializeTheme: jest.fn(() => ({
      currentTheme: storedTheme || 'auto',
      systemPreference,
      effectiveTheme: storedTheme === 'auto' || !storedTheme ? systemPreference : storedTheme,
      isStored: !!storedTheme
    })),
    
    setStoredTheme: jest.fn((theme) => {
      storedTheme = theme
      return true
    }),
    
    getStoredTheme: jest.fn(() => storedTheme),
    
    getEffectiveTheme: jest.fn((theme) => {
      if (theme === 'auto' || !theme) {
        return systemPreference
      }
      return theme
    }),
    
    getSystemPreference: jest.fn(() => systemPreference),
    
    watchSystemPreference: jest.fn((callback) => {
      callbacks.add(callback)
      // Call immediately with current preference
      callback(systemPreference)
      
      return () => callbacks.delete(callback)
    }),
    
    getThemeConfig: jest.fn(() => ({
      themes: {
        light: { name: 'Light', icon: 'sun' },
        dark: { name: 'Dark', icon: 'moon' },
        auto: { name: 'Auto', icon: 'monitor' }
      }
    })),
    
    getAvailableThemes: jest.fn(() => ['light', 'dark', 'auto']),
    
    // Test helpers
    _setSystemPreference: (preference) => {
      systemPreference = preference
      callbacks.forEach(callback => callback(preference))
    },
    
    _clearStorage: () => {
      storedTheme = null
    },
    
    _getCallbacks: () => callbacks
  }
}

jest.mock('@/services/theme', () => createMockThemeService())

describe('Theme Switching Integration Tests', () => {
  let store
  let mockThemeService
  let mockLocalStorage
  let mockMatchMedia

  beforeEach(() => {
    // Get fresh mock service
    mockThemeService = require('@/services/theme')
    
    // Create store with theme module
    store = createStore({
      modules: {
        theme: themeModule
      }
    })

    // Mock DOM elements
    global.document = {
      documentElement: {
        classList: {
          add: jest.fn(),
          remove: jest.fn()
        },
        setAttribute: jest.fn(),
        removeAttribute: jest.fn()
      }
    }

    // Mock localStorage
    mockLocalStorage = {
      getItem: jest.fn(() => null),
      setItem: jest.fn(),
      removeItem: jest.fn()
    }
    
    Object.defineProperty(global, 'localStorage', {
      value: mockLocalStorage,
      writable: true
    })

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

    // Mock console
    global.console = {
      ...console,
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn()
    }

    // Clear service state
    mockThemeService._clearStorage()
    jest.clearAllMocks()
  })

  describe('Complete Theme Switching Workflow', () => {
    it('should handle full theme initialization and switching cycle', async () => {
      // 1. Initialize theme system
      const result = await store.dispatch('theme/initializeTheme')
      
      expect(result.success).toBe(true)
      expect(store.state.theme.isInitialized).toBe(true)
      expect(store.state.theme.currentTheme).toBe('auto')
      expect(store.state.theme.effectiveTheme).toBe('light')
      
      // 2. Switch to dark theme
      await store.dispatch('theme/setTheme', 'dark')
      
      expect(store.state.theme.currentTheme).toBe('dark')
      expect(store.state.theme.effectiveTheme).toBe('dark')
      expect(mockThemeService.setStoredTheme).toHaveBeenCalledWith('dark')
      
      // 3. Toggle theme (should go to light)
      await store.dispatch('theme/toggleTheme')
      
      expect(store.state.theme.currentTheme).toBe('light')
      expect(store.state.theme.effectiveTheme).toBe('light')
      
      // 4. Reset to auto
      await store.dispatch('theme/resetTheme')
      
      expect(store.state.theme.currentTheme).toBe('auto')
      expect(store.state.theme.effectiveTheme).toBe('light') // follows system
    })

    it('should apply theme changes to DOM correctly', async () => {
      await store.dispatch('theme/initializeTheme')
      
      // Switch to dark theme
      await store.dispatch('theme/setTheme', 'dark')
      
      expect(document.documentElement.classList.remove).toHaveBeenCalledWith('theme-light', 'theme-dark')
      expect(document.documentElement.classList.add).toHaveBeenCalledWith('theme-dark')
      expect(document.documentElement.setAttribute).toHaveBeenCalledWith('data-theme', 'dark')
      
      // Switch to light theme
      await store.dispatch('theme/setTheme', 'light')
      
      expect(document.documentElement.classList.add).toHaveBeenCalledWith('theme-light')
      expect(document.documentElement.setAttribute).toHaveBeenCalledWith('data-theme', 'light')
    })

    it('should emit theme change events', async () => {
      await store.dispatch('theme/initializeTheme')
      
      await store.dispatch('theme/setTheme', 'dark')
      
      expect(window.dispatchEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'theme-changed',
          detail: { theme: 'dark' }
        })
      )
    })
  })

  describe('Theme Persistence Across Page Reloads', () => {
    it('should restore stored theme preference on initialization', async () => {
      // Simulate stored theme
      mockThemeService.setStoredTheme('dark')
      
      // Initialize theme system (simulating page reload)
      await store.dispatch('theme/initializeTheme')
      
      expect(store.state.theme.currentTheme).toBe('dark')
      expect(store.state.theme.effectiveTheme).toBe('dark')
    })

    it('should handle missing stored theme gracefully', async () => {
      // No stored theme (fresh user)
      await store.dispatch('theme/initializeTheme')
      
      expect(store.state.theme.currentTheme).toBe('auto')
      expect(store.state.theme.effectiveTheme).toBe('light') // follows system
    })

    it('should persist theme changes to storage', async () => {
      await store.dispatch('theme/initializeTheme')
      
      await store.dispatch('theme/setTheme', 'dark')
      
      expect(mockThemeService.setStoredTheme).toHaveBeenCalledWith('dark')
      
      // Verify theme is stored
      expect(mockThemeService.getStoredTheme()).toBe('dark')
    })

    it('should maintain theme consistency across multiple operations', async () => {
      await store.dispatch('theme/initializeTheme')
      
      // Perform multiple theme changes
      await store.dispatch('theme/setTheme', 'dark')
      await store.dispatch('theme/setTheme', 'light')
      await store.dispatch('theme/setTheme', 'auto')
      
      // Final state should be consistent
      expect(store.state.theme.currentTheme).toBe('auto')
      expect(store.state.theme.effectiveTheme).toBe('light')
      expect(mockThemeService.getStoredTheme()).toBe('auto')
    })
  })

  describe('System Preference Detection and Response', () => {
    it('should detect initial system preference', async () => {
      // Set system to dark mode
      mockThemeService._setSystemPreference('dark')
      
      await store.dispatch('theme/initializeTheme')
      
      expect(store.state.theme.systemPreference).toBe('dark')
      expect(store.state.theme.effectiveTheme).toBe('dark') // auto follows system
    })

    it('should respond to system preference changes in auto mode', async () => {
      await store.dispatch('theme/initializeTheme')
      
      // Ensure we're in auto mode
      expect(store.state.theme.currentTheme).toBe('auto')
      expect(store.state.theme.effectiveTheme).toBe('light')
      
      // System changes to dark
      mockThemeService._setSystemPreference('dark')
      
      // Should update effective theme
      expect(store.state.theme.systemPreference).toBe('dark')
      expect(store.state.theme.effectiveTheme).toBe('dark')
    })

    it('should not change theme when user has manual override', async () => {
      await store.dispatch('theme/initializeTheme')
      
      // Set manual theme
      await store.dispatch('theme/setTheme', 'light')
      
      // System changes to dark
      mockThemeService._setSystemPreference('dark')
      
      // Should not affect user's manual choice
      expect(store.state.theme.currentTheme).toBe('light')
      expect(store.state.theme.effectiveTheme).toBe('light')
      expect(store.state.theme.systemPreference).toBe('dark')
    })

    it('should handle system preference changes with proper event dispatch', async () => {
      await store.dispatch('theme/initializeTheme')
      
      mockThemeService._setSystemPreference('dark')
      
      expect(window.dispatchEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'theme-system-preference-updated'
        })
      )
    })

    it('should watch system preference changes continuously', async () => {
      await store.dispatch('theme/initializeTheme')
      
      // Verify watcher is set up
      expect(mockThemeService.watchSystemPreference).toHaveBeenCalled()
      expect(mockThemeService._getCallbacks().size).toBeGreaterThan(0)
      
      // Multiple system changes
      mockThemeService._setSystemPreference('dark')
      mockThemeService._setSystemPreference('light')
      mockThemeService._setSystemPreference('dark')
      
      // Should respond to all changes
      expect(store.state.theme.systemPreference).toBe('dark')
    })
  })

  describe('Component Integration', () => {
    it('should integrate with useTheme composable', async () => {
      // Create a test component that uses the theme composable
      const TestComponent = {
        template: '<div>{{ effectiveTheme }}</div>',
        setup() {
          const theme = useTheme({ autoInit: false })
          return {
            effectiveTheme: theme.effectiveTheme
          }
        }
      }

      const wrapper = mount(TestComponent, {
        global: {
          plugins: [store]
        }
      })

      // Initialize theme
      await store.dispatch('theme/initializeTheme')
      await wrapper.vm.$nextTick()

      expect(wrapper.text()).toBe('light')

      // Change theme
      await store.dispatch('theme/setTheme', 'dark')
      await wrapper.vm.$nextTick()

      expect(wrapper.text()).toBe('dark')
    })

    it('should work with ThemeToggle component', async () => {
      const wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })

      // Initialize theme
      await store.dispatch('theme/initializeTheme')
      await wrapper.vm.$nextTick()

      // Find and click toggle button
      const button = wrapper.find('button')
      expect(button.exists()).toBe(true)

      await button.trigger('click')
      await wrapper.vm.$nextTick()

      // Should have toggled theme
      expect(store.state.theme.effectiveTheme).toBe('dark')
    })
  })

  describe('Error Handling and Edge Cases', () => {
    it('should handle theme service errors gracefully', async () => {
      // Mock service to throw error
      mockThemeService.initializeTheme.mockRejectedValueOnce(new Error('Service error'))
      
      const result = await store.dispatch('theme/initializeTheme')
      
      expect(result.success).toBe(false)
      expect(result.error).toBe('Failed to initialize theme system')
      expect(store.state.theme.error).toBeTruthy()
    })

    it('should handle storage failures gracefully', async () => {
      await store.dispatch('theme/initializeTheme')
      
      // Mock storage failure
      mockThemeService.setStoredTheme.mockReturnValueOnce(false)
      
      const result = await store.dispatch('theme/setTheme', 'dark')
      
      // Should still succeed but warn about storage
      expect(result.success).toBe(true)
      expect(console.warn).toHaveBeenCalledWith('Failed to store theme preference, continuing anyway')
    })

    it('should handle invalid theme values', async () => {
      await store.dispatch('theme/initializeTheme')
      
      const result = await store.dispatch('theme/setTheme', 'invalid-theme')
      
      expect(result.success).toBe(false)
      expect(result.error).toContain('Invalid theme')
    })

    it('should handle DOM manipulation errors', async () => {
      await store.dispatch('theme/initializeTheme')
      
      // Mock DOM error
      document.documentElement.classList.add.mockImplementationOnce(() => {
        throw new Error('DOM error')
      })
      
      await store.dispatch('theme/setTheme', 'dark')
      
      expect(store.state.theme.error).toBe('Failed to apply theme to DOM')
    })

    it('should handle rapid theme changes', async () => {
      await store.dispatch('theme/initializeTheme')
      
      // Rapid theme changes
      const promises = [
        store.dispatch('theme/setTheme', 'dark'),
        store.dispatch('theme/setTheme', 'light'),
        store.dispatch('theme/setTheme', 'auto'),
        store.dispatch('theme/toggleTheme')
      ]
      
      await Promise.all(promises)
      
      // Should end in a consistent state
      expect(store.state.theme.isChanging).toBe(false)
      expect(store.state.theme.currentTheme).toBeDefined()
      expect(store.state.theme.effectiveTheme).toBeDefined()
    })
  })

  describe('Performance and Memory', () => {
    it('should not leak memory with multiple theme changes', async () => {
      await store.dispatch('theme/initializeTheme')
      
      // Perform many theme changes
      for (let i = 0; i < 100; i++) {
        await store.dispatch('theme/setTheme', i % 2 === 0 ? 'dark' : 'light')
      }
      
      // Should still be responsive
      expect(store.state.theme.isChanging).toBe(false)
      expect(mockThemeService._getCallbacks().size).toBeLessThanOrEqual(1)
    })

    it('should cleanup watchers properly', async () => {
      await store.dispatch('theme/initializeTheme')
      
      const initialCallbacks = mockThemeService._getCallbacks().size
      
      // Create and destroy multiple watchers
      const unsubscribes = []
      for (let i = 0; i < 5; i++) {
        const unsubscribe = mockThemeService.watchSystemPreference(() => {})
        unsubscribes.push(unsubscribe)
      }
      
      expect(mockThemeService._getCallbacks().size).toBe(initialCallbacks + 5)
      
      // Cleanup
      unsubscribes.forEach(unsub => unsub())
      
      expect(mockThemeService._getCallbacks().size).toBe(initialCallbacks)
    })

    it('should handle concurrent initialization attempts', async () => {
      // Multiple concurrent initializations
      const promises = [
        store.dispatch('theme/initializeTheme'),
        store.dispatch('theme/initializeTheme'),
        store.dispatch('theme/initializeTheme')
      ]
      
      const results = await Promise.all(promises)
      
      // All should succeed
      results.forEach(result => {
        expect(result.success).toBe(true)
      })
      
      // Should only be initialized once
      expect(store.state.theme.isInitialized).toBe(true)
    })
  })

  describe('Accessibility and User Experience', () => {
    it('should maintain theme consistency during navigation', async () => {
      await store.dispatch('theme/initializeTheme')
      await store.dispatch('theme/setTheme', 'dark')
      
      // Simulate navigation (component unmount/mount)
      const TestComponent = {
        template: '<div>{{ theme }}</div>',
        setup() {
          const { effectiveTheme } = useTheme({ autoInit: false })
          return { theme: effectiveTheme }
        }
      }
      
      const wrapper1 = mount(TestComponent, { global: { plugins: [store] } })
      await wrapper1.vm.$nextTick()
      expect(wrapper1.text()).toBe('dark')
      
      wrapper1.unmount()
      
      const wrapper2 = mount(TestComponent, { global: { plugins: [store] } })
      await wrapper2.vm.$nextTick()
      expect(wrapper2.text()).toBe('dark')
    })

    it('should provide immediate visual feedback', async () => {
      await store.dispatch('theme/initializeTheme')
      
      // Theme change should be immediate
      const startTime = Date.now()
      await store.dispatch('theme/setTheme', 'dark')
      const endTime = Date.now()
      
      expect(endTime - startTime).toBeLessThan(100) // Should be very fast
      expect(document.documentElement.classList.add).toHaveBeenCalledWith('theme-dark')
    })

    it('should handle theme changes during loading states', async () => {
      // Start initialization
      const initPromise = store.dispatch('theme/initializeTheme')
      
      // Try to change theme while initializing
      const setPromise = store.dispatch('theme/setTheme', 'dark')
      
      await Promise.all([initPromise, setPromise])
      
      // Should end in consistent state
      expect(store.state.theme.isInitialized).toBe(true)
      expect(store.state.theme.isChanging).toBe(false)
    })
  })
})