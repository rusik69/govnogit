import { mount } from '@vue/test-utils'
import { createStore } from 'vuex'
import Repository from '@/views/Repository.vue'
import repositoryService from '@/services/repository'

// Mock the repository service
jest.mock('@/services/repository', () => ({
  getRepository: jest.fn(),
  getRepositoryFiles: jest.fn(),
  getRepositoryCommits: jest.fn(),
  getRepositoryBranches: jest.fn(),
  getRepositoryPermissions: jest.fn(),
  transferRepository: jest.fn()
}))

// Mock child components
jest.mock('@/components/repository/FileViewer.vue', () => ({
  name: 'FileViewer',
  template: '<div>FileViewer</div>'
}))

jest.mock('@/components/repository/FileTree.vue', () => ({
  name: 'FileTree',
  template: '<div>FileTree</div>'
}))

jest.mock('@/components/repository/CommitHistory.vue', () => ({
  name: 'CommitHistory',
  template: '<div>CommitHistory</div>'
}))

jest.mock('@/components/repository/CommitDiffViewer.vue', () => ({
  name: 'CommitDiffViewer',
  template: '<div>CommitDiffViewer</div>'
}))

jest.mock('@/components/repository/RepositoryTransfer.vue', () => ({
  name: 'RepositoryTransfer',
  template: '<div>RepositoryTransfer</div>',
  emits: ['transfer', 'cancel']
}))

describe('Repository.vue', () => {
  let wrapper
  let store

  const mockUser = {
    id: 1,
    username: 'testuser',
    email: 'test@example.com',
    avatar_url: 'https://example.com/avatar.jpg'
  }

  const mockUserRepository = {
    id: 1,
    name: 'test-repo',
    description: 'Test repository',
    visibility: 'public',
    owner_type: 'user',
    owner_id: 1,
    owner: {
      username: 'testuser',
      avatar_url: 'https://example.com/avatar.jpg'
    },
    size: 1048576,
    language: 'JavaScript'
  }

  const mockOrgRepository = {
    id: 2,
    name: 'org-repo',
    description: 'Organization repository',
    visibility: 'private',
    owner_type: 'organization',
    owner_id: 1,
    organization: {
      name: 'test-org',
      avatar_url: 'https://example.com/org-avatar.jpg'
    },
    size: 2097152,
    language: 'TypeScript'
  }

  const mockPermissions = {
    role: 'admin',
    can_read: true,
    can_write: true,
    can_admin: true
  }

  beforeEach(() => {
    store = createStore({
      state: {
        user: mockUser
      },
      actions: {
        fetchRepository: jest.fn(),
        fetchRepositoryFiles: jest.fn(),
        fetchRepositoryCommits: jest.fn(),
        fetchRepositoryBranches: jest.fn()
      }
    })

    // Setup default mocks
    repositoryService.getRepository.mockResolvedValue({
      success: true,
      data: mockUserRepository
    })

    repositoryService.getRepositoryPermissions.mockResolvedValue({
      success: true,
      data: mockPermissions
    })

    repositoryService.transferRepository.mockResolvedValue({
      success: true,
      data: { message: 'Repository transferred successfully' }
    })
  })

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount()
    }
    jest.clearAllMocks()
  })

  const createWrapper = (props = {}) => {
    return mount(Repository, {
      props: {
        id: '1',
        ...props
      },
      global: {
        plugins: [store],
        stubs: {
          'router-link': true
        }
      }
    })
  }

  describe('Repository Owner Display', () => {
    it('should display user owner information', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      expect(wrapper.text()).toContain('testuser')
      expect(wrapper.text()).toContain('Personal')

      const ownerAvatar = wrapper.find('.owner-avatar img')
      expect(ownerAvatar.exists()).toBe(true)
      expect(ownerAvatar.attributes('src')).toBe('https://example.com/avatar.jpg')
    })

    it('should display organization owner information', async () => {
      repositoryService.getRepository.mockResolvedValue({
        success: true,
        data: mockOrgRepository
      })

      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      expect(wrapper.text()).toContain('test-org')
      expect(wrapper.text()).toContain('Organization')
      expect(wrapper.text()).toContain('Organization Repository')

      const ownerAvatar = wrapper.find('.owner-avatar img')
      expect(ownerAvatar.exists()).toBe(true)
      expect(ownerAvatar.attributes('src')).toBe('https://example.com/org-avatar.jpg')
    })

    it('should display avatar placeholder when no avatar URL', async () => {
      const repoWithoutAvatar = {
        ...mockUserRepository,
        owner: {
          username: 'testuser'
        }
      }

      repositoryService.getRepository.mockResolvedValue({
        success: true,
        data: repoWithoutAvatar
      })

      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      const avatarPlaceholder = wrapper.find('.avatar-placeholder')
      expect(avatarPlaceholder.exists()).toBe(true)
      expect(avatarPlaceholder.text()).toBe('T')
    })
  })

  describe('Repository Management Permissions', () => {
    it('should show transfer button for user-owned repository', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      expect(wrapper.vm.canManageRepository).toBe(true)

      const transferButton = wrapper.find('button:contains("Transfer")')
      expect(transferButton.exists()).toBe(true)
    })

    it('should show transfer button for organization repository with admin role', async () => {
      repositoryService.getRepository.mockResolvedValue({
        success: true,
        data: mockOrgRepository
      })

      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      expect(wrapper.vm.canManageRepository).toBe(true)

      const transferButton = wrapper.find('button:contains("Transfer")')
      expect(transferButton.exists()).toBe(true)
    })

    it('should not show transfer button for organization repository without admin role', async () => {
      repositoryService.getRepository.mockResolvedValue({
        success: true,
        data: mockOrgRepository
      })

      repositoryService.getRepositoryPermissions.mockResolvedValue({
        success: true,
        data: { ...mockPermissions, role: 'developer' }
      })

      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      expect(wrapper.vm.canManageRepository).toBe(false)

      const transferButton = wrapper.find('button:contains("Transfer")')
      expect(transferButton.exists()).toBe(false)
    })

    it('should load repository permissions for organization repositories', async () => {
      repositoryService.getRepository.mockResolvedValue({
        success: true,
        data: mockOrgRepository
      })

      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      expect(repositoryService.getRepositoryPermissions).toHaveBeenCalledWith('1')
      expect(wrapper.vm.repositoryPermissions).toEqual(mockPermissions)
    })

    it('should not load permissions for user repositories', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      expect(repositoryService.getRepositoryPermissions).not.toHaveBeenCalled()
    })
  })

  describe('Repository Transfer', () => {
    it('should open transfer modal when transfer button is clicked', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      const transferButton = wrapper.find('button:contains("Transfer")')
      await transferButton.trigger('click')

      expect(wrapper.vm.showTransfer).toBe(true)

      const modal = wrapper.find('.modal-overlay')
      expect(modal.exists()).toBe(true)
    })

    it('should close transfer modal when cancel is emitted', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      // Open modal
      wrapper.vm.showTransfer = true
      await wrapper.vm.$nextTick()

      // Find and trigger cancel
      const transferComponent = wrapper.findComponent({ name: 'RepositoryTransfer' })
      transferComponent.vm.$emit('cancel')
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.showTransfer).toBe(false)
    })

    it('should handle successful repository transfer', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      // Open modal
      wrapper.vm.showTransfer = true
      await wrapper.vm.$nextTick()

      const transferData = {
        targetType: 'user',
        targetId: 2,
        targetUsername: 'anotheruser'
      }

      // Trigger transfer
      const transferComponent = wrapper.findComponent({ name: 'RepositoryTransfer' })
      transferComponent.vm.$emit('transfer', transferData)
      await wrapper.vm.$nextTick()

      expect(repositoryService.transferRepository).toHaveBeenCalledWith('1', transferData)
      expect(wrapper.vm.showTransfer).toBe(false)
    })

    it('should handle transfer failure', async () => {
      repositoryService.transferRepository.mockResolvedValue({
        success: false,
        error: 'Transfer failed'
      })

      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      // Open modal and trigger transfer
      wrapper.vm.showTransfer = true
      await wrapper.vm.$nextTick()

      const transferData = {
        targetType: 'user',
        targetId: 2,
        targetUsername: 'anotheruser'
      }

      const transferComponent = wrapper.findComponent({ name: 'RepositoryTransfer' })
      transferComponent.vm.$emit('transfer', transferData)
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.message).toBe('Transfer failed')
      expect(wrapper.vm.showTransfer).toBe(true) // Modal should stay open on error
    })
  })

  describe('Clone URL Generation', () => {
    it('should generate correct clone URL for user repository', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      // Mock clipboard API
      Object.assign(navigator, {
        clipboard: {
          writeText: jest.fn()
        }
      })

      const cloneButton = wrapper.find('button:contains("Clone")')
      await cloneButton.trigger('click')

      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
        `${window.location.origin}/testuser/test-repo.git`
      )
    })

    it('should generate correct clone URL for organization repository', async () => {
      repositoryService.getRepository.mockResolvedValue({
        success: true,
        data: mockOrgRepository
      })

      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      // Mock clipboard API
      Object.assign(navigator, {
        clipboard: {
          writeText: jest.fn()
        }
      })

      const cloneButton = wrapper.find('button:contains("Clone")')
      await cloneButton.trigger('click')

      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
        `${window.location.origin}/test-org/org-repo.git`
      )
    })
  })

  describe('Repository Statistics', () => {
    it('should display repository size', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      expect(wrapper.text()).toContain('1 MB')
    })

    it('should display repository language', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      expect(wrapper.text()).toContain('JavaScript')
    })

    it('should display repository visibility', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      expect(wrapper.text()).toContain('public')
    })
  })

  describe('Error Handling', () => {
    it('should handle repository loading failure', async () => {
      repositoryService.getRepository.mockRejectedValue(new Error('Network error'))

      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      expect(wrapper.vm.repository).toBe(null)
      expect(wrapper.text()).toContain('Loading repository...')
    })

    it('should handle permissions loading failure gracefully', async () => {
      repositoryService.getRepository.mockResolvedValue({
        success: true,
        data: mockOrgRepository
      })

      repositoryService.getRepositoryPermissions.mockRejectedValue(new Error('Permission error'))

      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      // Should still render repository without crashing
      expect(wrapper.vm.repository).toEqual(mockOrgRepository)
      expect(wrapper.vm.repositoryPermissions).toBe(null)
    })
  })

  describe('Accessibility', () => {
    it('should have proper heading structure', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      const mainHeading = wrapper.find('h1')
      expect(mainHeading.exists()).toBe(true)
      expect(mainHeading.text()).toBe('test-repo')
    })

    it('should have proper alt text for images', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      const ownerAvatar = wrapper.find('.owner-avatar img')
      expect(ownerAvatar.attributes('alt')).toBe('testuser')
    })

    it('should have proper button labels', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 0))

      const cloneButton = wrapper.find('button:contains("Clone")')
      expect(cloneButton.exists()).toBe(true)

      const settingsButton = wrapper.find('button:contains("Settings")')
      expect(settingsButton.exists()).toBe(true)
    })
  })
})
