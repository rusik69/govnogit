import { mount } from '@vue/test-utils'
import { createStore } from 'vuex'
import { createRouter, createWebHistory } from 'vue-router'
import Login from '@/views/Login.vue'

describe('Login.vue', () => {
  let wrapper
  let store
  let router
  let mockLoginAction

  const createWrapper = (storeState = {}) => {
    mockLoginAction = jest.fn()

    store = createStore({
      state: {
        loading: false,
        error: null,
        ...storeState
      },
      getters: {
        isLoading: (state) => state.loading,
        hasError: (state) => !!state.error
      },
      actions: {
        login: mockLoginAction
      }
    })

    router = createRouter({
      history: createWebHistory(),
      routes: [
        { path: '/login', name: 'Login', component: Login },
        { path: '/dashboard', name: 'Dashboard', component: { template: '<div>Dashboard</div>' } }
      ]
    })

    return mount(Login, {
      global: {
        plugins: [store, router]
      }
    })
  }

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount()
    }
    jest.clearAllMocks()
  })

  describe('rendering', () => {
    beforeEach(() => {
      wrapper = createWrapper()
    })

    it('renders login form correctly', () => {
      expect(wrapper.find('.login-container').exists()).toBe(true)
      expect(wrapper.find('.login-card').exists()).toBe(true)
      expect(wrapper.find('.login-title').text()).toBe('Login to Govnogit')
    })

    it('renders username input field', () => {
      const usernameInput = wrapper.find('#username')
      expect(usernameInput.exists()).toBe(true)
      expect(usernameInput.attributes('type')).toBe('text')
      expect(usernameInput.attributes('required')).toBeDefined()
      expect(usernameInput.attributes('autocomplete')).toBe('username')
    })

    it('renders password input field', () => {
      const passwordInput = wrapper.find('#password')
      expect(passwordInput.exists()).toBe(true)
      expect(passwordInput.attributes('type')).toBe('password')
      expect(passwordInput.attributes('required')).toBeDefined()
      expect(passwordInput.attributes('autocomplete')).toBe('current-password')
    })

    it('renders submit button', () => {
      const submitButton = wrapper.find('.login-button')
      expect(submitButton.exists()).toBe(true)
      expect(submitButton.text()).toBe('Login')
      expect(submitButton.attributes('type')).toBe('submit')
    })
  })

  describe('form validation', () => {
    beforeEach(() => {
      wrapper = createWrapper()
    })

    it('disables submit button when form is invalid', async () => {
      const submitButton = wrapper.find('.login-button')
      expect(submitButton.attributes('disabled')).toBeDefined()
    })

    it('enables submit button when form is valid', async () => {
      const usernameInput = wrapper.find('#username')
      const passwordInput = wrapper.find('#password')

      await usernameInput.setValue('testuser')
      await passwordInput.setValue('testpass')

      const submitButton = wrapper.find('.login-button')
      expect(submitButton.attributes('disabled')).toBeUndefined()
    })

    it('validates minimum input requirements', async () => {
      const usernameInput = wrapper.find('#username')
      const passwordInput = wrapper.find('#password')

      // Only username filled
      await usernameInput.setValue('testuser')
      expect(wrapper.find('.login-button').attributes('disabled')).toBeDefined()

      // Only password filled
      await usernameInput.setValue('')
      await passwordInput.setValue('testpass')
      expect(wrapper.find('.login-button').attributes('disabled')).toBeDefined()

      // Both filled
      await usernameInput.setValue('testuser')
      await passwordInput.setValue('testpass')
      expect(wrapper.find('.login-button').attributes('disabled')).toBeUndefined()
    })
  })

  describe('form submission', () => {
    beforeEach(() => {
      wrapper = createWrapper()
    })

    it('calls login action on form submit', async () => {
      const form = wrapper.find('.login-form')
      const usernameInput = wrapper.find('#username')
      const passwordInput = wrapper.find('#password')

      await usernameInput.setValue('testuser')
      await passwordInput.setValue('testpass')

      mockLoginAction.mockResolvedValue({ success: true })

      await form.trigger('submit.prevent')

      expect(mockLoginAction).toHaveBeenCalledWith(
        expect.any(Object), // context
        {
          username: 'testuser',
          password: 'testpass'
        }
      )
    })

    it('redirects to dashboard on successful login', async () => {
      const routerPushSpy = jest.spyOn(router, 'push')
      const form = wrapper.find('.login-form')
      const usernameInput = wrapper.find('#username')
      const passwordInput = wrapper.find('#password')

      await usernameInput.setValue('testuser')
      await passwordInput.setValue('testpass')

      mockLoginAction.mockResolvedValue({ success: true })

      await form.trigger('submit.prevent')
      await wrapper.vm.$nextTick()

      expect(routerPushSpy).toHaveBeenCalledWith('/dashboard')
    })

    it('displays error message on failed login', async () => {
      const form = wrapper.find('.login-form')
      const usernameInput = wrapper.find('#username')
      const passwordInput = wrapper.find('#password')

      await usernameInput.setValue('testuser')
      await passwordInput.setValue('wrongpass')

      mockLoginAction.mockResolvedValue({
        success: false,
        error: 'Invalid credentials'
      })

      await form.trigger('submit.prevent')
      await wrapper.vm.$nextTick()

      const errorMessage = wrapper.find('.error-message')
      expect(errorMessage.exists()).toBe(true)
      expect(errorMessage.text()).toBe('Invalid credentials')
    })

    it('clears error message on new submission', async () => {
      const form = wrapper.find('.login-form')
      const usernameInput = wrapper.find('#username')
      const passwordInput = wrapper.find('#password')

      await usernameInput.setValue('testuser')
      await passwordInput.setValue('wrongpass')

      // First failed attempt
      mockLoginAction.mockResolvedValueOnce({
        success: false,
        error: 'Invalid credentials'
      })

      await form.trigger('submit.prevent')
      await wrapper.vm.$nextTick()

      expect(wrapper.find('.error-message').exists()).toBe(true)

      // Second successful attempt
      mockLoginAction.mockResolvedValueOnce({ success: true })

      await form.trigger('submit.prevent')
      await wrapper.vm.$nextTick()

      expect(wrapper.find('.error-message').exists()).toBe(false)
    })
  })

  describe('loading state', () => {
    it('disables form inputs when loading', () => {
      wrapper = createWrapper({ loading: true })

      const usernameInput = wrapper.find('#username')
      const passwordInput = wrapper.find('#password')
      const submitButton = wrapper.find('.login-button')

      expect(usernameInput.attributes('disabled')).toBeDefined()
      expect(passwordInput.attributes('disabled')).toBeDefined()
      expect(submitButton.attributes('disabled')).toBeDefined()
    })

    it('shows loading text on submit button when loading', () => {
      wrapper = createWrapper({ loading: true })

      const submitButton = wrapper.find('.login-button')
      expect(submitButton.text()).toBe('Logging in...')
    })

    it('enables form inputs when not loading', () => {
      wrapper = createWrapper({ loading: false })

      const usernameInput = wrapper.find('#username')
      const passwordInput = wrapper.find('#password')

      expect(usernameInput.attributes('disabled')).toBeUndefined()
      expect(passwordInput.attributes('disabled')).toBeUndefined()
    })
  })

  describe('accessibility', () => {
    beforeEach(() => {
      wrapper = createWrapper()
    })

    it('has proper form labels', () => {
      const usernameLabel = wrapper.find('label[for="username"]')
      const passwordLabel = wrapper.find('label[for="password"]')

      expect(usernameLabel.exists()).toBe(true)
      expect(passwordLabel.exists()).toBe(true)
      expect(usernameLabel.text()).toBe('Username')
      expect(passwordLabel.text()).toBe('Password')
    })

    it('has proper ARIA attributes for error messages', async () => {
      mockLoginAction.mockResolvedValue({
        success: false,
        error: 'Test error'
      })

      const form = wrapper.find('.login-form')
      await form.trigger('submit.prevent')
      await wrapper.vm.$nextTick()

      const errorMessage = wrapper.find('.error-message')
      expect(errorMessage.attributes('role')).toBe('alert')
    })

    it('associates form inputs with labels correctly', () => {
      const usernameInput = wrapper.find('#username')
      const passwordInput = wrapper.find('#password')
      const usernameLabel = wrapper.find('label[for="username"]')
      const passwordLabel = wrapper.find('label[for="password"]')

      expect(usernameInput.attributes('id')).toBe('username')
      expect(passwordInput.attributes('id')).toBe('password')
      expect(usernameLabel.attributes('for')).toBe('username')
      expect(passwordLabel.attributes('for')).toBe('password')
    })
  })

  describe('responsive design', () => {
    beforeEach(() => {
      wrapper = createWrapper()
    })

    it('renders mobile-friendly layout', () => {
      const container = wrapper.find('.login-container')
      const card = wrapper.find('.login-card')

      expect(container.exists()).toBe(true)
      expect(card.exists()).toBe(true)

      // Check for responsive classes/structure
      expect(container.classes()).toContain('login-container')
      expect(card.classes()).toContain('login-card')
    })
  })
})
