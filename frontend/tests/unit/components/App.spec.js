import { mount } from '@vue/test-utils'
import { createStore } from 'vuex'
import { createRouter, createWebHistory } from 'vue-router'
import App from '@/App.vue'

const createMockStore = (isAuthenticated = false, user = null) => {
  return createStore({
    state: {
      token: isAuthenticated ? 'test-token' : null,
      user: user
    },
    getters: {
      isAuthenticated: state => !!state.token
    },
    actions: {
      logout: jest.fn()
    }
  })
}

const createMockRouter = (currentRouteName = 'Dashboard') => {
  const router = createRouter({
    history: createWebHistory(),
    routes: [
      { path: '/', name: 'Dashboard', component: { template: '<div>Dashboard</div>' } },
      { path: '/login', name: 'Login', component: { template: '<div>Login</div>' } },
      { path: '/repositories', name: 'Repositories', component: { template: '<div>Repositories</div>' } },
      { path: '/profile', name: 'Profile', component: { template: '<div>Profile</div>' } }
    ]
  })

  router.push({ name: currentRouteName })
  return router
}

describe('App Component', () => {
  let wrapper
  let store
  let router

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount()
    }
    jest.clearAllMocks()
  })

  describe('Navigation Bar', () => {
    test('shows navigation when not on login page and authenticated', async () => {
      store = createMockStore(true, { username: 'testuser' })
      router = createMockRouter('Dashboard')

      wrapper = mount(App, {
        global: {
          plugins: [store, router]
        }
      })

      await router.isReady()
      await wrapper.vm.$nextTick()

      expect(wrapper.find('.navbar').exists()).toBe(true)
      expect(wrapper.find('.nav-brand h1').text()).toBe('Govnogit')
    })

    test('hides navigation on login page', async () => {
      store = createMockStore(false)
      router = createMockRouter('Login')

      wrapper = mount(App, {
        global: {
          plugins: [store, router]
        }
      })

      await router.isReady()
      await wrapper.vm.$nextTick()

      expect(wrapper.find('.navbar').exists()).toBe(false)
    })

    test('shows authenticated navigation links when logged in', async () => {
      store = createMockStore(true, { username: 'testuser' })
      router = createMockRouter('Dashboard')

      wrapper = mount(App, {
        global: {
          plugins: [store, router]
        }
      })

      await router.isReady()
      await wrapper.vm.$nextTick()

      const navLinks = wrapper.findAll('.nav-item')
      const linkTexts = navLinks.map(link => link.text())

      expect(linkTexts).toContain('Dashboard')
      expect(linkTexts).toContain('Repositories')
      expect(linkTexts).toContain('Profile')
      expect(linkTexts).toContain('Logout')
    })

    test('shows login link when not authenticated', async () => {
      store = createMockStore(false)
      router = createMockRouter('Dashboard')

      wrapper = mount(App, {
        global: {
          plugins: [store, router]
        }
      })

      await router.isReady()
      await wrapper.vm.$nextTick()

      const navLinks = wrapper.findAll('.nav-item')
      const linkTexts = navLinks.map(link => link.text())

      expect(linkTexts).toContain('Login')
      expect(linkTexts).not.toContain('Dashboard')
      expect(linkTexts).not.toContain('Repositories')
      expect(linkTexts).not.toContain('Profile')
      expect(linkTexts).not.toContain('Logout')
    })
  })

  describe('User Interactions', () => {
    test('calls logout action when logout button clicked', async () => {
      store = createMockStore(true, { username: 'testuser' })
      router = createMockRouter('Dashboard')

      wrapper = mount(App, {
        global: {
          plugins: [store, router]
        }
      })

      await router.isReady()
      await wrapper.vm.$nextTick()

      const logoutButton = wrapper.find('.logout-btn')
      await logoutButton.trigger('click')

      expect(store.dispatch).toHaveBeenCalledWith('logout')
    })

    test('brand link navigates to dashboard', async () => {
      store = createMockStore(true, { username: 'testuser' })
      router = createMockRouter('Profile')

      wrapper = mount(App, {
        global: {
          plugins: [store, router]
        }
      })

      await router.isReady()
      await wrapper.vm.$nextTick()

      const brandLink = wrapper.find('.brand-link')
      expect(brandLink.attributes('href')).toBe('/')
    })
  })

  describe('Route-based Rendering', () => {
    test('applies correct CSS class on login page', async () => {
      store = createMockStore(false)
      router = createMockRouter('Login')

      wrapper = mount(App, {
        global: {
          plugins: [store, router]
        }
      })

      await router.isReady()
      await wrapper.vm.$nextTick()

      expect(wrapper.find('.main-content').classes()).toContain('no-nav')
    })

    test('does not apply no-nav class on other pages', async () => {
      store = createMockStore(true)
      router = createMockRouter('Dashboard')

      wrapper = mount(App, {
        global: {
          plugins: [store, router]
        }
      })

      await router.isReady()
      await wrapper.vm.$nextTick()

      expect(wrapper.find('.main-content').classes()).not.toContain('no-nav')
    })
  })

  describe('Computed Properties', () => {
    test('isLoginPage returns true on login route', async () => {
      store = createMockStore(false)
      router = createMockRouter('Login')

      wrapper = mount(App, {
        global: {
          plugins: [store, router]
        }
      })

      await router.isReady()
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.isLoginPage).toBe(true)
    })

    test('isLoginPage returns false on other routes', async () => {
      store = createMockStore(true)
      router = createMockRouter('Dashboard')

      wrapper = mount(App, {
        global: {
          plugins: [store, router]
        }
      })

      await router.isReady()
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.isLoginPage).toBe(false)
    })
  })

  describe('Authentication State Changes', () => {
    test('updates navigation when authentication state changes', async () => {
      store = createMockStore(false)
      router = createMockRouter('Dashboard')

      wrapper = mount(App, {
        global: {
          plugins: [store, router]
        }
      })

      await router.isReady()
      await wrapper.vm.$nextTick()

      expect(wrapper.findAll('.nav-item').map(link => link.text())).toContain('Login')

      store.state.token = 'test-token'
      store.state.user = { username: 'testuser' }
      await wrapper.vm.$nextTick()

      const navLinks = wrapper.findAll('.nav-item')
      const linkTexts = navLinks.map(link => link.text())

      expect(linkTexts).toContain('Dashboard')
      expect(linkTexts).toContain('Logout')
      expect(linkTexts).not.toContain('Login')
    })
  })
})
