import { mount } from '@vue/test-utils'
import RegisterForm from '@/components/auth/RegisterForm.vue'

describe('RegisterForm Component', () => {
  let wrapper

  beforeEach(() => {
    wrapper = mount(RegisterForm, {
      props: {
        loading: false,
        error: null
      }
    })
  })

  afterEach(() => {
    wrapper.unmount()
  })

  describe('Component Rendering', () => {
    test('renders registration form correctly', () => {
      expect(wrapper.find('h2').text()).toBe('Create Account')
      expect(wrapper.find('#register-username').exists()).toBe(true)
      expect(wrapper.find('#register-email').exists()).toBe(true)
      expect(wrapper.find('#register-password').exists()).toBe(true)
      expect(wrapper.find('#register-confirm-password').exists()).toBe(true)
      expect(wrapper.find('button[type="submit"]').exists()).toBe(true)
    })

    test('shows error message when provided', async () => {
      await wrapper.setProps({ error: 'Registration failed' })

      expect(wrapper.find('.alert-error').text()).toBe('Registration failed')
    })

    test('does not show error message when no error', () => {
      expect(wrapper.find('.alert-error').exists()).toBe(false)
    })

    test('shows password strength indicators', () => {
      expect(wrapper.find('.strength-indicators').exists()).toBe(true)
      expect(wrapper.findAll('.strength-indicator')).toHaveLength(4)
    })

    test('shows terms and conditions checkbox', () => {
      expect(wrapper.find('.terms-group').exists()).toBe(true)
      expect(wrapper.find('input[type="checkbox"]').exists()).toBe(true)
    })
  })

  describe('Form Validation', () => {
    test('validates required username', async () => {
      const usernameInput = wrapper.find('#register-username')
      await usernameInput.setValue('')
      await usernameInput.trigger('blur')

      expect(wrapper.vm.hasError('username')).toBe(true)
      expect(wrapper.find('.error-message').text()).toContain('required')
    })

    test('validates username format', async () => {
      const usernameInput = wrapper.find('#register-username')
      await usernameInput.setValue('invalid@username')
      await usernameInput.trigger('blur')

      expect(wrapper.vm.hasError('username')).toBe(true)
      expect(wrapper.find('.error-message').text()).toContain('letters, numbers, underscores, and hyphens')
    })

    test('validates username length', async () => {
      const usernameInput = wrapper.find('#register-username')
      await usernameInput.setValue('ab')
      await usernameInput.trigger('blur')

      expect(wrapper.vm.hasError('username')).toBe(true)
      expect(wrapper.find('.error-message').text()).toContain('at least 3 characters')
    })

    test('validates email format', async () => {
      const emailInput = wrapper.find('#register-email')
      await emailInput.setValue('invalid-email')
      await emailInput.trigger('blur')

      expect(wrapper.vm.hasError('email')).toBe(true)
      expect(wrapper.find('.error-message').text()).toContain('valid email address')
    })

    test('validates password strength', async () => {
      const passwordInput = wrapper.find('#register-password')
      await passwordInput.setValue('weak')
      await passwordInput.trigger('blur')

      expect(wrapper.vm.hasError('password')).toBe(true)
      expect(wrapper.find('.error-message').text()).toContain('at least 8 characters')
    })

    test('validates password confirmation match', async () => {
      await wrapper.setData({
        formData: {
          username: 'testuser',
          email: 'test@example.com',
          password: 'Password123',
          confirmPassword: 'Different123'
        }
      })

      const confirmInput = wrapper.find('#register-confirm-password')
      await confirmInput.trigger('blur')

      expect(wrapper.vm.hasError('confirmPassword')).toBe(true)
      expect(wrapper.find('.error-message').text()).toContain('do not match')
    })

    test('clears validation errors on input', async () => {
      const usernameInput = wrapper.find('#register-username')
      await usernameInput.setValue('')
      await usernameInput.trigger('blur')

      expect(wrapper.vm.hasError('username')).toBe(true)

      await usernameInput.setValue('validuser')
      await usernameInput.trigger('input')

      expect(wrapper.vm.hasError('username')).toBe(false)
    })
  })

  describe('Password Strength Indicators', () => {
    test('shows strength indicators correctly', async () => {
      const passwordInput = wrapper.find('#register-password')
      await passwordInput.setValue('Password123')

      await wrapper.vm.$nextTick()

      expect(wrapper.vm.passwordStrength.length).toBe(true)
      expect(wrapper.vm.passwordStrength.lowercase).toBe(true)
      expect(wrapper.vm.passwordStrength.uppercase).toBe(true)
      expect(wrapper.vm.passwordStrength.number).toBe(true)
    })

    test('updates strength indicators as password changes', async () => {
      const passwordInput = wrapper.find('#register-password')

      await passwordInput.setValue('weak')
      expect(wrapper.vm.passwordStrength.length).toBe(false)
      expect(wrapper.vm.passwordStrength.uppercase).toBe(false)

      await passwordInput.setValue('StrongPassword123')
      expect(wrapper.vm.passwordStrength.length).toBe(true)
      expect(wrapper.vm.passwordStrength.lowercase).toBe(true)
      expect(wrapper.vm.passwordStrength.uppercase).toBe(true)
      expect(wrapper.vm.passwordStrength.number).toBe(true)
    })
  })

  describe('Password Visibility Toggle', () => {
    test('toggles password visibility', async () => {
      const passwordInput = wrapper.find('#register-password')
      const toggleButton = wrapper.find('.password-toggle')

      expect(passwordInput.attributes('type')).toBe('password')
      expect(wrapper.vm.showPassword).toBe(false)

      await toggleButton.trigger('click')

      expect(passwordInput.attributes('type')).toBe('text')
      expect(wrapper.vm.showPassword).toBe(true)
    })

    test('toggles confirm password visibility independently', async () => {
      const confirmInput = wrapper.find('#register-confirm-password')
      const toggleButtons = wrapper.findAll('.password-toggle')
      const confirmToggle = toggleButtons[1]

      expect(confirmInput.attributes('type')).toBe('password')
      expect(wrapper.vm.showConfirmPassword).toBe(false)

      await confirmToggle.trigger('click')

      expect(confirmInput.attributes('type')).toBe('text')
      expect(wrapper.vm.showConfirmPassword).toBe(true)
    })
  })

  describe('Form Submission', () => {
    test('emits register event with correct data on valid form', async () => {
      await wrapper.setData({
        formData: {
          username: 'testuser',
          email: 'test@example.com',
          password: 'Password123',
          confirmPassword: 'Password123'
        },
        acceptTerms: true
      })

      const form = wrapper.find('form')
      await form.trigger('submit.prevent')

      expect(wrapper.emitted().register).toBeTruthy()
      expect(wrapper.emitted().register[0]).toEqual([{
        username: 'testuser',
        email: 'test@example.com',
        password: 'Password123'
      }])
    })

    test('does not submit when form is invalid', async () => {
      await wrapper.setData({
        formData: {
          username: '',
          email: 'invalid-email',
          password: 'weak',
          confirmPassword: 'different'
        }
      })

      const form = wrapper.find('form')
      await form.trigger('submit.prevent')

      expect(wrapper.emitted().register).toBeFalsy()
    })

    test('requires terms acceptance', async () => {
      await wrapper.setData({
        formData: {
          username: 'testuser',
          email: 'test@example.com',
          password: 'Password123',
          confirmPassword: 'Password123'
        },
        acceptTerms: false
      })

      const form = wrapper.find('form')
      await form.trigger('submit.prevent')

      expect(wrapper.vm.showTermsError).toBe(true)
      expect(wrapper.emitted().register).toBeFalsy()
    })

    test('trims username and email before submission', async () => {
      await wrapper.setData({
        formData: {
          username: '  testuser  ',
          email: '  test@example.com  ',
          password: 'Password123',
          confirmPassword: 'Password123'
        },
        acceptTerms: true
      })

      const form = wrapper.find('form')
      await form.trigger('submit.prevent')

      expect(wrapper.emitted().register[0]).toEqual([{
        username: 'testuser',
        email: 'test@example.com',
        password: 'Password123'
      }])
    })
  })

  describe('User Interactions', () => {
    test('updates form data on input', async () => {
      const usernameInput = wrapper.find('#register-username')
      await usernameInput.setValue('newuser')

      expect(wrapper.vm.formData.username).toBe('newuser')
    })

    test('toggles terms acceptance', async () => {
      const termsCheckbox = wrapper.find('input[type="checkbox"]')

      expect(wrapper.vm.acceptTerms).toBe(false)

      await termsCheckbox.setChecked(true)

      expect(wrapper.vm.acceptTerms).toBe(true)
    })

    test('emits cancel event when cancel button clicked', async () => {
      const cancelButton = wrapper.find('.btn-secondary')
      await cancelButton.trigger('click')

      expect(wrapper.emitted().cancel).toBeTruthy()
    })

    test('emits switch-to-login event when link clicked', async () => {
      const loginLink = wrapper.find('.form-footer a')
      await loginLink.trigger('click')

      expect(wrapper.emitted()['switch-to-login']).toBeTruthy()
    })
  })

  describe('Loading State', () => {
    test('disables form when loading', async () => {
      await wrapper.setProps({ loading: true })

      expect(wrapper.find('#register-username').attributes('disabled')).toBeDefined()
      expect(wrapper.find('#register-email').attributes('disabled')).toBeDefined()
      expect(wrapper.find('#register-password').attributes('disabled')).toBeDefined()
      expect(wrapper.find('#register-confirm-password').attributes('disabled')).toBeDefined()
      expect(wrapper.find('button[type="submit"]').attributes('disabled')).toBeDefined()
      expect(wrapper.find('button[type="submit"]').text()).toBe('Creating Account...')
    })

    test('enables form when not loading', () => {
      expect(wrapper.find('#register-username').attributes('disabled')).toBeUndefined()
      expect(wrapper.find('button[type="submit"]').text()).toBe('Create Account')
    })
  })

  describe('Form Validation Computed Properties', () => {
    test('isFormValid returns true for valid form', async () => {
      await wrapper.setData({
        formData: {
          username: 'testuser',
          email: 'test@example.com',
          password: 'Password123',
          confirmPassword: 'Password123'
        },
        acceptTerms: true
      })

      expect(wrapper.vm.isFormValid).toBe(true)
    })

    test('isFormValid returns false for invalid form', async () => {
      await wrapper.setData({
        formData: {
          username: '',
          email: 'invalid',
          password: 'weak',
          confirmPassword: 'different'
        },
        acceptTerms: false
      })

      expect(wrapper.vm.isFormValid).toBe(false)
    })
  })

  describe('Reset Functionality', () => {
    test('resetForm clears all data', async () => {
      await wrapper.setData({
        formData: {
          username: 'testuser',
          email: 'test@example.com',
          password: 'Password123',
          confirmPassword: 'Password123'
        },
        acceptTerms: true,
        validationErrors: { username: 'Error' },
        showPassword: true,
        showTermsError: true
      })

      wrapper.vm.resetForm()

      expect(wrapper.vm.formData).toEqual({
        username: '',
        email: '',
        password: '',
        confirmPassword: ''
      })
      expect(wrapper.vm.acceptTerms).toBe(false)
      expect(wrapper.vm.validationErrors).toEqual({})
      expect(wrapper.vm.showPassword).toBe(false)
      expect(wrapper.vm.showTermsError).toBe(false)
    })
  })
})
