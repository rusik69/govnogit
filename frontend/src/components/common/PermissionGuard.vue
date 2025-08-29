<template>
  <div v-if="hasPermission">
    <slot />
  </div>
  <div v-else-if="showFallback">
    <slot name="fallback">
      <div class="permission-denied">
        <div class="permission-denied-content">
          <div class="permission-icon">
            <ExclamationTriangleIcon class="h-8 w-8 text-amber-500" />
          </div>
          <h4 class="permission-title">{{ permissionTitle }}</h4>
          <p class="permission-message">{{ effectiveMessage }}</p>

          <div v-if="showSuggestions && suggestions.length > 0" class="permission-suggestions">
            <h5 class="suggestions-title">What you can do:</h5>
            <ul class="suggestions-list">
              <li v-for="suggestion in suggestions" :key="suggestion">
                {{ suggestion }}
              </li>
            </ul>
          </div>

          <div v-if="showActions" class="permission-actions">
            <button
              v-if="canRequestAccess"
              @click="requestAccess"
              class="btn btn-primary btn-sm"
              :disabled="isRequestingAccess"
            >
              <span v-if="isRequestingAccess" class="loading-spinner"></span>
              {{ isRequestingAccess ? 'Requesting...' : 'Request Access' }}
            </button>

            <router-link
              :to="fallbackRoute"
              class="btn btn-secondary btn-sm ml-2"
            >
              {{ fallbackButtonText }}
            </router-link>
          </div>
        </div>
      </div>
    </slot>
  </div>
  <div v-else-if="showMinimal" class="permission-minimal">
    <span class="permission-minimal-text">{{ minimalMessage }}</span>
  </div>
</template>

<script>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useStore } from 'vuex'
import { usePermissions } from '@/composables/usePermissions'
import { useErrorHandler } from '@/composables/useErrorHandler'
import { getPermissionErrorMessage } from '@/utils/errorHandler'
import ExclamationTriangleIcon from '@/components/common/icons/ExclamationTriangleIcon.vue'

export default {
  name: 'PermissionGuard',
  components: {
    ExclamationTriangleIcon
  },
  props: {
    // Simple role check
    role: {
      type: String,
      default: null
    },
    // Multiple roles check (any of these roles)
    roles: {
      type: Array,
      default: () => []
    },
    // Admin permission
    admin: {
      type: Boolean,
      default: false
    },
    // Root permission
    root: {
      type: Boolean,
      default: false
    },
    // Organization access
    organizationId: {
      type: [Number, String],
      default: null
    },
    // Specific organization role
    organizationRole: {
      type: String,
      default: null
    },
    // Custom permission function
    customCheck: {
      type: Function,
      default: null
    },
    // Show fallback content when permission denied
    showFallback: {
      type: Boolean,
      default: false
    },
    // Show minimal fallback
    showMinimal: {
      type: Boolean,
      default: false
    },
    // Fallback message
    fallbackMessage: {
      type: String,
      default: null
    },
    // Minimal message
    minimalMessage: {
      type: String,
      default: 'Access restricted'
    },
    // Enhanced features
    showActions: {
      type: Boolean,
      default: true
    },
    showSuggestions: {
      type: Boolean,
      default: true
    },
    canRequestAccess: {
      type: Boolean,
      default: true
    },
    fallbackRoute: {
      type: String,
      default: '/dashboard'
    },
    fallbackButtonText: {
      type: String,
      default: 'Go Back'
    }
  },
  emits: ['access-denied', 'access-requested'],
  setup(props, { emit }) {
    const router = useRouter()
    const store = useStore()
    const {
      hasRole,
      hasAnyRole,
      isAdmin,
      isRoot,
      hasOrganizationAccess,
      hasOrganizationRole,
      getUserRole,
      getOrganizationRole
    } = usePermissions()
    const { handlePermissionError } = useErrorHandler()

    const isRequestingAccess = ref(false)

    const hasPermission = computed(() => {
      // Custom permission check takes precedence
      if (props.customCheck) {
        const result = props.customCheck()
        if (!result) {
          handlePermissionDenied('custom')
        }
        return result
      }

      // Check simple role
      if (props.role && !hasRole(props.role)) {
        handlePermissionDenied('role', props.role)
        return false
      }

      // Check multiple roles
      if (props.roles.length > 0 && !hasAnyRole(props.roles)) {
        handlePermissionDenied('roles', props.roles.join(', '))
        return false
      }

      // Check admin permission
      if (props.admin && !isAdmin.value) {
        handlePermissionDenied('admin')
        return false
      }

      // Check root permission
      if (props.root && !isRoot.value) {
        handlePermissionDenied('root')
        return false
      }

      // Check organization access
      if (props.organizationId && !hasOrganizationAccess(props.organizationId)) {
        handlePermissionDenied('organization', props.organizationId)
        return false
      }

      // Check specific organization role
      if (props.organizationId && props.organizationRole &&
          !hasOrganizationRole(props.organizationId, props.organizationRole)) {
        handlePermissionDenied('organizationRole', `${props.organizationRole} in org ${props.organizationId}`)
        return false
      }

      return true
    })

    const permissionTitle = computed(() => {
      if (props.admin || props.root) {
        return 'Administrator Access Required'
      }

      if (props.organizationId) {
        return 'Organization Access Required'
      }

      if (props.role || props.roles.length > 0) {
        return 'Insufficient Role'
      }

      return 'Access Restricted'
    })

    const effectiveMessage = computed(() => {
      if (props.fallbackMessage) {
        return props.fallbackMessage
      }

      // Generate contextual message based on permission type
      if (props.admin) {
        return 'Administrator privileges are required to access this feature.'
      }

      if (props.root) {
        return 'Root user privileges are required to access this feature.'
      }

      if (props.organizationId && props.organizationRole) {
        return `${props.organizationRole} role is required in this organization.`
      }

      if (props.organizationId) {
        return 'You must be a member of this organization to access this content.'
      }

      if (props.role) {
        return `${props.role} role is required to access this content.`
      }

      if (props.roles.length > 0) {
        return `One of the following roles is required: ${props.roles.join(', ')}.`
      }

      return 'You do not have permission to view this content.'
    })

    const suggestions = computed(() => {
      if (!props.showSuggestions) return []

      const baseSuggestions = []

      if (props.admin || props.root) {
        baseSuggestions.push(
          'Contact a system administrator for access',
          'Check if your account has the required privileges'
        )
      } else if (props.organizationId) {
        baseSuggestions.push(
          'Contact an organization administrator',
          'Request to join this organization',
          'Check your organization membership status'
        )
      } else if (props.role || props.roles.length > 0) {
        baseSuggestions.push(
          'Contact an administrator to request role upgrade',
          'Check your current role and permissions'
        )
      } else {
        baseSuggestions.push(
          'Contact the resource owner for access',
          'Check your account permissions'
        )
      }

      return baseSuggestions
    })

    const handlePermissionDenied = (type, details = null) => {
      const userRole = getUserRole()
      const orgRole = props.organizationId ? getOrganizationRole(props.organizationId) : null

      emit('access-denied', {
        type,
        details,
        userRole,
        organizationRole: orgRole,
        organizationId: props.organizationId
      })
    }

    const requestAccess = async () => {
      if (isRequestingAccess.value) return

      isRequestingAccess.value = true

      try {
        // TODO: Implement access request system
        await new Promise(resolve => setTimeout(resolve, 1000)) // Simulate API call

        store.dispatch('showSuccessToast', 'Access request submitted successfully')

        emit('access-requested', {
          type: getPermissionType(),
          organizationId: props.organizationId,
          role: props.role || props.organizationRole,
          timestamp: new Date().toISOString()
        })
      } catch (error) {
        store.dispatch('showErrorToast', 'Failed to submit access request')
      } finally {
        isRequestingAccess.value = false
      }
    }

    const getPermissionType = () => {
      if (props.admin) return 'admin'
      if (props.root) return 'root'
      if (props.organizationId) return 'organization'
      if (props.role) return 'role'
      return 'custom'
    }

    return {
      hasPermission,
      permissionTitle,
      effectiveMessage,
      suggestions,
      isRequestingAccess,
      requestAccess
    }
  }
}
</script>

<style scoped>
.permission-denied {
  padding: 1.5rem;
  text-align: center;
  border: 1px dashed #e5e7eb;
  border-radius: 0.5rem;
  background-color: #f9fafb;
}

.permission-denied-content {
  max-width: 400px;
  margin: 0 auto;
}

.permission-icon {
  margin-bottom: 0.75rem;
}

.permission-title {
  font-size: 1rem;
  font-weight: 600;
  color: #374151;
  margin-bottom: 0.5rem;
}

.permission-message {
  color: #6b7280;
  font-size: 0.875rem;
  margin-bottom: 1rem;
  line-height: 1.4;
}

.permission-suggestions {
  text-align: left;
  margin-bottom: 1rem;
  padding: 0.75rem;
  background-color: #fef3c7;
  border-radius: 0.375rem;
  border-left: 3px solid #f59e0b;
}

.suggestions-title {
  font-size: 0.8rem;
  font-weight: 600;
  color: #92400e;
  margin-bottom: 0.375rem;
}

.suggestions-list {
  list-style-type: disc;
  padding-left: 1rem;
  color: #78350f;
  font-size: 0.75rem;
}

.suggestions-list li {
  margin-bottom: 0.125rem;
}

.permission-actions {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.permission-minimal {
  padding: 0.375rem;
  text-align: center;
}

.permission-minimal-text {
  color: #9ca3af;
  font-size: 0.75rem;
  font-style: italic;
}

.btn {
  padding: 0.375rem 0.75rem;
  border-radius: 0.25rem;
  font-weight: 500;
  font-size: 0.75rem;
  text-decoration: none;
  cursor: pointer;
  border: 1px solid transparent;
  transition: all 0.2s;
}

.btn-sm {
  padding: 0.25rem 0.5rem;
  font-size: 0.7rem;
}

.btn-primary {
  background-color: #3b82f6;
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background-color: #2563eb;
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-secondary {
  background-color: #6b7280;
  color: white;
}

.btn-secondary:hover {
  background-color: #4b5563;
}

.loading-spinner {
  display: inline-block;
  width: 0.75rem;
  height: 0.75rem;
  border: 1px solid transparent;
  border-top: 1px solid currentColor;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-right: 0.25rem;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 640px) {
  .permission-actions {
    flex-direction: column;
    align-items: center;
  }

  .btn {
    width: 100%;
    max-width: 150px;
  }
}
</style>
