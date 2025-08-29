<template>
  <div class="invitation-accept">
    <div class="container">
      <!-- Loading State -->
      <div v-if="loading" class="loading-container">
        <LoadingSpinner />
        <p>Loading invitation details...</p>
      </div>

      <!-- Error State -->
      <div v-else-if="error" class="error-container">
        <div class="error-card">
          <div class="error-icon">
            <XCircleIcon />
          </div>
          <h1>Invitation Error</h1>
          <p class="error-message">{{ error }}</p>
          <div class="error-actions">
            <router-link to="/login" class="btn btn-primary">
              Go to Login
            </router-link>
            <router-link to="/" class="btn btn-secondary">
              Go Home
            </router-link>
          </div>
        </div>
      </div>

      <!-- Success State with Onboarding -->
      <div v-else-if="accepted" class="success-container">
        <OrganizationOnboarding
          v-if="showOnboarding"
          :organization="invitation.organization"
          :user-role="invitation.invitation.role"
          @complete="handleOnboardingComplete"
          @skip="handleOnboardingSkip"
        />
        <div v-else class="success-card">
          <div class="success-icon">
            <CheckCircleIcon />
          </div>
          <h1>Welcome to {{ invitation.organization.display_name }}!</h1>
          <p class="success-message">
            You've successfully joined the organization as a
            <span :class="['role-badge', invitation.invitation.role]">
              {{ invitation.invitation.role }}
            </span>
          </p>
          <div class="success-actions">
            <button
              @click="startOnboarding"
              class="btn btn-primary"
            >
              <i class="icon-rocket"></i>
              Get Started
            </button>
            <router-link
              :to="`/organizations/${invitation.organization.id}`"
              class="btn btn-secondary"
            >
              <i class="icon-building"></i>
              Visit Organization
            </router-link>
          </div>
        </div>
      </div>

      <!-- Invitation Details -->
      <div v-else class="invitation-container">
        <div class="invitation-card">
          <div class="invitation-header">
            <div class="organization-info">
              <div class="organization-avatar">
                <img
                  v-if="invitation.organization.avatar_url"
                  :src="invitation.organization.avatar_url"
                  :alt="invitation.organization.display_name"
                >
                <div v-else class="avatar-placeholder">
                  {{ (invitation.organization.display_name || 'O').charAt(0).toUpperCase() }}
                </div>
              </div>
              <div class="organization-details">
                <h1>{{ invitation.organization.display_name }}</h1>
                <p v-if="invitation.organization.description" class="organization-description">
                  {{ invitation.organization.description }}
                </p>
              </div>
            </div>
          </div>

          <div class="invitation-body">
            <div class="invitation-message">
              <h2>You're invited to join this organization!</h2>
              <p>
                <strong>{{ invitation.inviter.full_name || invitation.inviter.username }}</strong>
                has invited you to join <strong>{{ invitation.organization.display_name }}</strong>
                as a <span :class="['role-badge', invitation.invitation.role]">{{ invitation.invitation.role }}</span>.
              </p>
            </div>

            <div class="invitation-details">
              <div class="detail-item">
                <div class="detail-label">Invited by</div>
                <div class="detail-value">
                  <div class="inviter-info">
                    <div class="inviter-avatar">
                      <img
                        v-if="invitation.inviter.avatar_url"
                        :src="invitation.inviter.avatar_url"
                        :alt="invitation.inviter.username"
                      >
                      <div v-else class="avatar-placeholder small">
                        {{ (invitation.inviter.username || 'U').charAt(0).toUpperCase() }}
                      </div>
                    </div>
                    <div class="inviter-details">
                      <div class="inviter-name">
                        {{ invitation.inviter.full_name || invitation.inviter.username }}
                      </div>
                      <div class="inviter-username">@{{ invitation.inviter.username }}</div>
                    </div>
                  </div>
                </div>
              </div>

              <div class="detail-item">
                <div class="detail-label">Your role</div>
                <div class="detail-value">
                  <span :class="['role-badge', invitation.invitation.role]">
                    {{ invitation.invitation.role }}
                  </span>
                  <div class="role-description">
                    {{ getRoleDescription(invitation.invitation.role) }}
                  </div>
                </div>
              </div>

              <div class="detail-item">
                <div class="detail-label">Invitation expires</div>
                <div class="detail-value">
                  <div class="expiry-info">
                    <span class="expiry-date">{{ formatDate(invitation.invitation.expires_at) }}</span>
                    <span class="expiry-relative">({{ formatRelativeTime(invitation.invitation.expires_at) }})</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="organization-stats" v-if="organizationStats">
              <h3>Organization Overview</h3>
              <div class="stats-grid">
                <div class="stat-item">
                  <div class="stat-value">{{ organizationStats.total_members || 0 }}</div>
                  <div class="stat-label">Members</div>
                </div>
                <div class="stat-item">
                  <div class="stat-value">{{ organizationStats.repository_count || 0 }}</div>
                  <div class="stat-label">Repositories</div>
                </div>
                <div class="stat-item">
                  <div class="stat-value">{{ organizationStats.recent_joins || 0 }}</div>
                  <div class="stat-label">Recent Joins</div>
                </div>
              </div>
            </div>
          </div>

          <div class="invitation-footer">
            <div class="invitation-actions">
              <button
                @click="acceptInvitation"
                class="btn btn-primary btn-large"
                :disabled="accepting"
              >
                <LoadingSpinner v-if="accepting" size="small" />
                <CheckCircleIcon v-else />
                {{ accepting ? 'Accepting...' : 'Accept Invitation' }}
              </button>
              <button
                @click="declineInvitation"
                class="btn btn-secondary btn-large"
                :disabled="accepting"
              >
                <XCircleIcon />
                Decline
              </button>
            </div>

            <div class="invitation-note">
              <p>
                By accepting this invitation, you'll gain access to the organization's
                repositories and resources based on your assigned role.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import CheckCircleIcon from '@/components/common/icons/CheckCircleIcon.vue'
import XCircleIcon from '@/components/common/icons/XCircleIcon.vue'
import OrganizationOnboarding from '@/components/organization/OrganizationOnboarding.vue'
import organizationService from '@/services/organization'

export default {
  name: 'InvitationAccept',
  components: {
    LoadingSpinner,
    CheckCircleIcon,
    XCircleIcon,
    OrganizationOnboarding
  },
  data() {
    return {
      invitation: null,
      organizationStats: null,
      loading: true,
      accepting: false,
      accepted: false,
      showOnboarding: false,
      error: null
    }
  },
  async created() {
    await this.loadInvitationDetails()
  },
  methods: {
    async loadInvitationDetails() {
      try {
        this.loading = true
        this.error = null

        const token = this.$route.params.token
        if (!token) {
          this.error = 'Invalid invitation link'
          return
        }

        // Get invitation details
        const response = await fetch(`/api/invitations/${token}`, {
          headers: {
            'Authorization': `Bearer ${this.$store.getters.token}`
          }
        })

        if (!response.ok) {
          const errorData = await response.json()
          if (response.status === 404) {
            this.error = 'Invitation not found or has expired'
          } else if (response.status === 401) {
            // Redirect to login with return URL
            this.$router.push({
              path: '/login',
              query: { redirect: this.$route.fullPath }
            })
            return
          } else {
            this.error = errorData.message || 'Failed to load invitation details'
          }
          return
        }

        const data = await response.json()
        this.invitation = data

        // Load organization stats if available
        try {
          const statsResult = await organizationService.getOrganizationStats(data.organization.id)
          if (statsResult.success) {
            this.organizationStats = statsResult.data.statistics
          }
        } catch (error) {
          // Stats are optional, don't fail if we can't load them
          console.warn('Failed to load organization stats:', error)
        }

      } catch (error) {
        console.error('Failed to load invitation:', error)
        this.error = 'Failed to load invitation details'
      } finally {
        this.loading = false
      }
    },

    async acceptInvitation() {
      try {
        this.accepting = true

        const token = this.$route.params.token
        const response = await fetch(`/api/invitations/${token}/accept`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${this.$store.getters.token}`,
            'Content-Type': 'application/json'
          }
        })

        if (!response.ok) {
          const errorData = await response.json()
          throw new Error(errorData.message || 'Failed to accept invitation')
        }

        this.accepted = true

        // Show success toast
        this.$store.dispatch('showToast', {
          type: 'success',
          message: `Welcome to ${this.invitation.organization.display_name}!`
        })

        // Refresh user organizations in store if available
        if (this.$store.dispatch('refreshUserOrganizations') && typeof this.$store.dispatch('refreshUserOrganizations') === 'function') {
          this.$store.dispatch('refreshUserOrganizations')
        }

      } catch (error) {
        console.error('Failed to accept invitation:', error)
        this.$store.dispatch('showToast', {
          type: 'error',
          message: error.message || 'Failed to accept invitation'
        })
      } finally {
        this.accepting = false
      }
    },

    declineInvitation() {
      // For now, just redirect to dashboard
      // In the future, we could add a decline endpoint
      this.$router.push('/dashboard')
    },

    startOnboarding() {
      this.showOnboarding = true
    },

    handleOnboardingComplete() {
      this.showOnboarding = false
      this.$router.push(`/organizations/${this.invitation.organization.id}`)
    },

    handleOnboardingSkip() {
      this.showOnboarding = false
      this.$router.push(`/organizations/${this.invitation.organization.id}`)
    },

    getRoleDescription(role) {
      const descriptions = {
        owner: 'Full access to organization settings, members, and repositories',
        admin: 'Can manage members and repositories, but cannot delete the organization',
        maintainer: 'Can manage repositories and their settings',
        developer: 'Can create repositories and contribute to projects',
        guest: 'Read-only access to public repositories'
      }
      return descriptions[role] || 'Organization member'
    },

    formatDate(dateString) {
      if (!dateString) return ''
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    },

    formatRelativeTime(dateString) {
      if (!dateString) return ''
      const date = new Date(dateString)
      const now = new Date()
      const diffInSeconds = Math.floor((date - now) / 1000)

      if (diffInSeconds < 0) return 'expired'
      if (diffInSeconds < 3600) return `expires in ${Math.floor(diffInSeconds / 60)} minutes`
      if (diffInSeconds < 86400) return `expires in ${Math.floor(diffInSeconds / 3600)} hours`
      if (diffInSeconds < 2592000) return `expires in ${Math.floor(diffInSeconds / 86400)} days`

      return 'expires soon'
    }
  }
}
</script>

<style scoped>
.invitation-accept {
  min-height: 100vh;
  background: linear-gradient(135deg, #f6f8fa 0%, #e1e5e9 100%);
  padding: 2rem 1rem;
}

.container {
  max-width: 800px;
  margin: 0 auto;
}

.loading-container,
.error-container,
.success-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 60vh;
  text-align: center;
}

.error-card,
.success-card {
  background: white;
  border-radius: 16px;
  padding: 3rem;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.1);
  max-width: 500px;
  width: 100%;
}

.error-icon,
.success-icon {
  width: 64px;
  height: 64px;
  margin: 0 auto 1.5rem;
  color: #da3633;
}

.success-icon {
  color: #2da44e;
}

.error-card h1,
.success-card h1 {
  margin: 0 0 1rem 0;
  font-size: 1.75rem;
  font-weight: 700;
  color: #24292f;
}

.error-message,
.success-message {
  margin: 0 0 2rem 0;
  color: #656d76;
  font-size: 1.125rem;
  line-height: 1.5;
}

.welcome-info {
  background: #f6f8fa;
  border-radius: 8px;
  padding: 1.5rem;
  margin: 2rem 0;
  text-align: left;
}

.welcome-info h3 {
  margin: 0 0 1rem 0;
  font-size: 1.125rem;
  font-weight: 600;
  color: #24292f;
}

.welcome-info ul {
  margin: 0;
  padding-left: 1.5rem;
  color: #656d76;
}

.welcome-info li {
  margin-bottom: 0.5rem;
}

.error-actions,
.success-actions {
  display: flex;
  gap: 1rem;
  justify-content: center;
  flex-wrap: wrap;
}

.invitation-container {
  display: flex;
  justify-content: center;
}

.invitation-card {
  background: white;
  border-radius: 16px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.1);
  overflow: hidden;
  width: 100%;
  max-width: 700px;
}

.invitation-header {
  background: linear-gradient(135deg, #24292f 0%, #40464e 100%);
  color: white;
  padding: 2rem;
}

.organization-info {
  display: flex;
  align-items: center;
  gap: 1.5rem;
}

.organization-avatar img {
  width: 80px;
  height: 80px;
  border-radius: 12px;
  object-fit: cover;
}

.avatar-placeholder {
  width: 80px;
  height: 80px;
  border-radius: 12px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 2rem;
  font-weight: 700;
}

.avatar-placeholder.small {
  width: 40px;
  height: 40px;
  font-size: 1rem;
  border-radius: 50%;
}

.organization-details h1 {
  margin: 0 0 0.5rem 0;
  font-size: 2rem;
  font-weight: 700;
}

.organization-description {
  margin: 0;
  opacity: 0.9;
  font-size: 1.125rem;
}

.invitation-body {
  padding: 2rem;
}

.invitation-message {
  text-align: center;
  margin-bottom: 2rem;
}

.invitation-message h2 {
  margin: 0 0 1rem 0;
  font-size: 1.5rem;
  font-weight: 600;
  color: #24292f;
}

.invitation-message p {
  margin: 0;
  color: #656d76;
  font-size: 1.125rem;
  line-height: 1.6;
}

.invitation-details {
  background: #f6f8fa;
  border-radius: 12px;
  padding: 1.5rem;
  margin: 2rem 0;
}

.detail-item {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 1rem 0;
  border-bottom: 1px solid #e1e5e9;
}

.detail-item:last-child {
  border-bottom: none;
}

.detail-label {
  font-weight: 600;
  color: #24292f;
  min-width: 120px;
}

.detail-value {
  flex: 1;
  text-align: right;
}

.inviter-info {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  justify-content: flex-end;
}

.inviter-details {
  text-align: right;
}

.inviter-name {
  font-weight: 600;
  color: #24292f;
}

.inviter-username {
  color: #656d76;
  font-size: 0.875rem;
}

.role-badge {
  display: inline-block;
  padding: 0.375rem 0.75rem;
  border-radius: 6px;
  font-size: 0.875rem;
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

.role-description {
  margin-top: 0.25rem;
  font-size: 0.75rem;
  color: #656d76;
  line-height: 1.4;
}

.expiry-info {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.25rem;
}

.expiry-date {
  font-weight: 500;
  color: #24292f;
}

.expiry-relative {
  font-size: 0.75rem;
  color: #cf222e;
}

.organization-stats {
  margin: 2rem 0;
}

.organization-stats h3 {
  margin: 0 0 1rem 0;
  font-size: 1.125rem;
  font-weight: 600;
  color: #24292f;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 1rem;
}

.stat-item {
  text-align: center;
  padding: 1rem;
  background: white;
  border: 1px solid #e1e5e9;
  border-radius: 8px;
}

.stat-value {
  font-size: 1.5rem;
  font-weight: 700;
  color: #24292f;
  margin-bottom: 0.25rem;
}

.stat-label {
  font-size: 0.875rem;
  color: #656d76;
}

.invitation-footer {
  background: #f6f8fa;
  padding: 2rem;
  border-top: 1px solid #e1e5e9;
}

.invitation-actions {
  display: flex;
  gap: 1rem;
  justify-content: center;
  margin-bottom: 1.5rem;
}

.invitation-note {
  text-align: center;
}

.invitation-note p {
  margin: 0;
  color: #656d76;
  font-size: 0.875rem;
  line-height: 1.5;
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1.5rem;
  border: 1px solid transparent;
  border-radius: 8px;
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

.btn-large {
  padding: 1rem 2rem;
  font-size: 1rem;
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

@media (max-width: 768px) {
  .invitation-accept {
    padding: 1rem;
  }

  .organization-info {
    flex-direction: column;
    text-align: center;
    gap: 1rem;
  }

  .organization-details h1 {
    font-size: 1.5rem;
  }

  .detail-item {
    flex-direction: column;
    gap: 0.5rem;
    align-items: stretch;
  }

  .detail-value {
    text-align: left;
  }

  .inviter-info {
    justify-content: flex-start;
  }

  .inviter-details {
    text-align: left;
  }

  .expiry-info {
    align-items: flex-start;
  }

  .invitation-actions {
    flex-direction: column;
  }

  .stats-grid {
    grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));
  }
}
</style>
