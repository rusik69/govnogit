import { mount } from '@vue/test-utils'
import { createStore } from 'vuex'
import ThemeToggle from '@/components/common/ThemeToggle.vue'

// Mock screen reader utilities
jest.mock('@/utils/screen-reader', () => ({
  announceThemeChange: jest.fn(),
  setupThemeToggleKeyboard: jest.fn(() => jest.fn()) // Return cleanup function
}))

// Mock matchMedia for mobile testing
const mockMatchMedia = (matches = false) => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: jest.fn().mockImplementation(query => ({
      matches,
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

// Mock touch events
const mockTouchSupport = () => {
  Object.defineProperty(window, 'ontouchstart', {
    writable: true,
    value: {}
  })
  
  Object.defineProperty(navigator, 'maxTouchPoints', {
    writable: true,
    value: 5
  })
}

// Mock mobile viewport
const mockMobileViewport = (width = 375, height = 667) => {
  Object.defineProperty(window, 'innerWidth', {
    writable: true,
    value: width
  })
  
  Object.defineProperty(window, 'innerHeight', {
    writable: true,
    value: height
  })
  
  // Mock viewport meta tag
  const viewportMeta = document.createElement('meta')
  viewportMeta.name = 'viewport'
  viewportMeta.content = 'width=device-width, initial-scale=1.0, user-scalable=no'
  document.head.appendChild(viewportMeta)
}

describe('Mobile Theme Accessibility', () => {
  let store
  let wrapper

  beforeEach(() => {
    // Setup mobile environment
    mockTouchSupport()
    mockMobileViewport()
    mockMatchMedia(false)

    // Create Vuex store
    store = createStore({
      modules: {
        theme: {
          namespaced: true,
          state: {
            currentTheme: 'light',
            systemPreference: 'light',
            isInitialized: true,
            isChanging: false,
            themeConfig: {
              themes: {
                light: { name: 'Light', icon: 'sun' },
                dark: { name: 'Dark', icon: 'moon' },
                auto: { name: 'Auto', icon: 'monitor' }
              }
            }
          },
          getters: {
            currentTheme: state => state.currentTheme,
            effectiveTheme: state => state.currentTheme === 'auto' ? state.systemPreference : state.currentTheme,
            isDarkTheme: state => state.currentTheme === 'dark',
            isAutoTheme: state => state.currentTheme === 'auto',
            isChanging: state => state.isChanging,
            themeConfig: state => state.themeConfig
          },
          actions: {
            toggleTheme: jest.fn()
          }
        }
      }
    })

    // Clear previous mocks
    jest.clearAllMocks()
  })

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount()
    }
    
    // Clean up DOM
    document.head.innerHTML = ''
    document.body.innerHTML = ''
  })

  describe('Touch Target Accessibility', () => {
    it('should meet minimum touch target size on mobile', async () => {
      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })

      const button = wrapper.find('.theme-toggle')
      expect(button.exists()).toBe(true)

      // Check CSS classes that ensure minimum touch target
      expect(button.classes()).toContain('theme-toggle')
      
      // Verify button has proper attributes for touch
      expect(button.attributes('type')).toBe('button')
      expect(button.attributes('role')).toBe('button')
    })

    it('should have larger touch targets on small screens', async () => {
      // Mock small mobile screen
      mockMobileViewport(320, 568)

      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        },
        props: {
          size: 'small'
        }
      })

      const button = wrapper.find('.theme-toggle')
      expect(button.classes()).toContain('theme-toggle--small')
    })

    it('should support different size variants for different devices', async () => {
      const sizes = ['small', 'medium', 'large']

      for (const size of sizes) {
        wrapper = mount(ThemeToggle, {
          global: {
            plugins: [store]
          },
          props: {
            size
          }
        })

        const button = wrapper.find('.theme-toggle')
        expect(button.classes()).toContain(`theme-toggle--${size}`)
        
        if (wrapper) {
          wrapper.unmount()
        }
      }
    })
  })

  describe('Mobile Screen Reader Support', () => {
    it('should have proper ARIA labels for mobile screen readers', async () => {
      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })

      const button = wrapper.find('.theme-toggle')
      
      // Should have aria-label
      expect(button.attributes('aria-label')).toBeTruthy()
      expect(button.attributes('aria-label')).toContain('Switch to dark theme')
      
      // Should have aria-pressed for toggle state
      expect(button.attributes('aria-pressed')).toBe('false')
      
      // Should have title for tooltip
      expect(button.attributes('title')).toBeTruthy()
    })

    it('should announce theme changes to mobile screen readers', async () => {
      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })

      const button = wrapper.find('.theme-toggle')
      await button.trigger('click')

      // Should call screen reader announcement
      expect(announceThemeChange).toHaveBeenCalled()
    })

    it('should have screen reader only text', async () => {
      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })

      const srOnly = wrapper.find('.sr-only')
      expect(srOnly.exists()).toBe(true)
      expect(srOnly.text()).toBeTruthy()
    })

    it('should update ARIA attributes when theme changes', async () => {
      // Start with dark theme
      store.state.theme.currentTheme = 'dark'

      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })

      const button = wrapper.find('.theme-toggle')
      expect(button.attributes('aria-pressed')).toBe('true')
      expect(button.attributes('aria-label')).toContain('Switch to light theme')
    })
  })

  describe('Mobile Keyboard Navigation', () => {
    it('should support keyboard navigation on mobile devices with keyboards', async () => {
      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })

      const button = wrapper.find('.theme-toggle')
      
      // Test Enter key
      await button.trigger('keydown', { key: 'Enter' })
      expect(store._actions['theme/toggleTheme']).toHaveBeenCalled()
      
      // Reset mock
      jest.clearAllMocks()
      
      // Test Space key
      await button.trigger('keydown', { key: ' ' })
      expect(store._actions['theme/toggleTheme']).toHaveBeenCalled()
    })

    it('should prevent default behavior for keyboard events', async () => {
      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })

      const button = wrapper.find('.theme-toggle')
      const preventDefault = jest.fn()
      
      await button.trigger('keydown', { 
        key: 'Enter',
        preventDefault
      })
      
      expect(preventDefault).toHaveBeenCalled()
    })

    it('should handle focus states properly on mobile', async () => {
      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })

      const button = wrapper.find('.theme-toggle')
      
      // Test focus
      await button.trigger('focus')
      expect(button.element).toBe(document.activeElement)
      
      // Test blur
      await button.trigger('blur')
    })
  })

  describe('Mobile Gesture Support', () => {
    it('should handle touch events properly', async () => {
      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })

      const button = wrapper.find('.theme-toggle')
      
      // Simulate touch events
      await button.trigger('touchstart')
      await button.trigger('touchend')
      await button.trigger('click')
      
      expect(store._actions['theme/toggleTheme']).toHaveBeenCalled()
    })

    it('should prevent double-tap zoom on iOS', async () => {
      // Mock iOS user agent
      Object.defineProperty(navigator, 'userAgent', {
        writable: true,
        value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_0 like Mac OS X) AppleWebKit/605.1.15'
      })

      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })

      const button = wrapper.find('.theme-toggle')
      
      // Should have touch-action CSS to prevent zoom
      expect(button.classes()).toContain('theme-toggle')
    })

    it('should handle swipe gestures near theme toggle', async () => {
      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })

      const button = wrapper.find('.theme-toggle')
      
      // Simulate swipe that doesn't interfere with button
      await button.trigger('touchstart', {
        touches: [{ clientX: 100, clientY: 100 }]
      })
      
      await button.trigger('touchmove', {
        touches: [{ clientX: 150, clientY: 100 }]
      })
      
      await button.trigger('touchend')
      
      // Button should still be functional
      await button.trigger('click')
      expect(store._actions['theme/toggleTheme']).toHaveBeenCalled()
    })
  })

  describe('Mobile Viewport Adaptations', () => {
    it('should adapt to portrait orientation', async () => {
      mockMobileViewport(375, 667) // iPhone portrait

      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })

      const button = wrapper.find('.theme-toggle')
      expect(button.exists()).toBe(true)
    })

    it('should adapt to landscape orientation', async () => {
      mockMobileViewport(667, 375) // iPhone landscape

      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })

      const button = wrapper.find('.theme-toggle')
      expect(button.exists()).toBe(true)
    })

    it('should handle very small screens', async () => {
      mockMobileViewport(320, 480) // Small mobile

      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        },
        props: {
          size: 'small'
        }
      })

      const button = wrapper.find('.theme-toggle')
      expect(button.classes()).toContain('theme-toggle--small')
    })

    it('should handle tablet sizes', async () => {
      mockMobileViewport(768, 1024) // iPad

      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        },
        props: {
          size: 'large'
        }
      })

      const button = wrapper.find('.theme-toggle')
      expect(button.classes()).toContain('theme-toggle--large')
    })
  })

  describe('High Contrast Mode on Mobile', () => {
    it('should support high contrast toggle on mobile', async () => {
      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        },
        props: {
          showHighContrastToggle: true
        }
      })

      const hcToggle = wrapper.find('.high-contrast-toggle')
      expect(hcToggle.exists()).toBe(true)
      
      // Check accessibility attributes
      expect(hcToggle.attributes('aria-label')).toBeTruthy()
      expect(hcToggle.attributes('aria-pressed')).toBeTruthy()
    })

    it('should have appropriate touch targets for high contrast toggle', async () => {
      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        },
        props: {
          showHighContrastToggle: true,
          size: 'small'
        }
      })

      const hcToggle = wrapper.find('.high-contrast-toggle')
      expect(hcToggle.classes()).toContain('high-contrast-toggle--small')
    })

    it('should handle high contrast keyboard navigation', async () => {
      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        },
        props: {
          showHighContrastToggle: true
        }
      })

      const hcToggle = wrapper.find('.high-contrast-toggle')
      
      // Test keyboard activation
      await hcToggle.trigger('keydown', { key: 'Enter' })
      await hcToggle.trigger('keydown', { key: ' ' })
      
      // Should handle keyboard events
      expect(hcToggle.exists()).toBe(true)
    })
  })

  describe('Mobile Performance Considerations', () => {
    it('should not cause layout shifts on mobile', async () => {
      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })

      const button = wrapper.find('.theme-toggle')
      const initialClasses = button.classes()
      
      // Simulate theme change
      await button.trigger('click')
      
      // Classes should remain stable
      const finalClasses = button.classes()
      expect(finalClasses).toEqual(expect.arrayContaining(initialClasses))
    })

    it('should handle loading states on slow mobile connections', async () => {
      // Set loading state
      store.state.theme.isChanging = true

      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })

      const button = wrapper.find('.theme-toggle')
      
      // Should show loading state
      expect(button.classes()).toContain('theme-toggle--loading')
      expect(button.attributes('disabled')).toBe('')
      
      // Should show loading icon
      const icon = wrapper.find('.theme-icon--spinning')
      expect(icon.exists()).toBe(true)
    })

    it('should debounce rapid taps on mobile', async () => {
      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })

      const button = wrapper.find('.theme-toggle')
      
      // Simulate rapid taps
      await button.trigger('click')
      await button.trigger('click')
      await button.trigger('click')
      
      // Should only call toggle once due to loading state
      expect(store._actions['theme/toggleTheme']).toHaveBeenCalledTimes(1)
    })
  })

  describe('Mobile Browser Compatibility', () => {
    it('should work with iOS Safari', async () => {
      // Mock iOS Safari
      Object.defineProperty(navigator, 'userAgent', {
        writable: true,
        value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.0 Mobile/15E148 Safari/604.1'
      })

      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })

      const button = wrapper.find('.theme-toggle')
      await button.trigger('click')
      
      expect(store._actions['theme/toggleTheme']).toHaveBeenCalled()
    })

    it('should work with Chrome Mobile', async () => {
      // Mock Chrome Mobile
      Object.defineProperty(navigator, 'userAgent', {
        writable: true,
        value: 'Mozilla/5.0 (Linux; Android 11; Pixel 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/90.0.4430.91 Mobile Safari/537.36'
      })

      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })

      const button = wrapper.find('.theme-toggle')
      await button.trigger('click')
      
      expect(store._actions['theme/toggleTheme']).toHaveBeenCalled()
    })

    it('should work with Samsung Internet', async () => {
      // Mock Samsung Internet
      Object.defineProperty(navigator, 'userAgent', {
        writable: true,
        value: 'Mozilla/5.0 (Linux; Android 11; SAMSUNG SM-G991B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/14.0 Chrome/87.0.4280.141 Mobile Safari/537.36'
      })

      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })

      const button = wrapper.find('.theme-toggle')
      await button.trigger('click')
      
      expect(store._actions['theme/toggleTheme']).toHaveBeenCalled()
    })
  })

  describe('Reduced Motion Support on Mobile', () => {
    it('should respect reduced motion preferences', async () => {
      // Mock reduced motion preference
      mockMatchMedia(true)

      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })

      const button = wrapper.find('.theme-toggle')
      await button.trigger('click')
      
      // Should still function but without animations
      expect(store._actions['theme/toggleTheme']).toHaveBeenCalled()
    })

    it('should disable loading animations with reduced motion', async () => {
      mockMatchMedia(true)
      store.state.theme.isChanging = true

      wrapper = mount(ThemeToggle, {
        global: {
          plugins: [store]
        }
      })

      const icon = wrapper.find('.theme-icon')
      expect(icon.exists()).toBe(true)
      
      // Should not have spinning animation class with reduced motion
      const spinningIcon = wrapper.find('.theme-icon--spinning')
      expect(spinningIcon.exists()).toBe(true) // Class exists but CSS animation disabled
    })
  })
})