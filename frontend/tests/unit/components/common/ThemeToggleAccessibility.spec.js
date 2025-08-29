/**
 * @jest-environment jsdom
 */

import { mount } from '@vue/test-utils'
import { createStore } from 'vuex'
import ThemeToggle from '@/components/common/ThemeToggle.vue'

// Mock the screen reader utilities
jest.mock('@/utils/screen-reader', () => ({
  announceThemeChange: jest.fn(),
  setupThemeToggleKeyboard: jest.fn(() => jest.fn()) // Return cleanup function
}))

describe('ThemeToggle Accessibility', () => {
  let store
  let wrapper

  beforeEach(() => {
    // Create mock store
    store = createStore({
      modules: {
        theme: {
          namespaced: true,
          state: {
            currentTheme: 'light',
            effectiveTheme: 'light',
            systemPreference: 'light',
            isInitialized: true,
            isChanging: false
          },
          getters: {
            currentTheme: (state) => state.currentTheme,
            effectiveTheme: (state) => state.effectiveTheme,
            isDarkTheme: (state) => state.effectiveTheme === 'dark',
            isAutoTheme: (state) => state.currentTheme === 'auto',
            isChanging: (state) => state.isChanging,
            themeConfig: () => ({
              themes: {
                light: { name: 'Light', icon: 'sun' },
                dark: { name: 'Dark', icon: 'moon' },
                auto: { name: 'Auto', icon: 'monitor' }
              }
            })
          },
          actions: {
            toggleTheme: jest.fn()
          }
        }
      }
    })

    // Mock document methods
    Object.defineProperty(document, 'documentElement', {
      value: {
        getAttribute: jest.fn(() => 'light'),
        setAttribute: jest.fn()
      },
      writable: true
    })

    // Mock localStorage
    Object.defineProperty(window, 'localStorage', {
      value: {
        getItem: jest.fn(),
        setItem: jest.fn(),
        removeItem: jest.fn()
      },
      writable: true
    })
  })

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount()
    }
    jest.clearAllMocks()
  })

  describe('ARIA Attributes', () => {
    beforeEach(() => {
      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })
    })

    it('should have proper ARIA attributes on theme toggle button', () => {
      const themeButton = wrapper.find('.theme-toggle')
      
      expect(themeButton.attributes('aria-label')).toBeTruthy()
      expect(themeButton.attributes('aria-pressed')).toBe('false') // Light theme
      expect(themeButton.attributes('role')).toBe('button')
      expect(themeButton.attributes('type')).toBe('button')
    })

    it('should have proper ARIA attributes on high contrast toggle', () => {
      wrapper = mount(ThemeToggle, {
        props: { showHighContrastToggle: true },
        global: {
          plugins: [store]
        }
      })

      const highContrastButton = wrapper.find('.high-contrast-toggle')
      
      expect(highContrastButton.attributes('aria-label')).toBeTruthy()
      expect(highContrastButton.attributes('aria-pressed')).toBe('false')
      expect(highContrastButton.attributes('role')).toBe('button')
      expect(highContrastButton.attributes('type')).toBe('button')
    })

    it('should update aria-pressed when theme changes', async () => {
      // Change to dark theme
      store.state.theme.currentTheme = 'dark'
      store.state.theme.effectiveTheme = 'dark'
      
      await wrapper.vm.$nextTick()
      
      const themeButton = wrapper.find('.theme-toggle')
      expect(themeButton.attributes('aria-pressed')).toBe('true') // Dark theme
    })

    it('should have descriptive aria-label that changes with theme', async () => {
      const themeButton = wrapper.find('.theme-toggle')
      const initialLabel = themeButton.attributes('aria-label')
      
      expect(initialLabel).toContain('Switch to dark theme')
      
      // Change to dark theme
      store.state.theme.currentTheme = 'dark'
      store.state.theme.effectiveTheme = 'dark'
      
      await wrapper.vm.$nextTick()
      
      const updatedLabel = themeButton.attributes('aria-label')
      expect(updatedLabel).toContain('Switch to light theme')
    })
  })

  describe('Keyboard Navigation', () => {
    beforeEach(() => {
      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })
    })

    it('should handle Enter key press', async () => {
      const themeButton = wrapper.find('.theme-toggle')
      
      await themeButton.trigger('keydown', { key: 'Enter' })
      
      expect(store._actions['theme/toggleTheme']).toHaveBeenCalled()
    })

    it('should handle Space key press', async () => {
      const themeButton = wrapper.find('.theme-toggle')
      
      await themeButton.trigger('keydown', { key: ' ' })
      
      expect(store._actions['theme/toggleTheme']).toHaveBeenCalled()
    })

    it('should not trigger on other keys', async () => {
      const themeButton = wrapper.find('.theme-toggle')
      
      await themeButton.trigger('keydown', { key: 'a' })
      
      expect(store._actions['theme/toggleTheme']).not.toHaveBeenCalled()
    })

    it('should handle keyboard navigation for high contrast toggle', async () => {
      wrapper = mount(ThemeToggle, {
        props: { showHighContrastToggle: true },
        global: {
          plugins: [store]
        }
      })

      const highContrastButton = wrapper.find('.high-contrast-toggle')
      
      await highContrastButton.trigger('keydown', { key: 'Enter' })
      
      // Should call the high contrast toggle function
      expect(document.documentElement.setAttribute).toHaveBeenCalled()
    })
  })

  describe('Screen Reader Announcements', () => {
    const { announceThemeChange } = require('@/utils/screen-reader')

    beforeEach(() => {
      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })
    })

    it('should announce theme changes to screen readers', async () => {
      const themeButton = wrapper.find('.theme-toggle')
      
      await themeButton.trigger('click')
      
      // Wait for the timeout in the component
      await new Promise(resolve => setTimeout(resolve, 150))
      
      expect(announceThemeChange).toHaveBeenCalled()
    })

    it('should announce high contrast mode changes', async () => {
      wrapper = mount(ThemeToggle, {
        props: { showHighContrastToggle: true },
        global: {
          plugins: [store]
        }
      })

      const highContrastButton = wrapper.find('.high-contrast-toggle')
      
      await highContrastButton.trigger('click')
      
      expect(announceThemeChange).toHaveBeenCalled()
    })
  })

  describe('Focus Management', () => {
    beforeEach(() => {
      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })
    })

    it('should be focusable', () => {
      const themeButton = wrapper.find('.theme-toggle')
      
      expect(themeButton.attributes('tabindex')).not.toBe('-1')
      expect(themeButton.element.tagName).toBe('BUTTON')
    })

    it('should maintain focus after theme change', async () => {
      const themeButton = wrapper.find('.theme-toggle')
      
      // Focus the button
      themeButton.element.focus()
      expect(document.activeElement).toBe(themeButton.element)
      
      // Trigger theme change
      await themeButton.trigger('click')
      
      // Focus should remain on the button
      expect(document.activeElement).toBe(themeButton.element)
    })

    it('should not be focusable when disabled', async () => {
      // Set changing state to true to disable button
      store.state.theme.isChanging = true
      
      await wrapper.vm.$nextTick()
      
      const themeButton = wrapper.find('.theme-toggle')
      expect(themeButton.attributes('disabled')).toBe('')
    })
  })

  describe('Screen Reader Only Content', () => {
    beforeEach(() => {
      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })
    })

    it('should include screen reader only text', () => {
      const srOnlyText = wrapper.find('.sr-only')
      
      expect(srOnlyText.exists()).toBe(true)
      expect(srOnlyText.text()).toBeTruthy()
    })

    it('should update screen reader text based on theme state', async () => {
      const srOnlyText = wrapper.find('.sr-only')
      const initialText = srOnlyText.text()
      
      // Change theme state
      store.state.theme.isChanging = true
      await wrapper.vm.$nextTick()
      
      const updatedText = wrapper.find('.sr-only').text()
      expect(updatedText).not.toBe(initialText)
    })
  })

  describe('High Contrast Mode Support', () => {
    beforeEach(() => {
      wrapper = mount(ThemeToggle, {
        props: { showHighContrastToggle: true },
        global: {
          plugins: [store]
        }
      })
    })

    it('should detect high contrast mode correctly', () => {
      // Mock high contrast theme
      document.documentElement.getAttribute.mockReturnValue('high-contrast')
      
      // Re-mount to trigger computed property recalculation
      wrapper.unmount()
      wrapper = mount(ThemeToggle, {
        props: { showHighContrastToggle: true },
        global: {
          plugins: [store]
        }
      })

      const highContrastButton = wrapper.find('.high-contrast-toggle')
      expect(highContrastButton.attributes('aria-pressed')).toBe('true')
    })

    it('should toggle high contrast mode correctly', async () => {
      const highContrastButton = wrapper.find('.high-contrast-toggle')
      
      await highContrastButton.trigger('click')
      
      expect(document.documentElement.setAttribute).toHaveBeenCalledWith(
        'data-theme',
        expect.stringMatching(/high-contrast/)
      )
    })

    it('should restore previous theme when disabling high contrast', async () => {
      // Set up high contrast mode
      document.documentElement.getAttribute.mockReturnValue('high-contrast')
      window.localStorage.getItem.mockReturnValue('dark')
      
      const highContrastButton = wrapper.find('.high-contrast-toggle')
      
      await highContrastButton.trigger('click')
      
      expect(document.documentElement.setAttribute).toHaveBeenCalledWith('data-theme', 'dark')
      expect(window.localStorage.removeItem).toHaveBeenCalledWith('govnogit-theme-before-high-contrast')
    })
  })

  describe('Loading States', () => {
    beforeEach(() => {
      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })
    })

    it('should indicate loading state to screen readers', async () => {
      store.state.theme.isChanging = true
      
      await wrapper.vm.$nextTick()
      
      const themeButton = wrapper.find('.theme-toggle')
      expect(themeButton.attributes('aria-label')).toContain('Changing theme')
    })

    it('should disable interaction during loading', async () => {
      store.state.theme.isChanging = true
      
      await wrapper.vm.$nextTick()
      
      const themeButton = wrapper.find('.theme-toggle')
      expect(themeButton.attributes('disabled')).toBe('')
      expect(themeButton.classes()).toContain('theme-toggle--loading')
    })
  })

  describe('Integration with Accessibility Utils', () => {
    const { setupThemeToggleKeyboard } = require('@/utils/screen-reader')

    beforeEach(() => {
      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })
    })

    it('should set up keyboard navigation on mount', () => {
      expect(setupThemeToggleKeyboard).toHaveBeenCalled()
    })

    it('should clean up keyboard navigation on unmount', () => {
      const cleanupFn = jest.fn()
      setupThemeToggleKeyboard.mockReturnValue(cleanupFn)
      
      // Re-mount to trigger setup
      wrapper.unmount()
      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })
      
      // Unmount to trigger cleanup
      wrapper.unmount()
      
      expect(cleanupFn).toHaveBeenCalled()
    })
  })

  describe('Error Handling', () => {
    beforeEach(() => {
      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })
    })

    it('should handle theme toggle errors gracefully', async () => {
      // Mock store action to throw error
      store._actions['theme/toggleTheme'] = [jest.fn().mockRejectedValue(new Error('Theme error'))]
      
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {})
      
      const themeButton = wrapper.find('.theme-toggle')
      await themeButton.trigger('click')
      
      expect(consoleSpy).toHaveBeenCalledWith('Failed to toggle theme:', expect.any(Error))
      
      consoleSpy.mockRestore()
    })

    it('should handle missing DOM elements gracefully', () => {
      // Mock querySelector to return null
      const originalQuerySelector = document.querySelector
      document.querySelector = jest.fn(() => null)
      
      expect(() => {
        mount(ThemeToggle, {
          global: {
            plugins: [store]
          }
        })
      }).not.toThrow()
      
      document.querySelector = originalQuerySelector
    })
  })
});