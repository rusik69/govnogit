<template>
  <div class="organization-onboarding">
    <div class="onboarding-container">
      <div class="onboarding-header">
        <div class="organization-info">
          <div class="organization-avatar">
            <img
              v-if="organization.avatar_url"
              :src="organization.avatar_url"
              :alt="organization.display_name"
            >
            <div v-else class="avatar-placeholder">
              {{ (organization.display_name || 'O').charAt(0).toUpperCase() }}
            </div>
          </div>
          <div class="organization-details">
            <h1>Welcome to {{ organization.display_name }}!</h1>
            <p v-if="organization.description" class="organization-description">
              {{ organization.description }}
            </p>
          </div>
        </div>
        <div class="welcome-badge">
          <CheckCircleIcon />
          <span>You're now a member!</span>
        </div>
      </div>

      <div class="onboarding-content">
        <div class="onboarding-steps">
          <div class="step-item" :class="{ completed: currentStep > 0 }">
            <div class="step-number">1</div>
            <div class="step-content">
              <h3>Get to know your team</h3>
              <p>Meet your fellow organization members and see who you'll be collaborating with.</p>
              <div class="step-action">
                <button
                  @click="viewMembers"
                  class="btn btn-primary"
                  :class="{ completed: viewedMembers }"
                >
                  <i class="icon-users"></i>
                  {{ viewedMembers ? 'Members Viewed' : 'View Team Members' }}
                  <CheckCircleIcon v-if="viewedMembers" class="check-icon" />
                </button>
              </div>
            </div>
          </div>

          <div class="step-item" :class="{ completed: currentStep > 1 }">
            <div class="step-number">2</div>
            <div class="step-content">
              <h3>Explore repositories</h3>
              <p>Discover the projects and repositories you now have access to.</p>
              <div class="step-action">
                <button
                  @click="viewRepositories"
                  class="btn btn-primary"
                  :class="{ completed: viewedRepositories }"
                >
                  <i class="icon-repo"></i>
                  {{ viewedRepositories ? 'Repositories Viewed' : 'Browse Repositories' }}
                  <CheckCircleIcon v-if="viewedRepositories" class="check-icon" />
                </button>
              </div>
            </div>
          </div>

          <div class="step-item" :class="{ completed: currentStep > 2 }">
            <div class="step-number">3</div>
            <div class="step-content">
              <h3>Complete your profile</h3>
              <p>Make sure your profile is up to date so your team can get to know you better.</p>
              <div class="step-action">
                <button
                  @click="updateProfile"
                  class="btn btn-primary"
                  :class="{ completed: profileUpdated }"
                >
                  <i class="icon-user"></i>
                  {{ profileUpdated ? 'Profile Updated' : 'Update Profile' }}
                  <CheckCircleIcon v-if="profileUpdated" class="check-icon" />
                </button>
              </div>
            </div>
          </div>

          <div class="step-item" :class="{ completed: currentStep > 3 }">
            <div class="step-number">4</div>
            <div class="step-content">
              <h3>Start collaborating</h3>
              <p>You're all set! Start contributing to projects and collaborating with your team.</p>
              <div class="step-action">
                <button
                  @click="goToDashboard"
                  class="btn btn-success"
                >
                  <i class="icon-rocket"></i>
                  Go to Dashboard
                </button>
              </div>
            </div>
          </div>
        </div>

        <div class="onboarding-sidebar">
          <div class="progress-card">
            <h3>Your Progress</h3>
            <div class="progress-bar">
              <div class="progress-fill" :style="{ width: progressPercentage + '%' }"></div>
            </div>
            <p class="progress-text">{{ completedSteps }} of 4 steps completed</p>
          </div>

          <div class="role-card">
            <h3>Your Role</h3>
            <div class="role-info">
              <span :class="['role-badge', userRole]">{{ userRole }}</span>
              <p class="role-description">{{ getRoleDescription(userRole) }}</p>
            </div>
          </div>

          <div class="quick-links">
            <h3>Quick Links</h3>
            <div class="link-list">
              <router-link
                :to="`/organizations/${organization.id}`"
                class="quick-link"
              >
                <i class="icon-building"></i>
                Organization Dashboard
              </router-link>
              <router-link
                :to="`/organizations/${organization.id}/members`"
                class="quick-link"
              >
                <i class="icon-users"></i>
                Team Members
              </router-link>
              <router-link
                :to="`/organizations/${organization.id}/repositories`"
                class="quick-link"
              >
                <i class="icon-repo"></i>
                Repositories
              </router-link>
              <router-link to="/profile" class="quick-link">
                <i class="icon-user"></i>
                My Profile
              </router-link>
            </div>
          </div>

          <div class="help-card">
            <h3>Need Help?</h3>
            <p>If you have any questions about using the platform or your role in the organization, don't hesitate to reach out to your team members or administrators.</p>
            <div class="help-actions">
              <button @click="showHelp" class="btn btn-secondary btn-sm">
                <i class="icon-help"></i>
                View Help Guide
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="onboarding-footer">
        <div class="footer-actions">
          <button @click="skipOnboarding" class="btn btn-secondary">
            Skip Onboarding
          </button>
          <button
            v-if="completedSteps < 4"
            @click="nextStep"
            class="btn btn-primary"
            :disabled="!canProceedToNext"
          >
            Next Step
          </button>
          <button
            v-else
            @click="completeOnboarding"
            class="btn btn-success"
          >
            <i class="icon-check"></i>
            Complete Onboarding
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import CheckCircleIcon from '@/components/common/icons/CheckCircleIcon.vue'

export default {
  name: 'OrganizationOnboarding',
  components: {
    CheckCircleIcon
  },
  props: {
    organization: {
      type: Object,
      required: true
    },
    userRole: {
      type: String,
      required: true
    }
  },
  emits: ['complete', 'skip'],
  data() {
    return {
      currentStep: 0,
      viewedMembers: false,
      viewedRepositories: false,
      profileUpdated: false
    }
  },
  computed: {
    completedSteps() {
      let completed = 0
      if (this.viewedMembers) completed++
      if (this.viewedRepositories) completed++
      if (this.profileUpdated) completed++
      return completed
    },
    progressPercentage() {
      return (this.completedSteps / 4) * 100
    },
    canProceedToNext() {
      switch (this.currentStep) {
      case 0: return this.viewedMembers
      case 1: return this.viewedRepositories
      case 2: return this.profileUpdated
      default: return true
      }
    }
  },
  methods: {
    viewMembers() {
      this.viewedMembers = true
      this.$router.push(`/organizations/${this.organization.id}/members`)
    },

    viewRepositories() {
      this.viewedRepositories = true
      this.$router.push(`/organizations/${this.organization.id}/repositories`)
    },

    updateProfile() {
      this.profileUpdated = true
      this.$router.push('/profile?tab=settings')
    },

    goToDashboard() {
      this.$router.push('/dashboard')
    },

    nextStep() {
      if (this.currentStep < 3) {
        this.currentStep++
      }
    },

    skipOnboarding() {
      this.$emit('skip')
      this.$router.push(`/organizations/${this.organization.id}`)
    },

    completeOnboarding() {
      this.$emit('complete')
      this.$router.push(`/organizations/${this.organization.id}`)
    },

    showHelp() {
      // Could open a help modal or navigate to help page
      window.open('/help/getting-started', '_blank')
    },

    getRoleDescription(role) {
      const descriptions = {
        owner: 'You have full control over this organization, including member management and settings.',
        admin: 'You can manage members and repositories, but cannot delete the organization.',
        maintainer: 'You can manage repositories and their settings within the organization.',
        developer: 'You can create repositories and contribute to projects in the organization.',
        guest: 'You have read-only access to public repositories in the organization.'
      }
      return descriptions[role] || 'You are a member of this organization.'
    }
  }
}
</script>

<style scoped>
.organization-onboarding {
  min-height: 100vh;
  background: linear-gradient(135deg, #f6f8fa 0%, #e1e5e9 100%);
  padding: 2rem 1rem;
}

.onboarding-container {
  max-width: 1200px;
  margin: 0 auto;
}

.onboarding-header {
  background: white;
  border-radius: 16px 16px 0 0;
  padding: 2rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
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

.organization-details h1 {
  margin: 0 0 0.5rem 0;
  font-size: 2rem;
  font-weight: 700;
  color: #24292f;
}

.organization-description {
  margin: 0;
  color: #656d76;
  font-size: 1.125rem;
}

.welcome-badge {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: #2da44e;
  color: white;
  padding: 0.75rem 1.5rem;
  border-radius: 50px;
  font-weight: 500;
}

.welcome-badge svg {
  width: 20px;
  height: 20px;
}

.onboarding-content {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 2rem;
  background: white;
  padding: 2rem;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.onboarding-steps {
  display: flex;
  flex-direction: column;
  gap: 2rem;
}

.step-item {
  display: flex;
  gap: 1.5rem;
  padding: 1.5rem;
  border: 2px solid #e1e5e9;
  border-radius: 12px;
  transition: all 0.3s;
}

.step-item.completed {
  border-color: #2da44e;
  background: #f0f9ff;
}

.step-number {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: #f6f8fa;
  color: #656d76;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 1.125rem;
  flex-shrink: 0;
}

.step-item.completed .step-number {
  background: #2da44e;
  color: white;
}

.step-content {
  flex: 1;
}

.step-content h3 {
  margin: 0 0 0.5rem 0;
  font-size: 1.25rem;
  font-weight: 600;
  color: #24292f;
}

.step-content p {
  margin: 0 0 1rem 0;
  color: #656d76;
  line-height: 1.5;
}

.step-action {
  margin-top: 1rem;
}

.onboarding-sidebar {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.progress-card,
.role-card,
.quick-links,
.help-card {
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--radius-xl);
  padding: var(--space-6);
  box-shadow: var(--card-shadow);
  transition: var(--transition-shadow);
}

.progress-card:hover,
.role-card:hover,
.quick-links:hover,
.help-card:hover {
  box-shadow: var(--card-shadow-hover);
}

.progress-card h3,
.role-card h3,
.quick-links h3,
.help-card h3 {
  margin: 0 0 var(--space-4) 0;
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-primary);
}

.progress-bar {
  width: 100%;
  height: 8px;
  background: #e1e5e9;
  border-radius: 4px;
  overflow: hidden;
  margin-bottom: 0.5rem;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #2da44e 0%, #26a641 100%);
  transition: width 0.3s ease;
}

.progress-text {
  margin: 0;
  color: #656d76;
  font-size: 0.875rem;
}

.role-info {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.role-badge {
  display: inline-block;
  padding: 0.375rem 0.75rem;
  border-radius: 6px;
  font-size: 0.875rem;
  font-weight: 500;
  text-transform: capitalize;
  align-self: flex-start;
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
  margin: 0;
  color: #656d76;
  font-size: 0.875rem;
  line-height: 1.4;
}

.link-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.quick-link {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem;
  background: white;
  border: 1px solid #d0d7de;
  border-radius: 6px;
  color: #24292f;
  text-decoration: none;
  transition: all 0.2s;
}

.quick-link:hover {
  background: #f3f4f6;
  border-color: #0969da;
}

.help-card p {
  margin: 0 0 1rem 0;
  color: #656d76;
  font-size: 0.875rem;
  line-height: 1.5;
}

.help-actions {
  display: flex;
  gap: 0.5rem;
}

.onboarding-footer {
  background: white;
  border-radius: 0 0 16px 16px;
  padding: 2rem;
  border-top: 1px solid #e1e5e9;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.footer-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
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

.btn-sm {
  padding: 0.5rem 1rem;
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

.btn-primary.completed {
  background: #26a641;
  border-color: #26a641;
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

.btn-success {
  background: #2da44e;
  color: white;
  border-color: #2da44e;
}

.btn-success:hover:not(:disabled) {
  background: #26a641;
  border-color: #26a641;
}

.check-icon {
  width: 16px;
  height: 16px;
}

@media (max-width: 768px) {
  .organization-onboarding {
    padding: 1rem;
  }

  .onboarding-header {
    flex-direction: column;
    gap: 1rem;
    text-align: center;
  }

  .organization-info {
    flex-direction: column;
    text-align: center;
  }

  .organization-details h1 {
    font-size: 1.5rem;
  }

  .onboarding-content {
    grid-template-columns: 1fr;
    gap: 1.5rem;
  }

  .step-item {
    flex-direction: column;
    gap: 1rem;
  }

  .step-number {
    align-self: flex-start;
  }

  .footer-actions {
    flex-direction: column;
    gap: 1rem;
  }
}
</style>
