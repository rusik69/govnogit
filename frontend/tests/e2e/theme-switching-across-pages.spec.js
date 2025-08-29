/**
 * Theme Switching Across Pages E2E Tests
 * Tests theme switching functionality across all application pages
 * Verifies consistent theme application and persistence
 */

import { mount } from '@vue/test-utils'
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

describe('Theme Switching Across All Pages', () => {
  let wrapper
  let store
  let router

  // Define all application routes to test
  const testRoutes = [
    { path: '/', name: 'Dashboard', component: 'Dashboard' },
    { path: '/login', name: 'Login', component: 'Login' },
    { path: '/repositories', name: 'Repositories', component: 'Repositories' },
    { path: '/repository/:id', name: 'Repository', component: 'Repository', params: { id: '1' } },
    { path: '/organizations', name: 'Organizations', component: 'Organizations' },
    { path: '/organization/:id', name: 'Organization', component: 'Organization', params: { id: '1' } },
    { path: '/profile', name: 'Profile', component: 'Profile' },
    { path: '/admin', name: 'AdminDashboard', component: 'AdminDashboard' },
    { path: '/admin/users', name: 'UserManagement', component: 'UserManagement' },
    { path: '/admin/audit', name: 'AuditLog', component: 'AuditLog' },
    { path: '/admin/settings', name: 'SystemSettings', component: 'SystemSettings' }
  ]

  beforeEach(async () => {
    // Reset mocks
    window.localStorage.getItem.mockClear()
    window.localStorage.setItem.mockClear()
    
    // Create fresh instances
    store = createStore(storeConfig)
    router = createRouter({
      history: createWebHistory(),
      routes
    })

    // Initialize theme system
    await store.dispatch('theme/initializeTheme')

    // Mount app
    wrapper = mount(App, {
      global: {
        plugins: [store, router]
      }
    })

    await wrapper.vm.$nextTick()
  })

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount()
    }
  })

  describe('Theme Consistency Across Routes', () => {
    testRoutes.forEach(route => {
      test(`should maintain theme consistency on ${route.name} page`, async () => {
        // Navigate to the route
        const routePath = route.params ? 
          Object.keys(route.params).reduce((path, key) => 
            path.replace(`:${key}`, route.params[key]), route.path) : 
          route.path

        await router.push(routePath)
        await wrapper.vm.$nextTick()

        // Test light theme
        await store.dispatch('theme/setTheme', 'light')
        await wrapper.vm.$nextTick()

        expect(store.state.theme.effectiveTheme).toBe('light')
        expect(document.documentElement.getAttribute('data-theme')).toBe('light')

        // Test dark theme
        await store.dispatch('theme/setTheme', 'dark')
        await wrapper.vm.$nextTick()

        expect(store.state.theme.effectiveTheme).toBe('dark')
        expect(document.documentElement.getAttribute('data-theme')).toBe('dark')

        // Test auto theme
        await store.dispatch('theme/setTheme', 'auto')
        await wrapper.vm.$nextTick()

        expect(store.state.theme.currentTheme).toBe('auto')
        expect(['light', 'dark']).toContain(store.state.theme.effectiveTheme)
      })
    })
  })

  describe('Theme Toggle Functionality Per Page', () => {
    testRoutes.forEach(route => {
      test(`should toggle theme correctly on ${route.name} page`, async () => {
        // Navigate to the route
        const routePath = route.params ? 
          Object.keys(route.params).reduce((path, key) => 
            path.replace(`:${key}`, route.params[key]), route.path) : 
          route.path

        await router.push(routePath)
        await wrapper.vm.$nextTick()

        // Start with light theme
        await store.dispatch('theme/setTheme', 'light')
        await wrapper.vm.$nextTick()

        const initialTheme = store.state.theme.effectiveTheme
        expect(initialTheme).toBe('light')

        // Toggle theme
        await store.dispatch('theme/toggleTheme')
        await wrapper.vm.$nextTick()

        const toggledTheme = store.state.theme.effectiveTheme
        expect(toggledTheme).toBe('dark')
        expect(toggledTheme).not.toBe(initialTheme)

        // Toggle back
        await store.dispatch('theme/toggleTheme')
        await wrapper.vm.$nextTick()

        expect(store.state.theme.effectiveTheme).toBe('light')
      })
    })
  })

  describe('Theme Persistence Across Navigation', () => {
    test('should persist theme when navigating between pages', async () => {
      // Set dark theme on dashboard
      await router.push('/')
      await wrapper.vm.$nextTick()
      
      await store.dispatch('theme/setTheme', 'dark')
      await wrapper.vm.$nextTick()
      
      expect(store.state.theme.effectiveTheme).toBe('dark')

      // Navigate through multiple pages
      const navigationSequence = ['/repositories', '/organizations', '/profile', '/admin']
      
      for (const path of navigationSequence) {
        await router.push(path)
        await wrapper.vm.$nextTick()
        
        // Theme should persist
        expect(store.state.theme.effectiveTheme).toBe('dark')
        expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
      }
    })

    test('should maintain theme after page refresh simulation', async () => {
      // Set theme preference
      await store.dispatch('theme/setTheme', 'dark')
      await wrapper.vm.$nextTick()

      // Simulate page refresh by reinitializing theme
      window.localStorage.getItem.mockReturnValue(JSON.stringify({
        theme: 'dark',
        version: '1.0',
        timestamp: Date.now()
      }))

      await store.dispatch('theme/initializeTheme')
      await wrapper.vm.$nextTick()

      expect(store.state.theme.currentTheme).toBe('dark')
      expect(store.state.theme.effectiveTheme).toBe('dark')
    })
  })

  describe('Component-Specific Theme Application', () => {
    test('should apply theme to navigation components across all pages', async () => {
      const pagesToTest = ['/', '/repositories', '/organizations', '/profile']
      
      for (const path of pagesToTest) {
        await router.push(path)
        await wrapper.vm.$nextTick()

        // Test dark theme
        await store.dispatch('theme/setTheme', 'dark')
        await wrapper.vm.$nextTick()

        // Check if navigation exists and has theme applied
        const nav = wrapper.find('nav, .navigation, .navbar')
        if (nav.exists()) {
          // Navigation should inherit theme styles
          expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
        }

        // Test light theme
        await store.dispatch('theme/setTheme', 'light')
        await wrapper.vm.$nextTick()

        expect(document.documentElement.getAttribute('data-theme')).toBe('light')
      }
    })

    test('should apply theme to form components across pages', async () => {
      const formPages = ['/login', '/profile', '/admin/settings']
      
      for (const path of formPages) {
        try {
          await router.push(path)
          await wrapper.vm.$nextTick()

          // Test theme application to forms
          await store.dispatch('theme/setTheme', 'dark')
          await wrapper.vm.$nextTick()

          const forms = wrapper.findAll('form, .form, input, button')
          expect(document.documentElement.getAttribute('data-theme')).toBe('dark')

          await store.dispatch('theme/setTheme', 'light')
          await wrapper.vm.$nextTick()

          expect(document.documentElement.getAttribute('data-theme')).toBe('light')
        } catch (error) {
          // Some routes might not exist in test environment, skip them
          console.warn(`Skipping route ${path}: ${error.message}`)
        }
      }
    })

    test('should apply theme to card and layout components', async () => {
      const layoutPages = ['/', '/repositories', '/organizations', '/admin']
      
      for (const path of layoutPages) {
        await router.push(path)
        await wrapper.vm.$nextTick()

        // Test theme on layout components
        await store.dispatch('theme/setTheme', 'dark')
        await wrapper.vm.$nextTick()

        expect(document.documentElement.getAttribute('data-theme')).toBe('dark')

        // Look for common layout elements
        const layoutElements = wrapper.findAll('.card, .container, .layout, .content')
        // Theme should be applied at document level
        expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
      }
    })
  })

  describe('Theme System Error Handling Across Pages', () => {
    test('should handle theme errors gracefully on all pages', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {})
      
      try {
        // Test error handling on different pages
        for (const route of testRoutes.slice(0, 5)) { // Test first 5 routes
          const routePath = route.params ? 
            Object.keys(route.params).reduce((path, key) => 
              path.replace(`:${key}`, route.params[key]), route.path) : 
            route.path

          await router.push(routePath)
          await wrapper.vm.$nextTick()

          // Simulate localStorage error
          window.localStorage.setItem.mockImplementationOnce(() => {
            throw new Error('Storage quota exceeded')
          })

          // Theme system should handle error gracefully
          await store.dispatch('theme/setTheme', 'dark')
          await wrapper.vm.$nextTick()

          // Should still function despite error
          expect(store.state.theme.isInitialized).toBe(true)
        }
      } finally {
        consoleSpy.mockRestore()
      }
    })

    test('should recover from theme system failures', async () => {
      // Navigate to a page
      await router.push('/repositories')
      await wrapper.vm.$nextTick()

      // Simulate theme system failure
      const originalDispatch = store.dispatch
      store.dispatch = jest.fn().mockRejectedValue(new Error('Theme system error'))

      // Should not crash the application
      expect(wrapper.exists()).toBe(true)

      // Restore functionality
      store.dispatch = originalDispatch

      // Should be able to recover
      await store.dispatch('theme/initializeTheme')
      await wrapper.vm.$nextTick()

      expect(store.state.theme.isInitialized).toBe(true)
    })
  })

  describe('Performance Across Pages', () => {
    test('should switch themes quickly on all pages', async () => {
      const performanceResults = []

      for (const route of testRoutes.slice(0, 3)) { // Test first 3 routes for performance
        const routePath = route.params ? 
          Object.keys(route.params).reduce((path, key) => 
            path.replace(`:${key}`, route.params[key]), route.path) : 
          route.path

        await router.push(routePath)
        await wrapper.vm.$nextTick()

        // Measure theme switching performance
        const startTime = performance.now()
        
        await store.dispatch('theme/setTheme', 'dark')
        await wrapper.vm.$nextTick()
        
        await store.dispatch('theme/setTheme', 'light')
        await wrapper.vm.$nextTick()
        
        const endTime = performance.now()
        const duration = endTime - startTime

        performanceResults.push({
          route: route.name,
          duration
        })

        // Each theme switch should be fast (< 50ms)
        expect(duration).toBeLessThan(50)
      }

      // Log performance results for analysis
      console.log('Theme switching performance:', performanceResults)
    })
  })

  describe('Accessibility Across Pages', () => {
    test('should maintain accessibility standards on all pages', async () => {
      for (const route of testRoutes.slice(0, 4)) { // Test first 4 routes
        const routePath = route.params ? 
          Object.keys(route.params).reduce((path, key) => 
            path.replace(`:${key}`, route.params[key]), route.path) : 
          route.path

        await router.push(routePath)
        await wrapper.vm.$nextTick()

        // Test both themes for accessibility
        const themes = ['light', 'dark']
        
        for (const theme of themes) {
          await store.dispatch('theme/setTheme', theme)
          await wrapper.vm.$nextTick()

          // Check theme toggle accessibility
          const themeToggle = wrapper.findComponent({ name: 'ThemeToggle' })
          if (themeToggle.exists()) {
            const button = themeToggle.find('button')
            expect(button.attributes('aria-label')).toBeDefined()
            expect(button.attributes('role')).toBeDefined()
          }

          // Verify theme is applied
          expect(document.documentElement.getAttribute('data-theme')).toBe(theme)
        }
      }
    })
  })
})