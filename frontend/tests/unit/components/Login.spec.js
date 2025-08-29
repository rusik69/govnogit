import { mount } from '@vue/test-utils'
import { createStore } from 'vuex'
import Login from '@/views/Login.vue'

const createMockStore = (isAuthenticated = false) => {
  return createStore({
    state: {
      token: isAuthenticated ? 'test-token' : null,
      user: isAuthenticated ? { id: 1, username: 'testuser' } : null,
      loading: false,
      error: null
    },
    getters: {
      isAuthenticated: state => !!state.token
    },
    actions: {
      login: jest.fn(() => Promise.resolve({ success: true })),
      register: jest.fn(() => Promise.resolve({ success: true }))
    }
  })
}

const mockRouter = {
  push: jest.fn()
}

describe('Login Component', () => {
  let wrapper
  let store

  beforeEach(() => {
    store = createMockStore()
    wrapper = mount(Login, {
      global: {
        plugins: [store],
        mocks: {
          $router: mockRouter
        }
      }
    })
  })

  afterEach(() => {
    wrapper.unmount()
    jest.clearAllMocks()
  })

  describe('Component Rendering', () => {
    test('renders login form correctly', () => {
      expect(wrapper.find('h1').text()).toBe('Govnogit')
      expect(wrapper.find('input#username').exists()).toBe(true)
      expect(wrapper.find('input#password').exists()).toBe(true)
      expect(wrapper.find('button[type="submit"]').exists()).toBe(true)
    })

    test('shows sign up link', () => {
      const signUpLink = wrapper.find('a')
      expect(signUpLink.text()).toBe('Sign up')
    })

    test('does not show registration modal initially', () => {
      expect(wrapper.find('.modal').exists()).toBe(false)
    })
  })

  describe('User Interactions', () => {
    test('updates username input', async () => {
      const usernameInput = wrapper.find('input#username')
      await usernameInput.setValue('testuser')

      expect(wrapper.vm.credentials.username).toBe('testuser')
    })

    test('updates password input', async () => {
      const passwordInput = wrapper.find('input#password')
      await passwordInput.setValue('password123')

      expect(wrapper.vm.credentials.password).toBe('password123')
    })

    test('opens registration modal when sign up clicked', async () => {
      const signUpLink = wrapper.find('a')
      await signUpLink.trigger('click')

      expect(wrapper.vm.showRegister).toBe(true)
      expect(wrapper.find('.modal').exists()).toBe(true)
    })

    test('closes registration modal when cancel clicked', async () => {
      wrapper.vm.showRegister = true
      await wrapper.vm.$nextTick()

      const cancelButton = wrapper.find('.btn-secondary')
      await cancelButton.trigger('click')

      expect(wrapper.vm.showRegister).toBe(false)
    })
  })

  describe('Form Submission', () => {
    test('calls login action on form submit', async () => {
      wrapper.vm.credentials = { username: 'testuser', password: 'password123' }

      const form = wrapper.find('form')
      await form.trigger('submit.prevent')

      expect(store.dispatch).toHaveBeenCalledWith('login', {
        username: 'testuser',
        password: 'password123'
      })
    })

    test('redirects to dashboard on successful login', async () => {
      store.dispatch.mockResolvedValue({ success: true })
      wrapper.vm.credentials = { username: 'testuser', password: 'password123' }

      await wrapper.vm.handleLogin()

      expect(mockRouter.push).toHaveBeenCalledWith('/')
    })

    test('shows error message on failed login', async () => {
      store.dispatch.mockResolvedValue({ success: false, error: 'Invalid credentials' })
      wrapper.vm.credentials = { username: 'testuser', password: 'wrong' }

      await wrapper.vm.handleLogin()

      expect(wrapper.vm.error).toBe('Invalid credentials')
    })

    test('shows loading state during login', async () => {
      let resolveLogin
      store.dispatch.mockReturnValue(new Promise(resolve => {
        resolveLogin = resolve
      }))

      const promise = wrapper.vm.handleLogin()
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.loading).toBe(true)
      expect(wrapper.find('button[type="submit"]').text()).toBe('Signing in...')

      resolveLogin({ success: true })
      await promise

      expect(wrapper.vm.loading).toBe(false)
    })
  })

  describe('Registration Flow', () => {
    beforeEach(async () => {
      wrapper.vm.showRegister = true
      await wrapper.vm.$nextTick()
    })

    test('renders registration form', () => {
      expect(wrapper.find('h3').text()).toBe('Create Account')
      expect(wrapper.find('input#reg-username').exists()).toBe(true)
      expect(wrapper.find('input#reg-email').exists()).toBe(true)
      expect(wrapper.find('input#reg-password').exists()).toBe(true)
      expect(wrapper.find('input#reg-confirm-password').exists()).toBe(true)
    })

    test('validates password confirmation', async () => {
      wrapper.vm.registerData = {
        username: 'newuser',
        email: 'test@example.com',
        password: 'password123',
        confirmPassword: 'different'
      }

      await wrapper.vm.handleRegister()

      expect(wrapper.vm.registerError).toBe('Passwords do not match')
    })

    test('calls register action with correct data', async () => {
      wrapper.vm.registerData = {
        username: 'newuser',
        email: 'test@example.com',
        password: 'password123',
        confirmPassword: 'password123'
      }

      await wrapper.vm.handleRegister()

      expect(store.dispatch).toHaveBeenCalledWith('register', {
        username: 'newuser',
        email: 'test@example.com',
        password: 'password123'
      })
    })

    test('closes modal on successful registration', async () => {
      store.dispatch.mockResolvedValue({ success: true })
      wrapper.vm.registerData = {
        username: 'newuser',
        email: 'test@example.com',
        password: 'password123',
        confirmPassword: 'password123'
      }

      await wrapper.vm.handleRegister()

      expect(wrapper.vm.showRegister).toBe(false)
      expect(wrapper.vm.credentials.username).toBe('newuser')
    })
  })

  describe('Authentication State', () => {
    test('redirects to dashboard if already authenticated', async () => {
      const authenticatedStore = createMockStore(true)
      const authenticatedWrapper = mount(Login, {
        global: {
          plugins: [authenticatedStore],
          mocks: {
            $router: mockRouter
          }
        }
      })

      await authenticatedWrapper.vm.$nextTick()

      expect(mockRouter.push).toHaveBeenCalledWith('/')
      authenticatedWrapper.unmount()
    })
  })
})
