<template>
  <div class="member-management">
    <div class="management-header">
      <div class="header-content">
        <h1>Team Members</h1>
        <p>Manage organization members and their roles</p>
      </div>
      <button
        v-if="canInviteMembers"
        @click="showInviteModal = true"
        class="btn btn-primary"
      >
        <i class="icon-plus"></i>
        Invite Member
      </button>
    </div>

    <div class="management-content">
      <!-- Members List -->
      <div class="members-section">
        <div class="section-header">
          <h2>Members ({{ members.length }})</h2>
          <div class="search-filter">
            <input
              v-model="searchQuery"
              type="text"
              placeholder="Search members..."
              class="search-input"
            >
            <select v-model="roleFilter" class="role-filter">
              <option value="">All Roles</option>
              <option value="owner">Owner</option>
              <option value="admin">Admin</option>
              <option value="maintainer">Maintainer</option>
              <option value="developer">Developer</option>
              <option value="guest">Guest</option>
            </select>
          </div>
        </div>

        <div class="members-list">
          <div
            v-for="member in filteredMembers"
            :key="member.id"
            class="member-item"
          >
            <div class="member-info">
              <div class="member-avatar">
                <img
                  v-if="member.user.avatar_url"
                  :src="member.user.avatar_url"
                  :alt="member.user.username"
                >
                <div v-else class="avatar-placeholder">
                  {{ (member.user.username || 'U').charAt(0).toUpperCase() }}
                </div>
              </div>
              <div class="member-details">
                <h3 class="member-name">
                  {{ member.user.full_name || member.user.username }}
                </h3>
                <p class="member-username">@{{ member.user.username }}</p>
                <p v-if="member.user.email" class="member-email">{{ member.user.email }}</p>
                <div class="member-meta">
                  <span class="joined-date">
                    Joined {{ formatDate(member.joined_at) }}
                  </span>
                  <span v-if="member.invited_by" class="invited-by">
                    Invited by {{ getInviterName(member.invited_by) }}
                  </span>
                </div>
              </div>
            </div>

            <div class="member-actions">
              <div class="role-section">
                <select
                  v-if="canChangeRole(member)"
                  :value="member.role"
                  @change="handleRoleChange(member, $event.target.value)"
                  class="role-select"
                  :disabled="loading"
                >
                  <option value="owner">Owner</option>
                  <option value="admin">Admin</option>
                  <option value="maintainer">Maintainer</option>
                  <option value="developer">Developer</option>
                  <option value="guest">Guest</option>
                </select>
                <span v-else :class="['role-badge', member.role]">
                  {{ member.role }}
                </span>
              </div>

              <div class="action-buttons">
                <button
                  v-if="canRemoveMember(member)"
                  @click="confirmRemoveMember(member)"
                  class="btn btn-danger-outline btn-sm"
                  :disabled="loading"
                >
                  <i class="icon-trash"></i>
                  Remove
                </button>
              </div>
            </div>
          </div>

          <div v-if="!filteredMembers.length" class="empty-state">
            <p v-if="searchQuery || roleFilter">No members match your search criteria</p>
            <p v-else>No members found</p>
          </div>
        </div>
      </div>

      <!-- Pending Invitations -->
      <div v-if="invitations.length > 0" class="invitations-section">
        <div class="section-header">
          <h2>Pending Invitations ({{ invitations.length }})</h2>
        </div>

        <div class="invitations-list">
          <div
            v-for="invitation in invitations"
            :key="invitation.id"
            class="invitation-item"
          >
            <div class="invitation-info">
              <div class="invitation-details">
                <h3 class="invitation-email">{{ invitation.email }}</h3>
                <div class="invitation-meta">
                  <span :class="['role-badge', invitation.role]">{{ invitation.role }}</span>
                  <span class="invited-date">
                    Invited {{ formatRelativeTime(invitation.created_at) }}
                  </span>
                  <span class="invited-by">
                    by {{ getInviterName(invitation.invited_by) }}
                  </span>
                  <span class="expires-at">
                    Expires {{ formatRelativeTime(invitation.expires_at) }}
                  </span>
                </div>
              </div>
            </div>

            <div class="invitation-actions">
              <button
                @click="resendInvitation(invitation)"
                class="btn btn-secondary btn-sm"
                :disabled="loading"
              >
                <i class="icon-mail"></i>
                Resend
              </button>
              <button
                @click="cancelInvitation(invitation)"
                class="btn btn-danger-outline btn-sm"
                :disabled="loading"
              >
                <i class="icon-x"></i>
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Invite Member Modal -->
    <div v-if="showInviteModal" class="modal-overlay" @click="showInviteModal = false">
      <div class="modal" @click.stop>
        <div class="modal-header">
          <h3>Invite Member</h3>
          <button @click="showInviteModal = false" class="modal-close">
            <i class="icon-x"></i>
          </button>
        </div>
        <form @submit.prevent="handleInvite" class="modal-body">
          <div class="form-group">
            <label for="invite_email" class="form-label">Email Address *</label>
            <input
              id="invite_email"
              v-model="inviteForm.email"
              type="email"
              class="form-input"
              :class="{ 'error': inviteErrors.email }"
              placeholder="user@example.com"
              required
              :disabled="inviting"
            >
            <div v-if="inviteErrors.email" class="form-error">{{ inviteErrors.email }}</div>
          </div>

          <div class="form-group">
            <label for="invite_role" class="form-label">Role *</label>
            <select
              id="invite_role"
              v-model="inviteForm.role"
              class="form-select"
              :class="{ 'error': inviteErrors.role }"
              required
              :disabled="inviting"
            >
              <option value="">Select a role</option>
              <option value="admin">Admin</option>
              <option value="maintainer">Maintainer</option>
              <option value="developer">Developer</option>
              <option value="guest">Guest</option>
            </select>
            <div class="form-help">
              <strong>Admin:</strong> Can manage members and repositories<br>
              <strong>Maintainer:</strong> Can manage repositories<br>
              <strong>Developer:</strong> Can create and contribute to repositories<br>
              <strong>Guest:</strong> Read-only access to public repositories
            </div>
            <div v-if="inviteErrors.role" class="form-error">{{ inviteErrors.role }}</div>
          </div>

          <div class="form-group">
            <label for="invite_message" class="form-label">Personal Message (Optional)</label>
            <textarea
              id="invite_message"
              v-model="inviteForm.message"
              class="form-textarea"
              placeholder="Add a personal message to the invitation..."
              rows="3"
              :disabled="inviting"
            ></textarea>
          </div>
        </form>
        <div class="modal-footer">
          <button
            @click="showInviteModal = false"
            class="btn btn-secondary"
            :disabled="inviting"
          >
            Cancel
          </button>
          <button
            @click="handleInvite"
            class="btn btn-primary"
            :disabled="inviting || !inviteForm.email || !inviteForm.role"
          >
            <LoadingSpinner v-if="inviting" size="small" />
            <i v-else class="icon-mail"></i>
            {{ inviting ? 'Sending...' : 'Send Invitation' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Remove Member Confirmation -->
    <div v-if="memberToRemove" class="modal-overlay" @click="memberToRemove = null">
      <div class="modal" @click.stop>
        <div class="modal-header">
          <h3>Remove Member</h3>
          <button @click="memberToRemove = null" class="modal-close">
            <i class="icon-x"></i>
          </button>
        </div>
        <div class="modal-body">
          <p>
            Are you sure you want to remove
            <strong>{{ memberToRemove.user.full_name || memberToRemove.user.username }}</strong>
            from the organization?
          </p>
          <p>
            They will lose access to all private repositories and organization resources.
          </p>
        </div>
        <div class="modal-footer">
          <button
            @click="memberToRemove = null"
            class="btn btn-secondary"
            :disabled="removing"
          >
            Cancel
          </button>
          <button
            @click="handleRemoveMember"
            class="btn btn-danger"
            :disabled="removing"
          >
            <LoadingSpinner v-if="removing" size="small" />
            <i v-else class="icon-trash"></i>
            {{ removing ? 'Removing...' : 'Remove Member' }}
          </button>
        </div>
      </div>
    </div>

    <LoadingSpinner v-if="loading" />
  </div>
</template>

<script>
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'

export default {
  name: 'MemberManagement',
  components: {
    LoadingSpinner
  },
  props: {
    organization: {
      type: Object,
      required: true
    },
    members: {
      type: Array,
      default: () => []
    },
    invitations: {
      type: Array,
      default: () => []
    },
    loading: {
      type: Boolean,
      default: false
    },
    userRole: {
      type: String,
      default: 'guest'
    },
    currentUserId: {
      type: Number,
      required: true
    }
  },
  emits: [
    'invite-member',
    'update-member-role',
    'remove-member',
    'resend-invitation',
    'cancel-invitation'
  ],
  data() {
    return {
      searchQuery: '',
      roleFilter: '',
      showInviteModal: false,
      inviteForm: {
        email: '',
        role: '',
        message: ''
      },
      inviteErrors: {},
      inviting: false,
      memberToRemove: null,
      removing: false
    }
  },
  computed: {
    filteredMembers() {
      let filtered = this.members.slice()

      if (this.searchQuery) {
        const query = this.searchQuery.toLowerCase()
        filtered = filtered.filter(member =>
          member.user.username.toLowerCase().includes(query) ||
          member.user.full_name?.toLowerCase().includes(query) ||
          member.user.email?.toLowerCase().includes(query)
        )
      }

      if (this.roleFilter) {
        filtered = filtered.filter(member => member.role === this.roleFilter)
      }

      return filtered
    },
    canInviteMembers() {
      return ['owner', 'admin'].includes(this.userRole)
    }
  },
  methods: {
    canChangeRole(member) {
      // Only owners can change roles, and owners can't change their own role if they're the only owner
      if (this.userRole !== 'owner') return false
      if (member.user.id === this.currentUserId) {
        const ownerCount = this.members.filter(m => m.role === 'owner').length
        return ownerCount > 1
      }
      return true
    },
    canRemoveMember(member) {
      // Owners and admins can remove members, but owners can't remove themselves if they're the only owner
      if (!['owner', 'admin'].includes(this.userRole)) return false
      if (member.user.id === this.currentUserId) {
        if (member.role === 'owner') {
          const ownerCount = this.members.filter(m => m.role === 'owner').length
          return ownerCount > 1
        }
      }
      return true
    },
    handleRoleChange(member, newRole) {
      if (newRole === member.role) return
      this.$emit('update-member-role', {
        memberId: member.id,
        userId: member.user.id,
        role: newRole
      })
    },
    confirmRemoveMember(member) {
      this.memberToRemove = member
    },
    handleRemoveMember() {
      if (!this.memberToRemove) return

      this.removing = true
      this.$emit('remove-member', {
        memberId: this.memberToRemove.id,
        userId: this.memberToRemove.user.id
      })

      // Reset after a delay to allow parent to handle the event
      setTimeout(() => {
        this.removing = false
        this.memberToRemove = null
      }, 1000)
    },
    validateInviteForm() {
      this.inviteErrors = {}

      if (!this.inviteForm.email.trim()) {
        this.inviteErrors.email = 'Email is required'
      } else if (!this.isValidEmail(this.inviteForm.email)) {
        this.inviteErrors.email = 'Please enter a valid email address'
      }

      if (!this.inviteForm.role) {
        this.inviteErrors.role = 'Role is required'
      }

      // Check if email is already a member or has pending invitation
      const existingMember = this.members.find(m =>
        m.user.email?.toLowerCase() === this.inviteForm.email.toLowerCase()
      )
      if (existingMember) {
        this.inviteErrors.email = 'This user is already a member'
      }

      const existingInvitation = this.invitations.find(i =>
        i.email.toLowerCase() === this.inviteForm.email.toLowerCase()
      )
      if (existingInvitation) {
        this.inviteErrors.email = 'An invitation has already been sent to this email'
      }

      return Object.keys(this.inviteErrors).length === 0
    },
    isValidEmail(email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      return emailRegex.test(email)
    },
    async handleInvite() {
      if (!this.validateInviteForm()) return

      this.inviting = true
      try {
        await this.$emit('invite-member', {
          email: this.inviteForm.email,
          role: this.inviteForm.role,
          message: this.inviteForm.message
        })

        // Reset form and close modal
        this.inviteForm = { email: '', role: '', message: '' }
        this.inviteErrors = {}
        this.showInviteModal = false
      } catch (error) {
        console.error('Failed to send invitation:', error)
      } finally {
        this.inviting = false
      }
    },
    async resendInvitation(invitation) {
      try {
        // For now, we'll create a new invitation with the same details
        // In the future, we could add a specific resend endpoint
        await this.$emit('invite-member', {
          email: invitation.email,
          role: invitation.role,
          message: 'Resending invitation'
        })

        this.$store.dispatch('showToast', {
          type: 'success',
          message: 'Invitation resent successfully'
        })
      } catch (error) {
        console.error('Failed to resend invitation:', error)
        this.$store.dispatch('showToast', {
          type: 'error',
          message: 'Failed to resend invitation'
        })
      }
    },
    cancelInvitation(invitation) {
      this.$emit('cancel-invitation', invitation.id)
    },
    getInviterName(inviterId) {
      const inviter = this.members.find(m => m.user.id === inviterId)
      return inviter ? (inviter.user.full_name || inviter.user.username) : 'Unknown'
    },
    formatDate(dateString) {
      if (!dateString) return ''
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      })
    },
    formatRelativeTime(dateString) {
      if (!dateString) return ''
      const date = new Date(dateString)
      const now = new Date()
      const diffInSeconds = Math.floor((now - date) / 1000)

      if (diffInSeconds < 60) return 'just now'
      if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`
      if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`
      if (diffInSeconds < 2592000) return `${Math.floor(diffInSeconds / 86400)}d ago`

      return this.formatDate(dateString)
    }
  }
}
</script>

<style scoped>
.member-management {
  max-width: 1000px;
  margin: 0 auto;
  padding: 2rem;
}

.management-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 2rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid #e1e5e9;
}

.header-content h1 {
  margin: 0 0 0.5rem 0;
  font-size: 2rem;
  font-weight: 700;
  color: #24292f;
}

.header-content p {
  margin: 0;
  color: #656d76;
  font-size: 1.125rem;
}

.members-section,
.invitations-section {
  background: white;
  border: 1px solid #d0d7de;
  border-radius: 12px;
  margin-bottom: 2rem;
  overflow: hidden;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 1.5rem;
  background: #f6f8fa;
  border-bottom: 1px solid #d0d7de;
}

.section-header h2 {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 600;
  color: #24292f;
}

.search-filter {
  display: flex;
  gap: 0.75rem;
}

.search-input,
.role-filter {
  padding: 0.5rem 0.75rem;
  border: 1px solid #d0d7de;
  border-radius: 6px;
  font-size: 0.875rem;
}

.search-input {
  width: 200px;
}

.role-filter {
  width: 120px;
}

.members-list,
.invitations-list {
  max-height: 600px;
  overflow-y: auto;
}

.member-item,
.invitation-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.5rem;
  border-bottom: 1px solid #f6f8fa;
}

.member-item:last-child,
.invitation-item:last-child {
  border-bottom: none;
}

.member-info,
.invitation-info {
  display: flex;
  align-items: center;
  gap: 1rem;
  flex: 1;
  min-width: 0;
}

.member-avatar {
  flex-shrink: 0;
}

.member-avatar img {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  object-fit: cover;
}

.avatar-placeholder {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 1.25rem;
  font-weight: 600;
}

.member-details,
.invitation-details {
  min-width: 0;
  flex: 1;
}

.member-name,
.invitation-email {
  margin: 0 0 0.25rem 0;
  font-size: 1rem;
  font-weight: 600;
  color: #24292f;
}

.member-username {
  margin: 0 0 0.25rem 0;
  color: #656d76;
  font-size: 0.875rem;
}

.member-email {
  margin: 0 0 0.5rem 0;
  color: #656d76;
  font-size: 0.875rem;
}

.member-meta,
.invitation-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  font-size: 0.75rem;
  color: #656d76;
}

.member-actions,
.invitation-actions {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.role-section {
  display: flex;
  align-items: center;
}

.role-select {
  padding: 0.375rem 0.5rem;
  border: 1px solid #d0d7de;
  border-radius: 6px;
  font-size: 0.875rem;
  background: white;
}

.role-badge {
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  font-size: 0.75rem;
  font-weight: 500;
  text-transform: capitalize;
}

.role-badge.owner {
  background: #fff5b4;
  color: #9a6700;
}

.role-badge.admin {
  background: #ffebe9;
  color: #cf222e;
}

.role-badge.maintainer {
  background: #ddf4ff;
  color: #0969da;
}

.role-badge.developer {
  background: #f0f9ff;
  color: #0969da;
}

.role-badge.guest {
  background: #f6f8fa;
  color: #656d76;
}

.action-buttons {
  display: flex;
  gap: 0.5rem;
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  border: 1px solid transparent;
  border-radius: 6px;
  font-size: 0.875rem;
  font-weight: 500;
  text-decoration: none;
  cursor: pointer;
  transition: all 0.2s;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-sm {
  padding: 0.375rem 0.75rem;
  font-size: 0.75rem;
}

.btn-primary {
  background: #2da44e;
  color: white;
  border-color: #2da44e;
}

.btn-primary:hover:not(:disabled) {
  background: #2c974b;
  border-color: #2c974b;
}

.btn-secondary {
  background: #f6f8fa;
  color: #24292f;
  border-color: #d0d7de;
}

.btn-secondary:hover:not(:disabled) {
  background: #f3f4f6;
  border-color: #d0d7de;
}

.btn-danger {
  background: #da3633;
  color: white;
  border-color: #da3633;
}

.btn-danger:hover:not(:disabled) {
  background: #b62324;
  border-color: #b62324;
}

.btn-danger-outline {
  background: transparent;
  color: #da3633;
  border-color: #da3633;
}

.btn-danger-outline:hover:not(:disabled) {
  background: #da3633;
  color: white;
}

.empty-state {
  padding: 3rem;
  text-align: center;
  color: #656d76;
}

.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal {
  background: white;
  border-radius: 12px;
  max-width: 500px;
  width: 90%;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.5rem;
  border-bottom: 1px solid #e1e5e9;
}

.modal-header h3 {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
  color: #24292f;
}

.modal-close {
  background: none;
  border: none;
  padding: 0.5rem;
  cursor: pointer;
  color: #656d76;
  border-radius: 4px;
}

.modal-close:hover {
  background: #f6f8fa;
}

.modal-body {
  padding: 1.5rem;
}

.modal-body p {
  margin: 0 0 1rem 0;
  color: #24292f;
  line-height: 1.5;
}

.form-group {
  margin-bottom: 1.5rem;
}

.form-group:last-child {
  margin-bottom: 0;
}

.form-label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: 500;
  color: #24292f;
}

.form-input,
.form-select,
.form-textarea {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #d0d7de;
  border-radius: 6px;
  font-size: 0.875rem;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.form-input:focus,
.form-select:focus,
.form-textarea:focus {
  outline: none;
  border-color: #0969da;
  box-shadow: 0 0 0 3px rgba(9, 105, 218, 0.1);
}

.form-input.error,
.form-select.error,
.form-textarea.error {
  border-color: #da3633;
}

.form-help {
  margin-top: 0.25rem;
  font-size: 0.75rem;
  color: #656d76;
  line-height: 1.4;
}

.form-error {
  margin-top: 0.25rem;
  font-size: 0.75rem;
  color: #da3633;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 1rem;
  padding: 1.5rem;
  border-top: 1px solid #e1e5e9;
  background: #f6f8fa;
}

@media (max-width: 768px) {
  .member-management {
    padding: 1rem;
  }

  .management-header {
    flex-direction: column;
    gap: 1rem;
    align-items: stretch;
  }

  .search-filter {
    flex-direction: column;
  }

  .search-input,
  .role-filter {
    width: 100%;
  }

  .member-item,
  .invitation-item {
    flex-direction: column;
    gap: 1rem;
    align-items: stretch;
  }

  .member-actions,
  .invitation-actions {
    justify-content: space-between;
  }

  .modal-footer {
    flex-direction: column;
  }
}
</style>
