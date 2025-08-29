import { describe, it, expect, beforeEach, jest } from '@jest/globals'
import { mount } from '@vue/test-utils'
import { createStore } from 'vuex'
import UserProfile from '@/components/user/UserProfile.vue'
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

describe('UserProfile.vue', () => {
  let store
  let wrapper
  let mockHandleError
  let mockHandleSuccess

  const mockUser = {
    id: 1,
    username: 'testuser',
    email: 'test@example.com',
    full_name: 'Test User',
    bio: 'Test bio',
    location: 'Test City',
    website: 'https://test.com',
    avatar_url: 'https://example.com/avatar.jpg',
    created_at: '2023-01-01T00:00:00Z'
  }

  const mockUserStats = {
    repositories: 5,
    commits: 42,
    organizations: 2,
    followers: 10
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
          state.user = user
        }
      }
    })

    // Mock API responses
    api.get.mockResolvedValue({ data: mockUserStats })
    api.put.mockResolvedValue({ data: mockUser })
    api.post.mockResolvedValue({ data: { avatar_url: 'new-avatar.jpg' } })
  })

  const createWrapper = (props = {}) => {
    return mount(UserProfile, {
      props,
      global: {
        plugins: [store],
        stubs: {
          Teleport: true
        }
      }
    })
  }

  describe('Component Rendering', () => {
    it('renders user profile information correctly', async () => {
      wrapper = createWrapper({ user: mockUser })
      await wrapper.vm.$nextTick()

      expect(wrapper.find('.profile-name').text()).toBe(mockUser.full_name)
      expect(wrapper.find('.profile-username').text()).toBe(`@${mockUser.username}`)
      expect(wrapper.find('.profile-bio').text()).toBe(mockUser.bio)

      const metaItems = wrapper.findAll('.meta-item')
      expect(metaItems.some(item => item.text().includes(mockUser.location))).toBe(true)
      expect(metaItems.some(item => item.text().includes(mockUser.website))).toBe(true)
    })

    it('displays avatar when avatar_url is provided', async () => {
      wrapper = createWrapper({ user: mockUser })
      await wrapper.vm.$nextTick()

      const avatar = wrapper.find('.avatar')
      expect(avatar.exists()).toBe(true)
      expect(avatar.attributes('src')).toBe(mockUser.avatar_url)
      expect(avatar.attributes('alt')).toContain(mockUser.full_name)
    })

    it('displays avatar placeholder when no avatar_url', async () => {
      const userWithoutAvatar = { ...mockUser, avatar_url: '' }
      wrapper = createWrapper({ user: userWithoutAvatar })
      await wrapper.vm.$nextTick()

      const placeholder = wrapper.find('.avatar-placeholder')
      expect(placeholder.exists()).toBe(true)
      expect(placeholder.text()).toBe('TU') // Test User initials
    })

    it('shows edit button for own profile', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      const editButton = wrapper.find('button:contains("Edit Profile")')
      expect(editButton.exists()).toBe(true)
    })

    it('hides edit button for other users profile', async () => {
      wrapper = createWrapper({ userId: 2, user: { ...mockUser, id: 2 } })
      await wrapper.vm.$nextTick()

      const editButton = wrapper.find('button:contains("Edit Profile")')
      expect(editButton.exists()).toBe(false)
    })
  })

  describe('Edit Mode', () => {
    beforeEach(async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
    })

    it('enters edit mode when edit button is clicked', async () => {
      const editButton = wrapper.find('button:contains("Edit Profile")')
      await editButton.trigger('click')

      expect(wrapper.find('.edit-form').exists()).toBe(true)
      expect(wrapper.find('button:contains("Save Changes")').exists()).toBe(true)
      expect(wrapper.find('button:contains("Cancel")').exists()).toBe(true)
    })

    it('populates form fields with current user data in edit mode', async () => {
      const editButton = wrapper.find('button:contains("Edit Profile")')
      await editButton.trigger('click')

      const fullNameInput = wrapper.find('#fullName')
      const bioInput = wrapper.find('#bio')
      const locationInput = wrapper.find('#location')
      const websiteInput = wrapper.find('#website')

      expect(fullNameInput.element.value).toBe(mockUser.full_name)
      expect(bioInput.element.value).toBe(mockUser.bio)
      expect(locationInput.element.value).toBe(mockUser.location)
      expect(websiteInput.element.value).toBe(mockUser.website)
    })

    it('cancels edit mode and restores original data', async () => {
      const editButton = wrapper.find('button:contains("Edit Profile")')
      await editButton.trigger('click')

      // Modify form data
      const fullNameInput = wrapper.find('#fullName')
      await fullNameInput.setValue('Modified Name')

      // Cancel edit
      const cancelButton = wrapper.find('button:contains("Cancel")')
      await cancelButton.trigger('click')

      expect(wrapper.find('.edit-form').exists()).toBe(false)
      expect(wrapper.find('.profile-name').text()).toBe(mockUser.full_name)
    })
  })

  describe('Form Validation', () => {
    beforeEach(async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      const editButton = wrapper.find('button:contains("Edit Profile")')
      await editButton.trigger('click')
    })

    it('validates full name length', async () => {
      const fullNameInput = wrapper.find('#fullName')

      // Test too long name
      const longName = 'a'.repeat(101)
      await fullNameInput.setValue(longName)
      await fullNameInput.trigger('blur')

      expect(wrapper.find('.invalid-feedback').text()).toContain('must be no more than 100 characters')
    })

    it('validates bio length', async () => {
      const bioInput = wrapper.find('#bio')

      // Test too long bio
      const longBio = 'a'.repeat(501)
      await bioInput.setValue(longBio)
      await bioInput.trigger('blur')

      expect(wrapper.find('.invalid-feedback').text()).toContain('must be no more than 500 characters')
    })

    it('validates website URL format', async () => {
      const websiteInput = wrapper.find('#website')

      // Test invalid URL
      await websiteInput.setValue('invalid-url')
      await websiteInput.trigger('blur')

      expect(wrapper.find('.invalid-feedback').text()).toContain('valid URL')
    })

    it('disables save button when form is invalid', async () => {
      const websiteInput = wrapper.find('#website')
      await websiteInput.setValue('invalid-url')

      const saveButton = wrapper.find('button:contains("Save Changes")')
      expect(saveButton.attributes('disabled')).toBeDefined()
    })
  })

  describe('Profile Update', () => {
    beforeEach(async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      const editButton = wrapper.find('button:contains("Edit Profile")')
      await editButton.trigger('click')
    })

    it('saves profile changes successfully', async () => {
      const updatedData = {
        full_name: 'Updated Name',
        bio: 'Updated bio',
        location: 'Updated City',
        website: 'https://updated.com'
      }

      // Fill form
      await wrapper.find('#fullName').setValue(updatedData.full_name)
      await wrapper.find('#bio').setValue(updatedData.bio)
      await wrapper.find('#location').setValue(updatedData.location)
      await wrapper.find('#website').setValue(updatedData.website)

      // Submit form
      const saveButton = wrapper.find('button:contains("Save Changes")')
      await saveButton.trigger('click')

      expect(api.put).toHaveBeenCalledWith('/auth/profile', {
        full_name: updatedData.full_name,
        bio: updatedData.bio,
        location: updatedData.location,
        website: updatedData.website
      })

      expect(mockHandleSuccess).toHaveBeenCalledWith('Profile updated successfully')
    })

    it('handles profile update errors', async () => {
      const error = new Error('Update failed')
      api.put.mockRejectedValueOnce(error)

      const saveButton = wrapper.find('button:contains("Save Changes")')
      await saveButton.trigger('click')

      expect(mockHandleError).toHaveBeenCalledWith(error, { showToast: true })
    })

    it('emits profile-updated event on successful save', async () => {
      const saveButton = wrapper.find('button:contains("Save Changes")')
      await saveButton.trigger('click')

      expect(wrapper.emitted('profile-updated')).toBeTruthy()
    })
  })

  describe('Avatar Upload', () => {
    beforeEach(async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      const editButton = wrapper.find('button:contains("Edit Profile")')
      await editButton.trigger('click')
    })

    it('triggers file input when avatar upload button is clicked', async () => {
      const avatarUploadBtn = wrapper.find('.avatar-upload-btn')
      const fileInput = wrapper.find('.avatar-input')

      const clickSpy = jest.spyOn(fileInput.element, 'click')
      await avatarUploadBtn.trigger('click')

      expect(clickSpy).toHaveBeenCalled()
    })

    it('uploads avatar file successfully', async () => {
      const file = new File(['avatar'], 'avatar.jpg', { type: 'image/jpeg' })
      const fileInput = wrapper.find('.avatar-input')

      Object.defineProperty(fileInput.element, 'files', {
        value: [file],
        writable: false
      })

      await fileInput.trigger('change')

      expect(api.post).toHaveBeenCalledWith('/auth/avatar', expect.any(FormData), {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: expect.any(Function)
      })

      expect(mockHandleSuccess).toHaveBeenCalledWith('Avatar updated successfully')
    })

    it('validates file type for avatar upload', async () => {
      const file = new File(['document'], 'document.pdf', { type: 'application/pdf' })
      const fileInput = wrapper.find('.avatar-input')

      Object.defineProperty(fileInput.element, 'files', {
        value: [file],
        writable: false
      })

      await fileInput.trigger('change')

      expect(mockHandleError).toHaveBeenCalledWith('Please select a valid image file', { showToast: true })
      expect(api.post).not.toHaveBeenCalled()
    })

    it('validates file size for avatar upload', async () => {
      // Create a file larger than 5MB
      const largeFile = new File(['x'.repeat(6 * 1024 * 1024)], 'large.jpg', { type: 'image/jpeg' })
      const fileInput = wrapper.find('.avatar-input')

      Object.defineProperty(fileInput.element, 'files', {
        value: [largeFile],
        writable: false
      })

      await fileInput.trigger('change')

      expect(mockHandleError).toHaveBeenCalledWith('Image size must be less than 5MB', { showToast: true })
      expect(api.post).not.toHaveBeenCalled()
    })
  })

  describe('User Statistics', () => {
    it('loads and displays user statistics', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      expect(api.get).toHaveBeenCalledWith(`/users/${mockUser.id}/stats`)

      const statItems = wrapper.findAll('.stat-item')
      expect(statItems[0].find('.stat-number').text()).toBe('5')
      expect(statItems[1].find('.stat-number').text()).toBe('42')
      expect(statItems[2].find('.stat-number').text()).toBe('2')
      expect(statItems[3].find('.stat-number').text()).toBe('10')
    })

    it('handles stats loading errors gracefully', async () => {
      api.get.mockRejectedValueOnce(new Error('Stats failed'))

      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      // Should not crash and should show default values
      const statItems = wrapper.findAll('.stat-item')
      expect(statItems[0].find('.stat-number').text()).toBe('0')
    })
  })

  describe('Utility Functions', () => {
    beforeEach(async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
    })

    it('generates correct initials from full name', () => {
      expect(wrapper.vm.getInitials('John Doe')).toBe('JD')
      expect(wrapper.vm.getInitials('Jane')).toBe('J')
      expect(wrapper.vm.getInitials('Mary Jane Watson')).toBe('MJ')
      expect(wrapper.vm.getInitials('')).toBe('?')
    })

    it('formats dates correctly', () => {
      const date = '2023-01-15T10:30:00Z'
      const formatted = wrapper.vm.formatDate(date)
      expect(formatted).toBe('January 2023')
    })

    it('formats website URLs correctly', () => {
      expect(wrapper.vm.formatWebsiteUrl('https://example.com')).toBe('https://example.com')
      expect(wrapper.vm.formatWebsiteUrl('example.com')).toBe('https://example.com')
      expect(wrapper.vm.formatWebsiteUrl('')).toBe('')
    })
  })

  describe('Responsive Behavior', () => {
    it('applies mobile styles correctly', async () => {
      // Mock mobile viewport
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 480
      })

      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      // Test that component renders without errors on mobile
      expect(wrapper.find('.user-profile').exists()).toBe(true)
    })
  })

  describe('Accessibility', () => {
    beforeEach(async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
    })

    it('has proper ARIA labels for avatar upload button', async () => {
      const editButton = wrapper.find('button:contains("Edit Profile")')
      await editButton.trigger('click')

      const avatarUploadBtn = wrapper.find('.avatar-upload-btn')
      expect(avatarUploadBtn.attributes('aria-label')).toBe('Upload new avatar')
    })

    it('has proper alt text for avatar image', () => {
      const avatar = wrapper.find('.avatar')
      expect(avatar.attributes('alt')).toContain(mockUser.full_name)
    })

    it('has proper form labels', async () => {
      const editButton = wrapper.find('button:contains("Edit Profile")')
      await editButton.trigger('click')

      const labels = wrapper.findAll('.form-label')
      expect(labels.length).toBeGreaterThan(0)

      labels.forEach(label => {
        expect(label.attributes('for')).toBeTruthy()
      })
    })
  })
})
