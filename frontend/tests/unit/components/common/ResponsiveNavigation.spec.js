import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createStore } from 'vuex'
import { createRouter, createWebHistory } from 'vue-router'
import ResponsiveNavigation from '@/components/common/ResponsiveNavigation.vue'

// Mock the accessibility utils
vi.mock('@/utils/accessibility', () => ({
  focusManager: {
    trapFocus: vi.fn(),
    releaseFocus: vi.fn()
  }
}))

describe('ResponsiveNavigation', () => {
  let wrapper
  let store
  let router

  const createWrapper = (userState = null) => {
    store = createStore({
      state: {
        user: userState
      },
      actions: {
        logout: vi.fn().mockResolvedValue()
      }
    })

    router = createRouter({
      history: createWebHistory(),
      routes: [
        { path: '/', component: { template: '<div>Home</div>' } },
        { path: '/repositories', component: { template: '<div>Repositories</div>' } },
        { path: '/organizations', component: { template: '<div>Organizations</div>' } },
        { path: '/profile', component: { template: '<div>Profile</div>' } },
        { path: '/admin', component: { template: '<div>Admin</div>' } },
        { path: '/admin/users', component: { template: '<div>Users</div>' } },
        { path: '/admin/settings', component: { template: '<div>Settings</div>' } },
        { path: '/login', component: { template: '<div>Login</div>' } }
      ]
    })

    return mount(ResponsiveNavigation, {
      global: {
        plugins: [store, router]
      }
    })
  }

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount()
    }
    // Clean up body styles
    document.body.style.overflow = ''
    document.body.classList.remove('touch-device', 'using-touch', 'using-mouse')
  })

  describe('Basic Rendering', () => {
    it('should render navigation with logo', () => {
      wrapper = createWrapper()

      expect(wrapper.find('.nav-logo').exists()).toBe(true)
      expect(wrapper.find('.logo-text').text()).toBe('Govnogit')
      expect(wrapper.find('.logo-icon').attributes('alt')).toBe('Govnogit')
    })

    it('should render primary navigation links', () => {
      wrapper = createWrapper()

      const navLinks = wrapper.findAll('.primary-nav .nav-link')
      expect(navLinks).toHaveLength(3)

      expect(navLinks[0].attributes('href')).toBe('/repositories')
      expect(navLinks[1].attributes('href')).toBe('/organizations')
      expect(navLinks[2].attributes('href')).toBe('/profile')
    })

    it('should show mobile toggle button', () => {
      wrapper = createWrapper()

      const toggle = wrapper.find('.nav-toggle')
      expect(toggle.exists()).toBe(true)
      expect(toggle.attributes('aria-expanded')).toBe('false')
      expect(toggle.attributes('aria-controls')).toBe('nav-menu')
    })
  })

  describe('User States', () => {
    it('should show login link when user is not authenticated', () => {
      wrapper = createWrapper(null)

      expect(wrapper.find('.nav-auth').exists()).toBe(true)
      expect(wrapper.find('.login-link').exists()).toBe(true)
      expect(wrapper.find('.nav-user').exists()).toBe(false)
    })

    it('should show user info when authenticated', () => {
      const user = {
        id: 1,
        username: 'testuser',
        full_name: 'Test User',
        role: 'user',
        avatar_url: 'https://example.com/avatar.jpg'
      }

      wrapper = createWrapper(user)

      expect(wrapper.find('.nav-user').exists()).toBe(true)
      expect(wrapper.find('.user-name').text()).toBe('Test User')
      expect(wrapper.find('.user-role').text()).toBe('User')
      expect(wrapper.find('.user-avatar').attributes('src')).toBe(user.avatar_url)
      expect(wrapper.find('.nav-auth').exists()).toBe(false)
    })

    it('should show avatar placeholder when no avatar URL', () => {
      const user = {
        id: 1,
        username: 'testuser',
        role: 'user'
      }

      wrapper = createWrapper(user)

      expect(wrapper.find('.user-avatar-placeholder').exists()).toBe(true)
      expect(wrapper.find('.user-avatar-placeholder').text()).toBe('T')
    })

    it('should show admin navigation for admin users', () => {
      const adminUser = {
        id: 1,
        username: 'admin',
        role: 'admin'
      }

      wrapper = createWrapper(adminUser)

      expect(wrapper.find('.admin-nav').exists()).toBe(true)

      const adminLinks = wrapper.findAll('.admin-nav .nav-link')
      expect(adminLinks).toHaveLength(3)
      expect(adminLinks[0].attributes('href')).toBe('/admin')
      expect(adminLinks[1].attributes('href')).toBe('/admin/users')
      expect(adminLinks[2].attributes('href')).toBe('/admin/settings')
    })

    it('should show admin navigation for root users', () => {
      const rootUser = {
        id: 1,
        username: 'root',
        role: 'root'
      }

      wrapper = createWrapper(rootUser)

      expect(wrapper.find('.admin-nav').exists()).toBe(true)
    })

    it('should not show admin navigation for regular users', () => {
      const user = {
        id: 1,
        username: 'user',
        role: 'user'
      }

      wrapper = createWrapper(user)

      expect(wrapper.find('.admin-nav').exists()).toBe(false)
    })
  })

  describe('Mobile Menu Functionality', () => {
    it('should toggle menu when toggle button is clicked', async () => {
      wrapper = createWrapper()

      const toggle = wrapper.find('.nav-toggle')
      const menu = wrapper.find('.nav-menu')

      expect(wrapper.vm.isMenuOpen).toBe(false)
      expect(menu.classes()).not.toContain('menu-open')

      await toggle.trigger('click')

      expect(wrapper.vm.isMenuOpen).toBe(true)
      expect(menu.classes()).toContain('menu-open')
      expect(toggle.classes()).toContain('active')
      expect(toggle.attributes('aria-expanded')).toBe('true')
    })

    it('should close menu when overlay is clicked', async () => {
      wrapper = createWrapper()

      // Open menu first
      await wrapper.find('.nav-toggle').trigger('click')
      expect(wrapper.vm.isMenuOpen).toBe(true)

      // Click overlay
      await wrapper.find('.nav-overlay').trigger('click')
      expect(wrapper.vm.isMenuOpen).toBe(false)
    })

    it('should close menu when navigation link is clicked', async () => {
      wrapper = createWrapper()

      // Open menu first
      await wrapper.find('.nav-toggle').trigger('click')
      expect(wrapper.vm.isMenuOpen).toBe(true)

      // Click navigation link
      await wrapper.find('.nav-link').trigger('click')
      expect(wrapper.vm.isMenuOpen).toBe(false)
    })

    it('should handle body scroll when menu is open', async () => {
      wrapper = createWrapper()

      // Open menu
      await wrapper.find('.nav-toggle').trigger('click')
      expect(document.body.style.overflow).toBe('hidden')

      // Close menu
      await wrapper.find('.nav-toggle').trigger('click')
      expect(document.body.style.overflow).toBe('')
    })
  })

  describe('Keyboard Navigation', () => {
    it('should close menu on Escape key', async () => {
      wrapper = createWrapper()

      // Open menu
      await wrapper.find('.nav-toggle').trigger('click')
      expect(wrapper.vm.isMenuOpen).toBe(true)

      // Press Escape
      await wrapper.trigger('keydown', { key: 'Escape' })
      expect(wrapper.vm.isMenuOpen).toBe(false)
    })

    it('should have proper ARIA attributes', () => {
      wrapper = createWrapper()

      const nav = wrapper.find('nav')
      expect(nav.attributes('role')).toBe('navigation')
      expect(nav.attributes('aria-label')).toBe('Main navigation')

      const navLists = wrapper.findAll('.nav-list')
      expect(navLists[0].attributes('role')).toBe('menubar')

      const navItems = wrapper.findAll('.nav-item')
      navItems.forEach(item => {
        expect(item.attributes('role')).toBe('none')
      })

      const navLinks = wrapper.findAll('.nav-link')
      navLinks.forEach(link => {
        expect(link.attributes('role')).toBe('menuitem')
      })
    })

    it('should have proper focus management', async () => {
      const { focusManager } = await import('@/utils/accessibility')
      wrapper = createWrapper()

      // Open menu
      await wrapper.find('.nav-toggle').trigger('click')
      expect(focusManager.trapFocus).toHaveBeenCalled()

      // Close menu
      await wrapper.find('.nav-toggle').trigger('click')
      expect(focusManager.releaseFocus).toHaveBeenCalled()
    })
  })

  describe('Responsive Behavior', () => {
    it('should close menu on window resize', async () => {
      wrapper = createWrapper()

      // Open menu
      await wrapper.find('.nav-toggle').trigger('click')
      expect(wrapper.vm.isMenuOpen).toBe(true)

      // Mock window resize to desktop size
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 1024
      })

      // Trigger resize event
      window.dispatchEvent(new Event('resize'))

      // Wait for next tick
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.isMenuOpen).toBe(false)
    })

    it('should not close menu on mobile resize', async () => {
      wrapper = createWrapper()

      // Open menu
      await wrapper.find('.nav-toggle').trigger('click')
      expect(wrapper.vm.isMenuOpen).toBe(true)

      // Mock window resize to mobile size
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 600
      })

      // Trigger resize event
      window.dispatchEvent(new Event('resize'))

      // Wait for next tick
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.isMenuOpen).toBe(true)
    })
  })

  describe('User Actions', () => {
    it('should handle logout', async () => {
      const user = {
        id: 1,
        username: 'testuser',
        role: 'user'
      }

      wrapper = createWrapper(user)

      const logoutBtn = wrapper.find('.logout-btn')
      await logoutBtn.trigger('click')

      expect(store._actions.logout[0]).toHaveBeenCalled()
    })

    it('should format user roles correctly', () => {
      wrapper = createWrapper()

      expect(wrapper.vm.formatRole('admin')).toBe('Admin')
      expect(wrapper.vm.formatRole('user')).toBe('User')
      expect(wrapper.vm.formatRole('root')).toBe('Root')
    })
  })

  describe('Active Route Highlighting', () => {
    it('should highlight active routes', async () => {
      wrapper = createWrapper()

      // Navigate to repositories
      await router.push('/repositories')
      await wrapper.vm.$nextTick()

      const repoLink = wrapper.find('a[href="/repositories"]')
      expect(repoLink.attributes('aria-current')).toBe('page')
    })

    it('should highlight admin routes', async () => {
      const adminUser = {
        id: 1,
        username: 'admin',
        role: 'admin'
      }

      wrapper = createWrapper(adminUser)

      // Navigate to admin
      await router.push('/admin/users')
      await wrapper.vm.$nextTick()

      const adminLink = wrapper.find('a[href="/admin/users"]')
      expect(adminLink.attributes('aria-current')).toBe('page')
    })
  })

  describe('Accessibility Features', () => {
    it('should have screen reader friendly text', () => {
      wrapper = createWrapper()

      const logoutBtn = wrapper.find('.logout-btn')
      expect(logoutBtn.attributes('aria-label')).toBe('Sign out')

      const srText = wrapper.find('.sr-only-mobile')
      expect(srText.text()).toBe('Sign Out')
    })

    it('should have proper icon accessibility', () => {
      wrapper = createWrapper()

      const icons = wrapper.findAll('.nav-icon')
      icons.forEach(icon => {
        expect(icon.attributes('aria-hidden')).toBe('true')
      })
    })

    it('should have navigation landmarks', () => {
      wrapper = createWrapper()

      const adminNav = wrapper.find('.admin-nav')
      if (adminNav.exists()) {
        expect(adminNav.attributes('aria-label')).toBe('Administration')
      }
    })
  })

  describe('Component Lifecycle', () => {
    it('should clean up on unmount', () => {
      wrapper = createWrapper()

      // Open menu to set body overflow
      wrapper.vm.isMenuOpen = true
      document.body.style.overflow = 'hidden'

      wrapper.unmount()

      // Should clean up body styles
      expect(document.body.style.overflow).toBe('')
    })

    it('should add event listeners on mount', () => {
      const addEventListenerSpy = vi.spyOn(document, 'addEventListener')
      const windowAddEventListenerSpy = vi.spyOn(window, 'addEventListener')

      wrapper = createWrapper()

      expect(addEventListenerSpy).toHaveBeenCalledWith('keydown', expect.any(Function))
      expect(windowAddEventListenerSpy).toHaveBeenCalledWith('resize', expect.any(Function))

      addEventListenerSpy.mockRestore()
      windowAddEventListenerSpy.mockRestore()
    })

    it('should remove event listeners on unmount', () => {
      const removeEventListenerSpy = vi.spyOn(document, 'removeEventListener')
      const windowRemoveEventListenerSpy = vi.spyOn(window, 'removeEventListener')

      wrapper = createWrapper()
      wrapper.unmount()

      expect(removeEventListenerSpy).toHaveBeenCalledWith('keydown', expect.any(Function))
      expect(windowRemoveEventListenerSpy).toHaveBeenCalledWith('resize', expect.any(Function))

      removeEventListenerSpy.mockRestore()
      windowRemoveEventListenerSpy.mockRestore()
    })
  })
})
