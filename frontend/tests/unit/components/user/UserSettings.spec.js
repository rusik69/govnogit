import { describe, it, expect, beforeEach, jest } from '@jest/globals'
import { mount } from '@vue/test-utils'
import { createStore } from 'vuex'
import { createRouter, createWebHistory } from 'vue-router'
import UserSettings from '@/components/user/UserSettings.vue'
import * as errorHandler from '@/composables/useErrorHandler'
import api from '@/services/api'

// Mock API
jest.mock('@/services/api')

// Mock error handler
jest.mock('@/composables/useErrorHandler', () => ({
  useErrorHandler: () => ({
    handleError: jest.fn(),
    handleSuccess: jest.fn()
  })
}))

describe('UserSettings.vue', () => {
  let store
  let router
  let wrapper
  let mockHandleError
  let mockHandleSuccess

  const mockUser = {
    id: 1,
    username: 'testuser',
    email: 'test@example.com',
    full_name: 'Test User'
  }

  const mockSettings = {
    profile_public: true,
    show_email: false,
    show_activity: true,
    email_notifications: true,
    repository_updates: true,
    organization_invites: true
  }

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks()

    mockHandleError = jest.fn()
    mockHandleSuccess = jest.fn()

    errorHandler.useErrorHandler.mockReturnValue({
      handleError: mockHandleError,
      handleSuccess: mockHandleSuccess
    })

    // Create store
    store = createStore({
      state: {
        user: mockUser
      },
      mutations: {
        SET_USER: (state, user) => {
          state.user = { ...state.user, ...user }
        }
      },
      actions: {
        logout: jest.fn()
      }
    })

    // Create router
    router = createRouter({
      history: createWebHistory(),
      routes: [
        { path: '/', component: { template: '<div>Home</div>' } }
      ]
    })

    // Mock API responses
    api.get.mockResolvedValue({ data: mockSettings })
    api.put.mockResolvedValue({ data: mockUser })
    api.delete.mockResolvedValue({})
  })

  const createWrapper = () => {
    return mount(UserSettings, {
      global: {
        plugins: [store, router],
        stubs: {
          Teleport: true
        }
      }
    })
  }

  describe('Component Rendering', () => {
    it('renders settings sections correctly', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      expect(wrapper.find('h2').text()).toBe('Account Settings')
      expect(wrapper.findAll('.settings-section')).toHaveLength(5) // Account, Password, Privacy, Notifications, Danger Zone
    })

    it('loads user settings on mount', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      expect(api.get).toHaveBeenCalledWith('/auth/settings')
    })

    it('populates form fields with user data', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      const usernameInput = wrapper.find('#username')
      const emailInput = wrapper.find('#email')

      expect(usernameInput.element.value).toBe(mockUser.username)
      expect(emailInput.element.value).toBe(mockUser.email)
      expect(usernameInput.attributes('disabled')).toBeDefined()
    })
  })

  describe('Account Information Update', () => {
    beforeEach(async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
    })

    it('updates email successfully', async () => {
      const newEmail = 'newemail@example.com'
      const emailInput = wrapper.find('#email')

      await emailInput.setValue(newEmail)

      const form = wrapper.find('form')
      await form.trigger('submit')

      expect(api.put).toHaveBeenCalledWith('/auth/account', {
        email: newEmail
      })
      expect(mockHandleSuccess).toHaveBeenCalledWith('Account information updated successfully')
    })

    it('validates email format', async () => {
      const emailInput = wrapper.find('#email')

      await emailInput.setValue('invalid-email')
      await emailInput.trigger('blur')

      expect(wrapper.find('.invalid-feedback').text()).toContain('valid email address')
    })

    it('disables save button when email is invalid', async () => {
      const emailInput = wrapper.find('#email')
      await emailInput.setValue('invalid-email')

      const saveButton = wrapper.find('button[type="submit"]')
      expect(saveButton.attributes('disabled')).toBeDefined()
    })
  })

  describe('Password Change', () => {
    beforeEach(async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
    })

    it('changes password successfully', async () => {
      const passwordForm = wrapper.findAll('form')[1] // Second form is password form
      const currentPasswordInput = wrapper.find('#currentPassword')
      const newPasswordInput = wrapper.find('#newPassword')
      const confirmPasswordInput = wrapper.find('#confirmPassword')

      await currentPasswordInput.setValue('currentpass123')
      await newPasswordInput.setValue('NewPass123!')
      await confirmPasswordInput.setValue('NewPass123!')

      await passwordForm.trigger('submit')

      expect(api.put).toHaveBeenCalledWith('/auth/password', {
        current_password: 'currentpass123',
        new_password: 'NewPass123!'
      })
      expect(mockHandleSuccess).toHaveBeenCalledWith('Password changed successfully')
    })

    it('validates password strength', async () => {
      const newPasswordInput = wrapper.find('#newPassword')

      // Test weak password
      await newPasswordInput.setValue('weak')
      expect(wrapper.find('.strength-text').text()).toContain('Missing')

      // Test strong password
      await newPasswordInput.setValue('StrongPass123!')
      expect(wrapper.find('.strength-text').text()).toBe('Strong')
    })

    it('validates password confirmation match', async () => {
      const newPasswordInput = wrapper.find('#newPassword')
      const confirmPasswordInput = wrapper.find('#confirmPassword')

      await newPasswordInput.setValue('NewPass123!')
      await confirmPasswordInput.setValue('DifferentPass123!')
      await confirmPasswordInput.trigger('blur')

      expect(wrapper.find('.invalid-feedback').text()).toContain('Passwords do not match')
    })

    it('toggles password visibility', async () => {
      const currentPasswordInput = wrapper.find('#currentPassword')
      const toggleButton = wrapper.findAll('.password-toggle')[0]

      expect(currentPasswordInput.attributes('type')).toBe('password')

      await toggleButton.trigger('click')
      expect(currentPasswordInput.attributes('type')).toBe('text')

      await toggleButton.trigger('click')
      expect(currentPasswordInput.attributes('type')).toBe('password')
    })

    it('clears password form after successful change', async () => {
      const passwordForm = wrapper.findAll('form')[1]
      const currentPasswordInput = wrapper.find('#currentPassword')
      const newPasswordInput = wrapper.find('#newPassword')
      const confirmPasswordInput = wrapper.find('#confirmPassword')

      await currentPasswordInput.setValue('currentpass123')
      await newPasswordInput.setValue('NewPass123!')
      await confirmPasswordInput.setValue('NewPass123!')

      await passwordForm.trigger('submit')
      await wrapper.vm.$nextTick()

      expect(currentPasswordInput.element.value).toBe('')
      expect(newPasswordInput.element.value).toBe('')
      expect(confirmPasswordInput.element.value).toBe('')
    })
  })

  describe('Privacy Settings', () => {
    beforeEach(async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
    })

    it('updates privacy settings successfully', async () => {
      const privacyForm = wrapper.findAll('form')[2] // Third form is privacy form
      const checkboxes = wrapper.findAll('.checkbox-input')

      // Toggle some checkboxes
      await checkboxes[0].setChecked(false) // profilePublic
      await checkboxes[1].setChecked(true)  // showEmail

      await privacyForm.trigger('submit')

      expect(api.put).toHaveBeenCalledWith('/auth/settings/privacy', {
        profile_public: false,
        show_email: true,
        show_activity: true
      })
      expect(mockHandleSuccess).toHaveBeenCalledWith('Privacy settings updated successfully')
    })

    it('displays checkbox states correctly', async () => {
      const checkboxes = wrapper.findAll('.checkbox-input')

      expect(checkboxes[0].element.checked).toBe(true)  // profilePublic
      expect(checkboxes[1].element.checked).toBe(false) // showEmail
      expect(checkboxes[2].element.checked).toBe(true)  // showActivity
    })
  })

  describe('Notification Settings', () => {
    beforeEach(async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
    })

    it('updates notification settings successfully', async () => {
      const notificationForm = wrapper.findAll('form')[3] // Fourth form is notification form
      const checkboxes = wrapper.findAll('.checkbox-input').slice(3) // Last 3 checkboxes

      // Toggle some checkboxes
      await checkboxes[0].setChecked(false) // emailNotifications

      await notificationForm.trigger('submit')

      expect(api.put).toHaveBeenCalledWith('/auth/settings/notifications', {
        email_notifications: false,
        repository_updates: true,
        organization_invites: true
      })
      expect(mockHandleSuccess).toHaveBeenCalledWith('Notification settings updated successfully')
    })
  })

  describe('Account Deletion', () => {
    beforeEach(async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
    })

    it('shows delete confirmation modal', async () => {
      const deleteButton = wrapper.find('.btn-danger')
      await deleteButton.trigger('click')

      expect(wrapper.find('.modal-overlay').exists()).toBe(true)
      expect(wrapper.find('.modal-content h3').text()).toBe('Delete Account')
    })

    it('requires username confirmation for deletion', async () => {
      const deleteButton = wrapper.find('.btn-danger')
      await deleteButton.trigger('click')

      const confirmButton = wrapper.find('.modal-footer .btn-danger')
      expect(confirmButton.attributes('disabled')).toBeDefined()

      const confirmInput = wrapper.find('.modal-body input')
      await confirmInput.setValue('wrongusername')
      expect(confirmButton.attributes('disabled')).toBeDefined()

      await confirmInput.setValue(mockUser.username)
      expect(confirmButton.attributes('disabled')).toBeUndefined()
    })

    it('deletes account successfully', async () => {
      const deleteButton = wrapper.find('.btn-danger')
      await deleteButton.trigger('click')

      const confirmInput = wrapper.find('.modal-body input')
      await confirmInput.setValue(mockUser.username)

      const confirmButton = wrapper.find('.modal-footer .btn-danger')
      await confirmButton.trigger('click')

      expect(api.delete).toHaveBeenCalledWith('/auth/account')
      expect(store.dispatch).toHaveBeenCalledWith('logout')
    })

    it('closes modal when cancel is clicked', async () => {
      const deleteButton = wrapper.find('.btn-danger')
      await deleteButton.trigger('click')

      const cancelButton = wrapper.find('.modal-footer .btn-secondary')
      await cancelButton.trigger('click')

      expect(wrapper.find('.modal-overlay').exists()).toBe(false)
    })

    it('closes modal when overlay is clicked', async () => {
      const deleteButton = wrapper.find('.btn-danger')
      await deleteButton.trigger('click')

      const overlay = wrapper.find('.modal-overlay')
      await overlay.trigger('click')

      expect(wrapper.find('.modal-overlay').exists()).toBe(false)
    })
  })

  describe('Error Handling', () => {
    beforeEach(async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
    })

    it('handles account update errors', async () => {
      const error = new Error('Update failed')
      api.put.mockRejectedValueOnce(error)

      const form = wrapper.find('form')
      await form.trigger('submit')

      expect(mockHandleError).toHaveBeenCalledWith(error, { showToast: true })
    })

    it('handles password change errors', async () => {
      const error = new Error('Password change failed')
      api.put.mockRejectedValueOnce(error)

      const passwordForm = wrapper.findAll('form')[1]
      const currentPasswordInput = wrapper.find('#currentPassword')
      const newPasswordInput = wrapper.find('#newPassword')
      const confirmPasswordInput = wrapper.find('#confirmPassword')

      await currentPasswordInput.setValue('currentpass123')
      await newPasswordInput.setValue('NewPass123!')
      await confirmPasswordInput.setValue('NewPass123!')

      await passwordForm.trigger('submit')

      expect(mockHandleError).toHaveBeenCalledWith(error, { showToast: true })
    })

    it('handles settings loading errors gracefully', async () => {
      api.get.mockRejectedValueOnce(new Error('Settings load failed'))

      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      // Should not crash and should use default values
      expect(wrapper.exists()).toBe(true)
    })
  })

  describe('Form Validation', () => {
    beforeEach(async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
    })

    it('validates required fields', async () => {
      const emailInput = wrapper.find('#email')
      await emailInput.setValue('')

      const saveButton = wrapper.find('button[type="submit"]')
      expect(saveButton.attributes('disabled')).toBeDefined()
    })

    it('validates password requirements', async () => {
      const newPasswordInput = wrapper.find('#newPassword')

      // Test various invalid passwords
      const invalidPasswords = ['short', 'nouppercase123', 'NOLOWERCASE123', 'NoNumbers!']

      for (const password of invalidPasswords) {
        await newPasswordInput.setValue(password)
        const strengthText = wrapper.find('.strength-text').text()
        expect(strengthText).toContain('Missing')
      }
    })
  })

  describe('Loading States', () => {
    beforeEach(async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
    })

    it('shows loading state during account update', async () => {
      // Mock a delayed response
      api.put.mockImplementationOnce(() => new Promise(resolve => setTimeout(resolve, 100)))

      const form = wrapper.find('form')
      await form.trigger('submit')

      const saveButton = wrapper.find('button[type="submit"]')
      expect(saveButton.text()).toBe('Saving...')
      expect(saveButton.attributes('disabled')).toBeDefined()
    })

    it('shows loading state during password change', async () => {
      api.put.mockImplementationOnce(() => new Promise(resolve => setTimeout(resolve, 100)))

      const passwordForm = wrapper.findAll('form')[1]
      const currentPasswordInput = wrapper.find('#currentPassword')
      const newPasswordInput = wrapper.find('#newPassword')
      const confirmPasswordInput = wrapper.find('#confirmPassword')

      await currentPasswordInput.setValue('currentpass123')
      await newPasswordInput.setValue('NewPass123!')
      await confirmPasswordInput.setValue('NewPass123!')

      await passwordForm.trigger('submit')

      const saveButton = passwordForm.find('button[type="submit"]')
      expect(saveButton.text()).toBe('Changing Password...')
    })
  })

  describe('Accessibility', () => {
    beforeEach(async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
    })

    it('has proper form labels', () => {
      const labels = wrapper.findAll('.form-label')
      expect(labels.length).toBeGreaterThan(0)

      labels.forEach(label => {
        expect(label.attributes('for')).toBeTruthy()
      })
    })

    it('has proper ARIA labels for password toggle buttons', () => {
      const toggleButtons = wrapper.findAll('.password-toggle')
      toggleButtons.forEach(button => {
        expect(button.attributes('aria-label')).toBeTruthy()
      })
    })

    it('has proper modal accessibility', async () => {
      const deleteButton = wrapper.find('.btn-danger')
      await deleteButton.trigger('click')

      const closeButton = wrapper.find('.modal-close')
      expect(closeButton.exists()).toBe(true)
    })
  })

  describe('Responsive Behavior', () => {
    it('renders correctly on mobile devices', async () => {
      // Mock mobile viewport
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 480
      })

      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      expect(wrapper.find('.user-settings').exists()).toBe(true)
    })
  })
})
