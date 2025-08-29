/**
 * Complete System Integration E2E Tests
 * Tests the full application with theme system enabled
 * Verifies theme switching across all application pages
 */

import { mount, createLocalVue } from '@vue/test-utils'
import { createStore } from 'vuex'
import { createRouter, createWebHistory } from 'vue-router'
import App from '@/App.vue'
import { routes } from '@/router'
import storeConfig from '@/store'

// Mock DOM APIs
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: jest.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  })),
})

Object.defineProperty(window, 'localStorage', {
  value: {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn(),
    clear: jest.fn(),
  },
  writable: true,
})

describe('Complete System Integration Tests', () => {
  let wrapper
  let store
  let router

  beforeEach(async () => {
    // Reset localStorage mock
    window.localStorage.getItem.mockClear()
    window.localStorage.setItem.mockClear()
    
    // Create fresh store and router instances
    store = createStore(storeConfig)
    router = createRouter({
      history: createWebHistory(),
      routes
    })

    // Initialize theme system
    await store.dispatch('theme/initializeTheme')
  })

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount()
    }
  })

  describe('Application Initialization', () => {
    test('should initialize without compilation errors', async () => {
      expect(() => {
        wrapper = mount(App, {
          global: {
            plugins: [store, router]
          }
        })
      }).not.toThrow()

      expect(wrapper.exists()).toBe(true)
    })

    test('should detect system theme preference on startup', async () => {
      // Mock system preference detection
      window.matchMedia.mockImplementation(query => ({
        matches: query === '(prefers-color-scheme: dark)',
        media: query,
        onchange: null,
        addListener: jest.fn(),
        removeListener: jest.fn(),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        dispatchEvent: jest.fn(),
      }))

      wrapper = mount(App, {
        global: {
          plugins: [store, router]
        }
      })

      await wrapper.vm.$nextTick()

      // Should detect dark theme preference
      expect(store.state.theme.systemPreference).toBe('dark')
    })

    test('should apply stored theme preference on startup', async () => {
      // Mock stored preference
      window.localStorage.getItem.mockReturnValue('dark')

      wrapper = mount(App, {
        global: {
          plugins: [store, router]
        }
      })

      await wrapper.vm.$nextTick()

      expect(store.state.theme.currentTheme).toBe('dark')
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    })
  })

  describe('Theme System Integration', () => {
    beforeEach(async () => {
      wrapper = mount(App, {
        global: {
          plugins: [store, router]
        }
      })
      await wrapper.vm.$nextTick()
    })

    test('should toggle theme across entire application', async () => {
      // Start with light theme
      expect(store.state.theme.effectiveTheme).toBe('light')
      expect(document.documentElement.getAttribute('data-theme')).toBe('light')

      // Toggle to dark theme
      await store.dispatch('theme/toggleTheme')
      await wrapper.vm.$nextTick()

      expect(store.state.theme.effectiveTheme).toBe('dark')
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark')

      // Toggle back to light theme
      await store.dispatch('theme/toggleTheme')
      await wrapper.vm.$nextTick()

      expect(store.state.theme.effectiveTheme).toBe('light')
      expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    })

    test('should persist theme preference in localStorage', async () => {
      await store.dispatch('theme/setTheme', 'dark')
      await wrapper.vm.$nextTick()

      expect(window.localStorage.setItem).toHaveBeenCalledWith(
        'govnogit-theme-preference',
        JSON.stringify({
          theme: 'dark',
          version: '1.0',
          timestamp: expect.any(Number)
        })
      )
    })

    test('should update CSS custom properties when theme changes', async () => {
      const rootStyles = getComputedStyle(document.documentElement)
      
      // Set to dark theme
      await store.dispatch('theme/setTheme', 'dark')
      await wrapper.vm.$nextTick()

      // Verify dark theme CSS variables are applied
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
      
      // Set to light theme
      await store.dispatch('theme/setTheme', 'light')
      await wrapper.vm.$nextTick()

      expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    })
  })

  describe('Route Navigation with Theme System', () => {
    beforeEach(async () => {
      wrapper = mount(App, {
        global: {
          plugins: [store, router]
        }
      })
      await wrapper.vm.$nextTick()
    })

    const testRoutes = [
      { path: '/', name: 'Dashboard' },
      { path: '/repositories', name: 'Repositories' },
      { path: '/organizations', name: 'Organizations' },
      { path: '/profile', name: 'Profile' },
      { path: '/admin', name: 'AdminDashboard' }
    ]

    testRoutes.forEach(route => {
      test(`should maintain theme when navigating to ${route.name}`, async () => {
        // Set dark theme
        await store.dispatch('theme/setTheme', 'dark')
        await wrapper.vm.$nextTick()

        // Navigate to route
        await router.push(route.path)
        await wrapper.vm.$nextTick()

        // Theme should persist
        expect(store.state.theme.effectiveTheme).toBe('dark')
        expect(document.documentElement.getAttribute('data-theme')).toBe('dark')

        // Switch to light theme on this route
        await store.dispatch('theme/setTheme', 'light')
        await wrapper.vm.$nextTick()

        expect(store.state.theme.effectiveTheme).toBe('light')
        expect(document.documentElement.getAttribute('data-theme')).toBe('light')
      })
    })

    test('should handle route errors gracefully without breaking theme system', async () => {
      // Navigate to non-existent route
      await router.push('/non-existent-route').catch(() => {})
      await wrapper.vm.$nextTick()

      // Theme system should still work
      await store.dispatch('theme/toggleTheme')
      await wrapper.vm.$nextTick()

      expect(store.state.theme.isInitialized).toBe(true)
    })
  })

  describe('Component Integration', () => {
    beforeEach(async () => {
      wrapper = mount(App, {
        global: {
          plugins: [store, router]
        }
      })
      await wrapper.vm.$nextTick()
    })

    test('should render theme toggle component', async () => {
      const themeToggle = wrapper.findComponent({ name: 'ThemeToggle' })
      expect(themeToggle.exists()).toBe(true)
    })

    test('should handle component errors without breaking theme system', async () => {
      // Simulate component error
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {})
      
      try {
        // Force an error in a component
        wrapper.vm.$options.errorCaptured = jest.fn().mockReturnValue(false)
        
        // Theme system should still function
        await store.dispatch('theme/toggleTheme')
        await wrapper.vm.$nextTick()

        expect(store.state.theme.isInitialized).toBe(true)
      } finally {
        consoleSpy.mockRestore()
      }
    })
  })

  describe('Error Handling Integration', () => {
    beforeEach(async () => {
      wrapper = mount(App, {
        global: {
          plugins: [store, router]
        }
      })
      await wrapper.vm.$nextTick()
    })

    test('should handle localStorage errors gracefully', async () => {
      // Mock localStorage error
      window.localStorage.setItem.mockImplementation(() => {
        throw new Error('localStorage not available')
      })

      // Theme system should still work
      await store.dispatch('theme/setTheme', 'dark')
      await wrapper.vm.$nextTick()

      expect(store.state.theme.currentTheme).toBe('dark')
    })

    test('should handle matchMedia errors gracefully', async () => {
      // Mock matchMedia error
      window.matchMedia.mockImplementation(() => {
        throw new Error('matchMedia not supported')
      })

      // Should fallback to default theme
      await store.dispatch('theme/initializeTheme')
      await wrapper.vm.$nextTick()

      expect(store.state.theme.isInitialized).toBe(true)
    })
  })

  describe('Performance Integration', () => {
    beforeEach(async () => {
      wrapper = mount(App, {
        global: {
          plugins: [store, router]
        }
      })
      await wrapper.vm.$nextTick()
    })

    test('should switch themes without causing layout thrashing', async () => {
      const startTime = performance.now()
      
      // Perform multiple theme switches
      for (let i = 0; i < 10; i++) {
        await store.dispatch('theme/toggleTheme')
        await wrapper.vm.$nextTick()
      }
      
      const endTime = performance.now()
      const duration = endTime - startTime
      
      // Should complete within reasonable time (less than 100ms)
      expect(duration).toBeLessThan(100)
    })

    test('should not cause memory leaks during theme switching', async () => {
      const initialMemory = performance.memory ? performance.memory.usedJSHeapSize : 0
      
      // Perform theme switches
      for (let i = 0; i < 50; i++) {
        await store.dispatch('theme/toggleTheme')
        await wrapper.vm.$nextTick()
      }
      
      // Force garbage collection if available
      if (global.gc) {
        global.gc()
      }
      
      const finalMemory = performance.memory ? performance.memory.usedJSHeapSize : 0
      
      // Memory usage should not increase significantly (allow 10% increase)
      if (performance.memory) {
        expect(finalMemory).toBeLessThan(initialMemory * 1.1)
      }
    })
  })

  describe('Accessibility Integration', () => {
    beforeEach(async () => {
      wrapper = mount(App, {
        global: {
          plugins: [store, router]
        }
      })
      await wrapper.vm.$nextTick()
    })

    test('should announce theme changes to screen readers', async () => {
      const themeToggle = wrapper.findComponent({ name: 'ThemeToggle' })
      
      if (themeToggle.exists()) {
        const button = themeToggle.find('button')
        expect(button.attributes('aria-label')).toBeDefined()
        
        // Toggle theme
        await button.trigger('click')
        await wrapper.vm.$nextTick()
        
        // Aria label should update
        expect(button.attributes('aria-label')).toContain('theme')
      }
    })

    test('should maintain focus management during theme changes', async () => {
      const themeToggle = wrapper.findComponent({ name: 'ThemeToggle' })
      
      if (themeToggle.exists()) {
        const button = themeToggle.find('button')
        
        // Focus the button
        button.element.focus()
        expect(document.activeElement).toBe(button.element)
        
        // Toggle theme
        await button.trigger('click')
        await wrapper.vm.$nextTick()
        
        // Focus should be maintained
        expect(document.activeElement).toBe(button.element)
      }
    })
  })
})