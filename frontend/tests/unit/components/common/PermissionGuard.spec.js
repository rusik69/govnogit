import { jest } from '@jest/globals'
import { mount } from '@vue/test-utils'
import { createStore } from 'vuex'
import PermissionGuard from '@/components/common/PermissionGuard.vue'
import authService from '@/services/auth'

// Mock the auth service
jest.mock('@/services/auth', () => ({
  default: {
    hasRole: jest.fn(),
    hasAnyRole: jest.fn(),
    isAdmin: jest.fn(),
    isRoot: jest.fn(),
    hasOrganizationAccess: jest.fn(),
    hasOrganizationRole: jest.fn()
  }
}))

// Mock the usePermissions composable
jest.mock('@/composables/usePermissions', () => ({
  usePermissions: () => ({
    hasRole: jest.fn(),
    hasAnyRole: jest.fn(),
    isAdmin: { value: false },
    isRoot: { value: false },
    hasOrganizationAccess: jest.fn(),
    hasOrganizationRole: jest.fn()
  })
}))

const createMockStore = () => {
  return createStore({
    state: {
      user: { id: 1, username: 'testuser', role: 'user' }
    },
    getters: {
      isAuthenticated: () => true,
      currentUser: (state) => state.user
    }
  })
}

describe('PermissionGuard', () => {
  let store

  beforeEach(() => {
    jest.clearAllMocks()
    store = createMockStore()

    // Default mock implementations
    authService.hasRole.mockReturnValue(false)
    authService.hasAnyRole.mockReturnValue(false)
    authService.isAdmin.mockReturnValue(false)
    authService.isRoot.mockReturnValue(false)
    authService.hasOrganizationAccess.mockReturnValue(false)
    authService.hasOrganizationRole.mockReturnValue(false)
  })

  describe('role-based permissions', () => {
    it('should show content when user has required role', () => {
      authService.hasRole.mockReturnValue(true)

      const wrapper = mount(PermissionGuard, {
        props: { role: 'admin' },
        slots: {
          default: '<div data-testid="protected-content">Protected Content</div>'
        },
        global: {
          plugins: [store]
        }
      })

      expect(wrapper.find('[data-testid="protected-content"]').exists()).toBe(true)
      expect(authService.hasRole).toHaveBeenCalledWith('admin')
    })

    it('should hide content when user lacks required role', () => {
      authService.hasRole.mockReturnValue(false)

      const wrapper = mount(PermissionGuard, {
        props: { role: 'admin' },
        slots: {
          default: '<div data-testid="protected-content">Protected Content</div>'
        },
        global: {
          plugins: [store]
        }
      })

      expect(wrapper.find('[data-testid="protected-content"]').exists()).toBe(false)
    })

    it('should check multiple roles', () => {
      authService.hasAnyRole.mockReturnValue(true)

      const wrapper = mount(PermissionGuard, {
        props: { roles: ['admin', 'root'] },
        slots: {
          default: '<div data-testid="protected-content">Protected Content</div>'
        },
        global: {
          plugins: [store]
        }
      })

      expect(wrapper.find('[data-testid="protected-content"]').exists()).toBe(true)
      expect(authService.hasAnyRole).toHaveBeenCalledWith(['admin', 'root'])
    })
  })

  describe('admin and root permissions', () => {
    it('should show content for admin users', () => {
      authService.isAdmin.mockReturnValue(true)

      const wrapper = mount(PermissionGuard, {
        props: { admin: true },
        slots: {
          default: '<div data-testid="admin-content">Admin Content</div>'
        },
        global: {
          plugins: [store]
        }
      })

      expect(wrapper.find('[data-testid="admin-content"]').exists()).toBe(true)
    })

    it('should hide content for non-admin users', () => {
      authService.isAdmin.mockReturnValue(false)

      const wrapper = mount(PermissionGuard, {
        props: { admin: true },
        slots: {
          default: '<div data-testid="admin-content">Admin Content</div>'
        },
        global: {
          plugins: [store]
        }
      })

      expect(wrapper.find('[data-testid="admin-content"]').exists()).toBe(false)
    })

    it('should show content for root users', () => {
      authService.isRoot.mockReturnValue(true)

      const wrapper = mount(PermissionGuard, {
        props: { root: true },
        slots: {
          default: '<div data-testid="root-content">Root Content</div>'
        },
        global: {
          plugins: [store]
        }
      })

      expect(wrapper.find('[data-testid="root-content"]').exists()).toBe(true)
    })
  })

  describe('organization permissions', () => {
    it('should check organization access', () => {
      authService.hasOrganizationAccess.mockReturnValue(true)

      const wrapper = mount(PermissionGuard, {
        props: { organizationId: 1 },
        slots: {
          default: '<div data-testid="org-content">Organization Content</div>'
        },
        global: {
          plugins: [store]
        }
      })

      expect(wrapper.find('[data-testid="org-content"]').exists()).toBe(true)
      expect(authService.hasOrganizationAccess).toHaveBeenCalledWith(1)
    })

    it('should check specific organization role', () => {
      authService.hasOrganizationAccess.mockReturnValue(true)
      authService.hasOrganizationRole.mockReturnValue(true)

      const wrapper = mount(PermissionGuard, {
        props: {
          organizationId: 1,
          organizationRole: 'owner'
        },
        slots: {
          default: '<div data-testid="owner-content">Owner Content</div>'
        },
        global: {
          plugins: [store]
        }
      })

      expect(wrapper.find('[data-testid="owner-content"]').exists()).toBe(true)
      expect(authService.hasOrganizationRole).toHaveBeenCalledWith(1, 'owner')
    })

    it('should deny access when organization role check fails', () => {
      authService.hasOrganizationAccess.mockReturnValue(true)
      authService.hasOrganizationRole.mockReturnValue(false)

      const wrapper = mount(PermissionGuard, {
        props: {
          organizationId: 1,
          organizationRole: 'owner'
        },
        slots: {
          default: '<div data-testid="owner-content">Owner Content</div>'
        },
        global: {
          plugins: [store]
        }
      })

      expect(wrapper.find('[data-testid="owner-content"]').exists()).toBe(false)
    })
  })

  describe('custom permission checks', () => {
    it('should use custom check function when provided', () => {
      const customCheck = jest.fn().mockReturnValue(true)

      const wrapper = mount(PermissionGuard, {
        props: { customCheck },
        slots: {
          default: '<div data-testid="custom-content">Custom Content</div>'
        },
        global: {
          plugins: [store]
        }
      })

      expect(wrapper.find('[data-testid="custom-content"]').exists()).toBe(true)
      expect(customCheck).toHaveBeenCalled()
    })

    it('should prioritize custom check over other props', () => {
      const customCheck = jest.fn().mockReturnValue(true)
      authService.hasRole.mockReturnValue(false)

      const wrapper = mount(PermissionGuard, {
        props: {
          role: 'admin',
          customCheck
        },
        slots: {
          default: '<div data-testid="custom-content">Custom Content</div>'
        },
        global: {
          plugins: [store]
        }
      })

      expect(wrapper.find('[data-testid="custom-content"]').exists()).toBe(true)
      expect(customCheck).toHaveBeenCalled()
      expect(authService.hasRole).not.toHaveBeenCalled()
    })
  })

  describe('fallback content', () => {
    it('should show fallback content when permission denied and showFallback is true', () => {
      authService.hasRole.mockReturnValue(false)

      const wrapper = mount(PermissionGuard, {
        props: {
          role: 'admin',
          showFallback: true
        },
        slots: {
          default: '<div data-testid="protected-content">Protected Content</div>',
          fallback: '<div data-testid="fallback-content">Access Denied</div>'
        },
        global: {
          plugins: [store]
        }
      })

      expect(wrapper.find('[data-testid="protected-content"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="fallback-content"]').exists()).toBe(true)
    })

    it('should show default fallback message when no fallback slot provided', () => {
      authService.hasRole.mockReturnValue(false)

      const wrapper = mount(PermissionGuard, {
        props: {
          role: 'admin',
          showFallback: true,
          fallbackMessage: 'Custom access denied message'
        },
        slots: {
          default: '<div data-testid="protected-content">Protected Content</div>'
        },
        global: {
          plugins: [store]
        }
      })

      expect(wrapper.find('[data-testid="protected-content"]').exists()).toBe(false)
      expect(wrapper.text()).toContain('Custom access denied message')
    })

    it('should not show fallback content when showFallback is false', () => {
      authService.hasRole.mockReturnValue(false)

      const wrapper = mount(PermissionGuard, {
        props: {
          role: 'admin',
          showFallback: false
        },
        slots: {
          default: '<div data-testid="protected-content">Protected Content</div>',
          fallback: '<div data-testid="fallback-content">Access Denied</div>'
        },
        global: {
          plugins: [store]
        }
      })

      expect(wrapper.find('[data-testid="protected-content"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="fallback-content"]').exists()).toBe(false)
    })
  })

  describe('combined permissions', () => {
    it('should require all specified permissions to pass', () => {
      authService.hasRole.mockReturnValue(true)
      authService.isAdmin.mockReturnValue(false)

      const wrapper = mount(PermissionGuard, {
        props: {
          role: 'user',
          admin: true
        },
        slots: {
          default: '<div data-testid="combined-content">Combined Content</div>'
        },
        global: {
          plugins: [store]
        }
      })

      expect(wrapper.find('[data-testid="combined-content"]').exists()).toBe(false)
    })

    it('should show content when all permissions pass', () => {
      authService.hasRole.mockReturnValue(true)
      authService.hasOrganizationAccess.mockReturnValue(true)

      const wrapper = mount(PermissionGuard, {
        props: {
          role: 'user',
          organizationId: 1
        },
        slots: {
          default: '<div data-testid="combined-content">Combined Content</div>'
        },
        global: {
          plugins: [store]
        }
      })

      expect(wrapper.find('[data-testid="combined-content"]').exists()).toBe(true)
    })
  })

  describe('edge cases', () => {
    it('should show content when no permissions are specified', () => {
      const wrapper = mount(PermissionGuard, {
        slots: {
          default: '<div data-testid="no-perms-content">No Permissions Content</div>'
        },
        global: {
          plugins: [store]
        }
      })

      expect(wrapper.find('[data-testid="no-perms-content"]').exists()).toBe(true)
    })

    it('should handle string organization ID', () => {
      authService.hasOrganizationAccess.mockReturnValue(true)

      const wrapper = mount(PermissionGuard, {
        props: { organizationId: '1' },
        slots: {
          default: '<div data-testid="string-org-content">String Org Content</div>'
        },
        global: {
          plugins: [store]
        }
      })

      expect(wrapper.find('[data-testid="string-org-content"]').exists()).toBe(true)
      expect(authService.hasOrganizationAccess).toHaveBeenCalledWith('1')
    })

    it('should handle empty roles array', () => {
      const wrapper = mount(PermissionGuard, {
        props: { roles: [] },
        slots: {
          default: '<div data-testid="empty-roles-content">Empty Roles Content</div>'
        },
        global: {
          plugins: [store]
        }
      })

      expect(wrapper.find('[data-testid="empty-roles-content"]').exists()).toBe(true)
    })
  })
})
