import { mount } from '@vue/test-utils'
import { createStore } from 'vuex'
import RepositoryForm from '@/components/repository/RepositoryForm.vue'
import organizationService from '@/services/organization'

// Mock the organization service
jest.mock('@/services/organization', () => ({
  getUserOrganizations: jest.fn()
}))

describe('RepositoryForm.vue', () => {
  let wrapper
  let store

  const mockUser = {
    id: 1,
    username: 'testuser',
    email: 'test@example.com',
    avatar_url: 'https://example.com/avatar.jpg'
  }

  const mockOrganizations = [
    {
      id: 1,
      name: 'test-org',
      description: 'Test Organization',
      avatar_url: 'https://example.com/org-avatar.jpg',
      role: 'owner'
    },
    {
      id: 2,
      name: 'another-org',
      description: 'Another Organization',
      role: 'admin'
    }
  ]

  beforeEach(() => {
    store = createStore({
      state: {
        user: mockUser
      }
    })

    organizationService.getUserOrganizations.mockResolvedValue({
      success: true,
      data: mockOrganizations
    })
  })

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount()
    }
    jest.clearAllMocks()
  })

  const createWrapper = (props = {}) => {
    return mount(RepositoryForm, {
      props: {
        loading: false,
        error: null,
        allowNameChange: false,
        ...props
      },
      global: {
        plugins: [store]
      }
    })
  }

  describe('Organization Ownership Selection', () => {
    it('should display user as default owner option', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      const userOption = wrapper.find('input[value="user"]')
      expect(userOption.exists()).toBe(true)
      expect(userOption.element.checked).toBe(true)

      const ownerName = wrapper.find('.owner-name')
      expect(ownerName.text()).toBe(mockUser.username)
    })

    it('should load and display user organizations', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0)) // Wait for async operations

      expect(organizationService.getUserOrganizations).toHaveBeenCalled()

      const orgOptions = wrapper.findAll('.organization-options .owner-option')
      expect(orgOptions).toHaveLength(mockOrganizations.length)

      expect(wrapper.text()).toContain('test-org')
      expect(wrapper.text()).toContain('another-org')
    })

    it('should update owner prefix when organization is selected', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      // Select organization
      const orgRadio = wrapper.findAll('input[value="organization"]')[0]
      await orgRadio.setValue(true)
      await orgRadio.trigger('change')

      expect(wrapper.vm.ownerPrefix).toBe('test-org')

      const prefix = wrapper.find('.input-prefix')
      expect(prefix.text()).toBe('test-org/')
    })

    it('should include organization data in form submission', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      // Fill form data
      await wrapper.find('#repo-name').setValue('test-repo')
      await wrapper.find('#repo-description').setValue('Test repository')

      // Select organization
      const orgRadio = wrapper.findAll('input[value="organization"]')[0]
      await orgRadio.setValue(true)
      await orgRadio.trigger('change')

      // Submit form
      const submitSpy = jest.fn()
      wrapper.vm.$emit = submitSpy

      await wrapper.find('form').trigger('submit.prevent')

      expect(submitSpy).toHaveBeenCalledWith('submit', expect.objectContaining({
        name: 'test-repo',
        description: 'Test repository',
        ownerType: 'organization',
        ownerId: mockOrganizations[0].id
      }))
    })

    it('should not show organization options in edit mode', async () => {
      const mockRepository = {
        id: 1,
        name: 'existing-repo',
        description: 'Existing repository',
        visibility: 'private',
        owner_type: 'user'
      }

      wrapper = createWrapper({ repository: mockRepository })
      await wrapper.vm.$nextTick()

      const ownerSelector = wrapper.find('.owner-selector')
      expect(ownerSelector.exists()).toBe(false)
    })

    it('should filter organizations by user role', async () => {
      const orgsWithDifferentRoles = [
        ...mockOrganizations,
        {
          id: 3,
          name: 'guest-org',
          description: 'Guest Organization',
          role: 'guest'
        }
      ]

      organizationService.getUserOrganizations.mockResolvedValue({
        success: true,
        data: orgsWithDifferentRoles
      })

      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      // Should only show organizations where user has owner, admin, or maintainer role
      expect(wrapper.vm.userOrganizations).toHaveLength(2)
      expect(wrapper.vm.userOrganizations.map(org => org.name)).toEqual(['test-org', 'another-org'])
    })
  })

  describe('Form Validation', () => {
    it('should validate repository name', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      const nameInput = wrapper.find('#repo-name')

      // Test empty name
      await nameInput.setValue('')
      await nameInput.trigger('blur')

      expect(wrapper.vm.hasError('name')).toBe(true)
      expect(wrapper.find('.error-message').text()).toContain('Repository name is required')
    })

    it('should validate repository name format', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      const nameInput = wrapper.find('#repo-name')

      // Test invalid characters
      await nameInput.setValue('invalid name!')
      await nameInput.trigger('blur')

      expect(wrapper.vm.hasError('name')).toBe(true)
      expect(wrapper.find('.error-message').text()).toContain('can only contain letters, numbers, dots, hyphens, and underscores')
    })

    it('should prevent form submission with invalid data', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      const submitButton = wrapper.find('[data-testid="create-button"]')
      expect(submitButton.element.disabled).toBe(true)

      // Add valid name
      await wrapper.find('#repo-name').setValue('valid-repo-name')
      await wrapper.vm.$nextTick()

      expect(submitButton.element.disabled).toBe(false)
    })
  })

  describe('Repository Initialization Options', () => {
    it('should show initialization options for new repositories', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      expect(wrapper.text()).toContain('Initialize Repository')
      expect(wrapper.find('input[type="checkbox"]').exists()).toBe(true)
      expect(wrapper.find('#gitignore-template').exists()).toBe(true)
      expect(wrapper.find('#license-template').exists()).toBe(true)
    })

    it('should not show initialization options for existing repositories', async () => {
      const mockRepository = {
        id: 1,
        name: 'existing-repo',
        description: 'Existing repository',
        visibility: 'private'
      }

      wrapper = createWrapper({ repository: mockRepository })
      await wrapper.vm.$nextTick()

      expect(wrapper.text()).not.toContain('Initialize Repository')
      expect(wrapper.text()).toContain('Repository Settings')
    })

    it('should include initialization options in form submission', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      // Fill form data
      await wrapper.find('#repo-name').setValue('test-repo')

      // Set initialization options
      await wrapper.find('input[type="checkbox"]').setChecked(true)
      await wrapper.find('#gitignore-template').setValue('Node')
      await wrapper.find('#license-template').setValue('mit')
      await wrapper.find('#default-branch').setValue('develop')

      const submitSpy = jest.fn()
      wrapper.vm.$emit = submitSpy

      await wrapper.find('form').trigger('submit.prevent')

      expect(submitSpy).toHaveBeenCalledWith('submit', expect.objectContaining({
        initializeWithReadme: true,
        gitignoreTemplate: 'Node',
        licenseTemplate: 'mit',
        defaultBranch: 'develop'
      }))
    })
  })

  describe('Error Handling', () => {
    it('should display global error message', async () => {
      wrapper = createWrapper({ error: 'Something went wrong' })
      await wrapper.vm.$nextTick()

      const errorAlert = wrapper.find('.alert-error')
      expect(errorAlert.exists()).toBe(true)
      expect(errorAlert.text()).toBe('Something went wrong')
    })

    it('should handle organization loading failure gracefully', async () => {
      organizationService.getUserOrganizations.mockRejectedValue(new Error('Network error'))

      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      // Should still show user option even if organizations fail to load
      const userOption = wrapper.find('input[value="user"]')
      expect(userOption.exists()).toBe(true)
      expect(wrapper.vm.userOrganizations).toHaveLength(0)
    })
  })

  describe('Accessibility', () => {
    it('should have proper labels and form structure', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      // Check for proper labels
      const nameLabel = wrapper.find('label[for="repo-name"]')
      expect(nameLabel.exists()).toBe(true)
      expect(nameLabel.text()).toContain('Repository Name')

      const descLabel = wrapper.find('label[for="repo-description"]')
      expect(descLabel.exists()).toBe(true)

      // Check for required field indicators
      expect(wrapper.text()).toContain('*')
    })

    it('should have proper radio button groups', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      const radioButtons = wrapper.findAll('input[type="radio"]')
      expect(radioButtons.length).toBeGreaterThan(0)

      // All radio buttons should have the same name for proper grouping
      const ownerTypeRadios = wrapper.findAll('input[name="ownerType"], input[v-model="formData.ownerType"]')
      expect(ownerTypeRadios.length).toBeGreaterThan(0)
    })
  })
})
