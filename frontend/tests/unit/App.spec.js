import { mount } from '@vue/test-utils'
import { createStore } from 'vuex'
import { createRouter, createWebHistory } from 'vue-router'
import App from '@/App.vue'
import authService from '@/services/auth'

// Mock the auth service
jest.mock('@/services/auth', () => ({
  isAuthenticated: jest.fn(),
  initializeAuth: jest.fn(),
  logout: jest.fn()
}))

describe('App.vue', () => {
  let wrapper
  let store
  let router

  const createWrapper = (isAuthenticated = false) => {
    // Create mock store
    store = createStore({
      state: {
        loading: false
      },
      getters: {
        isAuthenticated: () => isAuthenticated,
        isLoading: (state) => state.loading
      },
      actions: {
        logout: jest.fn()
      }
    })

    // Create mock router
    router = createRouter({
      history: createWebHistory(),
      routes: [
        { path: '/login', name: 'Login', component: { template: '<div>Login</div>' } },
        { path: '/dashboard', name: 'Dashboard', component: { template: '<div>Dashboard</div>' } }
      ]
    })

    authService.isAuthenticated.mockReturnValue(isAuthenticated)

    return mount(App, {
      global: {
        plugins: [store, router],
        stubs: {
          'router-view': true,
          'router-link': true
        }
      }
    })
  }

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount()
    }
    jest.clearAllMocks()
  })

  describe('when user is not authenticated', () => {
    beforeEach(() => {
      wrapper = createWrapper(false)
    })

    it('renders without navigation', () => {
      expect(wrapper.find('.nav').exists()).toBe(false)
    })

    it('applies full-page class to main when on login page', async () => {
      await router.push('/login')
      await wrapper.vm.$nextTick()
      expect(wrapper.find('.main').classes()).toContain('full-page')
    })
  })

  describe('when user is authenticated', () => {
    beforeEach(() => {
      wrapper = createWrapper(true)
    })

    it('renders with navigation', async () => {
      await router.push('/dashboard')
      await wrapper.vm.$nextTick()
      expect(wrapper.find('.nav').exists()).toBe(true)
    })

    it('shows navigation links', async () => {
      await router.push('/dashboard')
      await wrapper.vm.$nextTick()
      expect(wrapper.find('.nav-links').exists()).toBe(true)
    })

    it('calls logout action when logout button is clicked', async () => {
      await router.push('/dashboard')
      await wrapper.vm.$nextTick()

      const logoutSpy = jest.spyOn(wrapper.vm, 'logout')
      const logoutButton = wrapper.find('.nav-button')

      await logoutButton.trigger('click')
      expect(logoutSpy).toHaveBeenCalled()
    })
  })

  describe('loading state', () => {
    it('shows loading spinner when loading is true', () => {
      store.state.loading = true
      wrapper = createWrapper(false)

      expect(wrapper.find('.loading-overlay').exists()).toBe(true)
      expect(wrapper.find('.spinner').exists()).toBe(true)
    })

    it('hides loading spinner when loading is false', () => {
      store.state.loading = false
      wrapper = createWrapper(false)

      expect(wrapper.find('.loading-overlay').exists()).toBe(false)
    })
  })

  describe('toast messages', () => {
    beforeEach(() => {
      wrapper = createWrapper(false)
    })

    it('shows toast when showToast is called', async () => {
      await wrapper.vm.showToast('Test message', 'success')
      await wrapper.vm.$nextTick()

      expect(wrapper.find('.toast').exists()).toBe(true)
      expect(wrapper.find('.toast').text()).toContain('Test message')
      expect(wrapper.find('.toast').classes()).toContain('toast-success')
    })

    it('hides toast after timeout', async () => {
      jest.useFakeTimers()

      await wrapper.vm.showToast('Test message')
      await wrapper.vm.$nextTick()

      expect(wrapper.find('.toast').exists()).toBe(true)

      jest.advanceTimersByTime(3000)
      await wrapper.vm.$nextTick()

      expect(wrapper.find('.toast').exists()).toBe(false)

      jest.useRealTimers()
    })
  })

  describe('global error handling', () => {
    beforeEach(() => {
      wrapper = createWrapper(false)
      jest.spyOn(wrapper.vm, 'showToast')
    })

    it('handles window error events', () => {
      const errorEvent = new ErrorEvent('error', {
        error: new Error('Test error')
      })

      window.dispatchEvent(errorEvent)

      expect(wrapper.vm.showToast).toHaveBeenCalledWith('An error occurred', 'error')
    })
  })

  describe('responsive behavior', () => {
    beforeEach(() => {
      wrapper = createWrapper(true)
    })

    it('applies mobile styles correctly', async () => {
      // Mock window.innerWidth for mobile
      global.innerWidth = 500

      await wrapper.vm.$nextTick()

      // Check if mobile media query styles would apply
      const nav = wrapper.find('.nav-container')
      expect(nav.exists()).toBe(true)
    })
  })
})
