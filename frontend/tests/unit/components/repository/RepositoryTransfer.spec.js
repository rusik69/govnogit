import { mount } from '@vue/test-utils'
import { createStore } from 'vuex'
import RepositoryTransfer from '@/components/repository/RepositoryTransfer.vue'
import organizationService from '@/services/organization'
import repositoryService from '@/services/repository'

// Mock the services
jest.mock('@/services/organization', () => ({
  getUserOrganizations: jest.fn()
}))

jest.mock('@/services/repository', () => ({
  searchUsers: jest.fn()
}))

describe('RepositoryTransfer.vue', () => {
  let wrapper
  let store

  const mockUser = {
    id: 1,
    username: 'testuser',
    email: 'test@example.com',
    avatar_url: 'https://example.com/avatar.jpg'
  }

  const mockRepository = {
    id: 1,
    name: 'test-repo',
    description: 'Test repository',
    owner_type: 'user',
    owner_id: 1,
    owner: {
      username: 'testuser',
      avatar_url: 'https://example.com/avatar.jpg'
    }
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

  const mockUsers = [
    {
      id: 2,
      username: 'anotheruser',
      email: 'another@example.com',
      avatar_url: 'https://example.com/another-avatar.jpg'
    },
    {
      id: 3,
      username: 'thirduser',
      email: 'third@example.com'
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

    repositoryService.searchUsers.mockResolvedValue({
      success: true,
      data: mockUsers
    })
  })

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount()
    }
    jest.clearAllMocks()
  })

  const createWrapper = (props = {}) => {
    return mount(RepositoryTransfer, {
      props: {
        repository: mockRepository,
        loading: false,
        ...props
      },
      global: {
        plugins: [store]
      }
    })
  }

  describe('Component Initialization', () => {
    it('should display current repository owner', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      expect(wrapper.text()).toContain('testuser')
      expect(wrapper.text()).toContain('Personal')
    })

    it('should display organization owner for org repositories', async () => {
      const orgRepository = {
        ...mockRepository,
        owner_type: 'organization',
        organization: {
          name: 'test-org',
          avatar_url: 'https://example.com/org-avatar.jpg'
        }
      }

      wrapper = createWrapper({ repository: orgRepository })
      await wrapper.vm.$nextTick()

      expect(wrapper.text()).toContain('test-org')
      expect(wrapper.text()).toContain('Organization')
    })

    it('should load available organizations on mount', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      expect(organizationService.getUserOrganizations).toHaveBeenCalled()
      expect(wrapper.vm.availableOrganizations).toHaveLength(2)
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

      // Should only show organizations where user has owner or admin role
      expect(wrapper.vm.availableOrganizations).toHaveLength(2)
      expect(wrapper.vm.availableOrganizations.map(org => org.name)).toEqual(['test-org', 'another-org'])
    })
  })

  describe('Transfer Target Selection', () => {
    it('should default to user transfer type', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      const userRadio = wrapper.find('input[value="user"]')
      expect(userRadio.element.checked).toBe(true)
    })

    it('should show username input when user type is selected', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      const usernameInput = wrapper.find('#target-username')
      expect(usernameInput.exists()).toBe(true)
    })

    it('should show organization list when organization type is selected', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      const orgRadio = wrapper.find('input[value="organization"]')
      await orgRadio.setChecked(true)
      await wrapper.vm.$nextTick()

      const orgList = wrapper.find('.organization-list')
      expect(orgList.exists()).toBe(true)

      const orgOptions = wrapper.findAll('.organization-option')
      expect(orgOptions).toHaveLength(2)
    })

    it('should clear target data when switching transfer types', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      // Set username
      await wrapper.find('#target-username').setValue('testuser')
      expect(wrapper.vm.transferData.targetUsername).toBe('testuser')

      // Switch to organization
      const orgRadio = wrapper.find('input[value="organization"]')
      await orgRadio.setChecked(true)

      expect(wrapper.vm.transferData.targetUsername).toBe('')
      expect(wrapper.vm.transferData.targetId).toBe(null)
    })
  })

  describe('User Search', () => {
    it('should search users when typing in username field', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      const usernameInput = wrapper.find('#target-username')
      await usernameInput.setValue('ano')

      // Wait for debounced search
      await new Promise(resolve => setTimeout(resolve, 350))

      expect(repositoryService.searchUsers).toHaveBeenCalledWith('ano')
    })

    it('should display search results', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      const usernameInput = wrapper.find('#target-username')
      await usernameInput.setValue('ano')

      // Trigger search manually
      await wrapper.vm.searchUsers()
      await wrapper.vm.$nextTick()

      const searchResults = wrapper.find('.search-results')
      expect(searchResults.exists()).toBe(true)

      const resultItems = wrapper.findAll('.search-result')
      expect(resultItems).toHaveLength(2)
    })

    it('should select user from search results', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      const usernameInput = wrapper.find('#target-username')
      await usernameInput.setValue('ano')

      await wrapper.vm.searchUsers()
      await wrapper.vm.$nextTick()

      const firstResult = wrapper.find('.search-result')
      await firstResult.trigger('click')

      expect(wrapper.vm.transferData.targetUsername).toBe('anotheruser')
      expect(wrapper.vm.transferData.targetId).toBe(2)
    })

    it('should filter out current user from search results', async () => {
      const usersIncludingCurrent = [
        ...mockUsers,
        mockUser
      ]

      repositoryService.searchUsers.mockResolvedValue({
        success: true,
        data: usersIncludingCurrent
      })

      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      await wrapper.vm.searchUsers()
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.userSearchResults).toHaveLength(2)
      expect(wrapper.vm.userSearchResults.map(u => u.id)).not.toContain(mockUser.id)
    })

    it('should not search with less than 2 characters', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      const usernameInput = wrapper.find('#target-username')
      await usernameInput.setValue('a')

      await wrapper.vm.searchUsers()

      expect(repositoryService.searchUsers).not.toHaveBeenCalled()
      expect(wrapper.vm.userSearchResults).toHaveLength(0)
    })
  })

  describe('Form Validation', () => {
    it('should require target selection', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.canTransfer).toBe(false)

      const transferButton = wrapper.find('.btn-danger')
      expect(transferButton.element.disabled).toBe(true)
    })

    it('should require confirmation checkbox', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      // Set target
      await wrapper.find('#target-username').setValue('anotheruser')
      wrapper.vm.transferData.targetId = 2

      expect(wrapper.vm.canTransfer).toBe(false)

      // Check confirmation
      await wrapper.find('input[type="checkbox"]').setChecked(true)

      expect(wrapper.vm.canTransfer).toBe(false) // Still need confirmation text
    })

    it('should require confirmation text to match repository name', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      // Set all required fields
      await wrapper.find('#target-username').setValue('anotheruser')
      wrapper.vm.transferData.targetId = 2
      await wrapper.find('input[type="checkbox"]').setChecked(true)
      await wrapper.find('#confirmation-text').setValue('wrong-name')

      expect(wrapper.vm.canTransfer).toBe(false)

      // Set correct confirmation text
      await wrapper.find('#confirmation-text').setValue('test-repo')

      expect(wrapper.vm.canTransfer).toBe(true)
    })

    it('should enable transfer button when all conditions are met', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      // Set all required fields
      await wrapper.find('#target-username').setValue('anotheruser')
      wrapper.vm.transferData.targetId = 2
      await wrapper.find('input[type="checkbox"]').setChecked(true)
      await wrapper.find('#confirmation-text').setValue('test-repo')
      await wrapper.vm.$nextTick()

      const transferButton = wrapper.find('.btn-danger')
      expect(transferButton.element.disabled).toBe(false)
    })
  })

  describe('Transfer Submission', () => {
    it('should emit transfer event with correct data for user transfer', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      // Set up form
      await wrapper.find('#target-username').setValue('anotheruser')
      wrapper.vm.transferData.targetId = 2
      await wrapper.find('input[type="checkbox"]').setChecked(true)
      await wrapper.find('#confirmation-text').setValue('test-repo')

      const transferSpy = jest.fn()
      wrapper.vm.$emit = transferSpy

      await wrapper.find('form').trigger('submit.prevent')

      expect(transferSpy).toHaveBeenCalledWith('transfer', {
        targetType: 'user',
        targetId: 2,
        targetUsername: 'anotheruser'
      })
    })

    it('should emit transfer event with correct data for organization transfer', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      // Switch to organization transfer
      const orgRadio = wrapper.find('input[value="organization"]')
      await orgRadio.setChecked(true)

      // Select organization
      const orgOption = wrapper.find('input[type="radio"][value="1"]')
      await orgOption.setChecked(true)

      // Complete form
      await wrapper.find('input[type="checkbox"]').setChecked(true)
      await wrapper.find('#confirmation-text').setValue('test-repo')

      const transferSpy = jest.fn()
      wrapper.vm.$emit = transferSpy

      await wrapper.find('form').trigger('submit.prevent')

      expect(transferSpy).toHaveBeenCalledWith('transfer', {
        targetType: 'organization',
        targetId: 1
      })
    })

    it('should not submit if form is invalid', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      const transferSpy = jest.fn()
      wrapper.vm.$emit = transferSpy

      await wrapper.find('form').trigger('submit.prevent')

      expect(transferSpy).not.toHaveBeenCalled()
    })
  })

  describe('Warning and Confirmation', () => {
    it('should display important warnings', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      expect(wrapper.text()).toContain('This action cannot be undone')
      expect(wrapper.text()).toContain('You will lose admin access')
      expect(wrapper.text()).toContain('All collaborators and settings will be preserved')
    })

    it('should require typing repository name for confirmation', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      const confirmationLabel = wrapper.find('label[for="confirmation-text"]')
      expect(confirmationLabel.text()).toContain('Type "test-repo" to confirm')
    })
  })

  describe('Error Handling', () => {
    it('should handle user search errors gracefully', async () => {
      repositoryService.searchUsers.mockRejectedValue(new Error('Network error'))

      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      const usernameInput = wrapper.find('#target-username')
      await usernameInput.setValue('test')

      await wrapper.vm.searchUsers()

      // Should not crash and should not show results
      expect(wrapper.vm.userSearchResults).toHaveLength(0)
    })

    it('should handle organization loading errors gracefully', async () => {
      organizationService.getUserOrganizations.mockRejectedValue(new Error('Network error'))

      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      // Should still render without crashing
      expect(wrapper.vm.availableOrganizations).toHaveLength(0)
    })
  })

  describe('Accessibility', () => {
    it('should have proper form labels and structure', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()

      // Check for proper labels
      const usernameLabel = wrapper.find('label[for="target-username"]')
      expect(usernameLabel.exists()).toBe(true)

      const confirmationLabel = wrapper.find('label[for="confirmation-text"]')
      expect(confirmationLabel.exists()).toBe(true)

      // Check for proper radio button groups
      const radioButtons = wrapper.findAll('input[type="radio"]')
      expect(radioButtons.length).toBeGreaterThan(0)
    })

    it('should have proper button states and loading indicators', async () => {
      wrapper = createWrapper({ loading: true })
      await wrapper.vm.$nextTick()

      const transferButton = wrapper.find('.btn-danger')
      expect(transferButton.text()).toContain('Transferring...')
      expect(transferButton.element.disabled).toBe(true)
    })
  })
})
