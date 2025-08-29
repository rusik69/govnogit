<template>
  <div class="organization-dashboard">
    <div class="dashboard-header">
      <div class="organization-info">
        <div class="organization-avatar">
          <img
            v-if="organization.avatar_url"
            :src="organization.avatar_url"
            :alt="organization.display_name"
            class="avatar-image"
          >
          <div v-else class="avatar-placeholder">
            {{ organization.display_name?.charAt(0)?.toUpperCase() || 'O' }}
          </div>
        </div>
        <div class="organization-details">
          <h1 class="organization-name">{{ organization.display_name || organization.name }}</h1>
          <p v-if="organization.description" class="organization-description">
            {{ organization.description }}
          </p>
          <div class="organization-meta">
            <span v-if="organization.location" class="meta-item">
              <i class="icon-location"></i>
              {{ organization.location }}
            </span>
            <span v-if="organization.website" class="meta-item">
              <i class="icon-link"></i>
              <a :href="organization.website" target="_blank" rel="noopener noreferrer">
                {{ organization.website }}
              </a>
            </span>
            <span class="meta-item">
              <i class="icon-calendar"></i>
              Created {{ formatDate(organization.created_at) }}
            </span>
          </div>
        </div>
      </div>
      <div class="dashboard-actions">
        <button
          v-if="canManageOrganization"
          @click="$emit('edit-organization')"
          class="btn btn-secondary"
        >
          <i class="icon-settings"></i>
          Settings
        </button>
        <button
          v-if="canManageMembers"
          @click="$emit('manage-members')"
          class="btn btn-primary"
        >
          <i class="icon-users"></i>
          Manage Members
        </button>
      </div>
    </div>

    <div class="dashboard-content">
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon">
            <i class="icon-users"></i>
          </div>
          <div class="stat-content">
            <div class="stat-value">{{ stats.members_count || 0 }}</div>
            <div class="stat-label">Members</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon">
            <i class="icon-repository"></i>
          </div>
          <div class="stat-content">
            <div class="stat-value">{{ stats.repositories_count || 0 }}</div>
            <div class="stat-label">Repositories</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon">
            <i class="icon-activity"></i>
          </div>
          <div class="stat-content">
            <div class="stat-value">{{ stats.commits_count || 0 }}</div>
            <div class="stat-label">Commits</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon">
            <i class="icon-storage"></i>
          </div>
          <div class="stat-content">
            <div class="stat-value">{{ formatSize(stats.total_size || 0) }}</div>
            <div class="stat-label">Storage Used</div>
          </div>
        </div>
      </div>

      <div class="dashboard-sections">
        <div class="section">
          <div class="section-header">
            <h2>Recent Activity</h2>
            <button @click="viewAllActivity" class="btn btn-link">View All</button>
          </div>
          <div class="activity-list">
            <div
              v-for="activity in recentActivity"
              :key="activity.id"
              class="activity-item"
            >
              <div class="activity-avatar">
                <img
                  v-if="activity.user.avatar_url"
                  :src="activity.user.avatar_url"
                  :alt="activity.user.username"
                >
                <div v-else class="avatar-placeholder small">
                  {{ (activity.user.username || 'U').charAt(0).toUpperCase() }}
                </div>
              </div>
              <div class="activity-content">
                <div class="activity-description">
                  <strong>{{ activity.user.username }}</strong>
                  {{ activity.description }}
                </div>
                <div class="activity-time">{{ formatRelativeTime(activity.created_at) }}</div>
              </div>
            </div>
            <div v-if="!recentActivity.length" class="empty-state">
              <p>No recent activity</p>
            </div>
          </div>
        </div>

        <div class="section">
          <div class="section-header">
            <h2>Top Repositories</h2>
            <button @click="$emit('view-repositories')" class="btn btn-link">View All</button>
          </div>
          <div class="repository-list">
            <div
              v-for="repo in safeTopRepositories"
              :key="repo.id"
              class="repository-item"
              @click="$emit('view-repository', repo)"
            >
              <div class="repository-info">
                <h3 class="repository-name">{{ repo.name }}</h3>
                <p v-if="repo.description" class="repository-description">
                  {{ repo.description }}
                </p>
                <div class="repository-meta">
                  <span class="meta-item">
                    <i class="icon-star"></i>
                    {{ repo.stars_count || 0 }}
                  </span>
                  <span class="meta-item">
                    <i class="icon-fork"></i>
                    {{ repo.forks_count || 0 }}
                  </span>
                  <span class="meta-item">
                    <i class="icon-clock"></i>
                    Updated {{ formatRelativeTime(repo.updated_at) }}
                  </span>
                </div>
              </div>
              <div class="repository-visibility">
                <span :class="['visibility-badge', repo.visibility]">
                  {{ repo.visibility }}
                </span>
              </div>
            </div>
            <div v-if="!safeTopRepositories.length" class="empty-state">
              <p>No repositories yet</p>
              <button
                v-if="canCreateRepositories"
                @click="$emit('create-repository')"
                class="btn btn-primary"
              >
                Create Repository
              </button>
            </div>
          </div>
        </div>

        <div class="section">
          <div class="section-header">
            <h2>Team Members</h2>
            <button
              v-if="canManageMembers"
              @click="$emit('manage-members')"
              class="btn btn-link"
            >
              Manage
            </button>
          </div>
          <div class="members-grid">
            <div
              v-for="member in safeRecentMembers"
              :key="member.id"
              class="member-card"
            >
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
              <div class="member-info">
                <h4 class="member-name">{{ member.user.full_name || member.user.username }}</h4>
                <p class="member-username">@{{ member.user.username }}</p>
                <span :class="['role-badge', member.role]">{{ member.role }}</span>
              </div>
            </div>
            <div v-if="!safeRecentMembers.length" class="empty-state">
              <p>No members yet</p>
            </div>
          </div>
        </div>
      </div>
    </div>

    <LoadingSpinner v-if="loading" />
  </div>
</template>

<script>
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'

export default {
  name: 'OrganizationDashboard',
  components: {
    LoadingSpinner
  },
  props: {
    organization: {
      type: Object,
      required: true
    },
    stats: {
      type: Object,
      default: () => ({})
    },
    recentActivity: {
      type: Array,
      default: () => []
    },
    topRepositories: {
      type: Array,
      default: () => []
    },
    recentMembers: {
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
    }
  },
  emits: [
    'edit-organization',
    'manage-members',
    'view-repositories',
    'view-repository',
    'create-repository'
  ],
  computed: {
    safeTopRepositories() {
      return Array.isArray(this.topRepositories) ? this.topRepositories : []
    },
    safeRecentMembers() {
      return Array.isArray(this.recentMembers) ? this.recentMembers : []
    },
    canManageOrganization() {
      return ['owner', 'admin'].includes(this.userRole)
    },
    canManageMembers() {
      return ['owner', 'admin'].includes(this.userRole)
    },
    canCreateRepositories() {
      return ['owner', 'admin', 'maintainer', 'developer'].includes(this.userRole)
    }
  },
  methods: {
    formatDate(dateString) {
      if (!dateString) return ''
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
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
    },
    formatSize(bytes) {
      if (!bytes) return '0 B'
      const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
      const i = Math.floor(Math.log(bytes) / Math.log(1024))
      return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`
    },
    viewAllActivity() {
      this.$emit('view-activity')
    }
  }
}
</script>

<style scoped>
.organization-dashboard {
  max-width: 1200px;
  margin: 0 auto;
  padding: 2rem;
}

.dashboard-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 2rem;
  padding-bottom: 2rem;
  border-bottom: 1px solid #e1e5e9;
}

.organization-info {
  display: flex;
  gap: 1rem;
}

.organization-avatar {
  flex-shrink: 0;
}

.avatar-image {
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
  font-weight: 600;
}

.avatar-placeholder.small {
  width: 32px;
  height: 32px;
  font-size: 0.875rem;
  border-radius: 50%;
}

.organization-details h1 {
  margin: 0 0 0.5rem 0;
  font-size: 2rem;
  font-weight: 700;
  color: #24292f;
}

.organization-description {
  margin: 0 0 1rem 0;
  color: #656d76;
  font-size: 1.125rem;
  line-height: 1.5;
}

.organization-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  color: #656d76;
  font-size: 0.875rem;
}

.meta-item a {
  color: #0969da;
  text-decoration: none;
}

.meta-item a:hover {
  text-decoration: underline;
}

.dashboard-actions {
  display: flex;
  gap: 0.75rem;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
  margin-bottom: 2rem;
}

.stat-card {
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--radius-xl);
  padding: var(--space-6);
  display: flex;
  align-items: center;
  gap: var(--space-4);
  box-shadow: var(--card-shadow);
  transition: var(--transition-shadow);
}

.stat-card:hover {
  box-shadow: var(--card-shadow-hover);
}

.stat-icon {
  width: 48px;
  height: 48px;
  border-radius: var(--radius-xl);
  background: var(--color-bg-tertiary);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text-muted);
  font-size: var(--font-size-xl);
}

.stat-value {
  font-size: var(--font-size-2xl);
  font-weight: var(--font-weight-bold);
  color: var(--color-text-primary);
  line-height: var(--line-height-tight);
}

.stat-label {
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  margin-top: var(--space-1);
}

.dashboard-sections {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-8);
}

.section {
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--radius-xl);
  overflow: hidden;
  box-shadow: var(--card-shadow);
}

.section:last-child {
  grid-column: 1 / -1;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 1.5rem;
  border-bottom: 1px solid #d0d7de;
  background: #f6f8fa;
}

.section-header h2 {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 600;
  color: #24292f;
}

.activity-list,
.repository-list {
  max-height: 400px;
  overflow-y: auto;
}

.activity-item {
  display: flex;
  gap: 0.75rem;
  padding: 1rem 1.5rem;
  border-bottom: 1px solid #f6f8fa;
}

.activity-item:last-child {
  border-bottom: none;
}

.activity-avatar img,
.member-avatar img {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  object-fit: cover;
}

.activity-content {
  flex: 1;
  min-width: 0;
}

.activity-description {
  color: #24292f;
  font-size: 0.875rem;
  line-height: 1.4;
  margin-bottom: 0.25rem;
}

.activity-time {
  color: #656d76;
  font-size: 0.75rem;
}

.repository-item {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 1rem 1.5rem;
  border-bottom: 1px solid #f6f8fa;
  cursor: pointer;
  transition: background-color 0.2s;
}

.repository-item:hover {
  background: #f6f8fa;
}

.repository-item:last-child {
  border-bottom: none;
}

.repository-name {
  margin: 0 0 0.25rem 0;
  font-size: 1rem;
  font-weight: 600;
  color: #0969da;
}

.repository-description {
  margin: 0 0 0.5rem 0;
  color: #656d76;
  font-size: 0.875rem;
  line-height: 1.4;
}

.repository-meta {
  display: flex;
  gap: 1rem;
}

.visibility-badge {
  padding: 0.25rem 0.5rem;
  border-radius: 6px;
  font-size: 0.75rem;
  font-weight: 500;
  text-transform: capitalize;
}

.visibility-badge.public {
  background: #dafbe1;
  color: #1a7f37;
}

.visibility-badge.private {
  background: #fff8c5;
  color: #9a6700;
}

.members-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 1rem;
  padding: 1.5rem;
}

.member-card {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-4);
  border: 1px solid var(--card-border);
  border-radius: var(--radius-lg);
  background: var(--card-bg);
  box-shadow: var(--card-shadow);
  transition: var(--transition-shadow);
}

.member-card:hover {
  box-shadow: var(--card-shadow-hover);
}

.member-avatar {
  flex-shrink: 0;
}

.member-info {
  min-width: 0;
  flex: 1;
}

.member-name {
  margin: 0 0 var(--space-1) 0;
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.member-username {
  margin: 0 0 var(--space-2) 0;
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.role-badge {
  padding: 0.125rem 0.375rem;
  border-radius: 4px;
  font-size: 0.625rem;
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

.empty-state {
  padding: 2rem;
  text-align: center;
  color: #656d76;
}

.empty-state p {
  margin: 0 0 1rem 0;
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

.btn-primary {
  background: #2da44e;
  color: white;
  border-color: #2da44e;
}

.btn-primary:hover {
  background: #2c974b;
  border-color: #2c974b;
}

.btn-secondary {
  background: #f6f8fa;
  color: #24292f;
  border-color: #d0d7de;
}

.btn-secondary:hover {
  background: #f3f4f6;
  border-color: #d0d7de;
}

.btn-link {
  background: transparent;
  color: #0969da;
  border: none;
  padding: 0.25rem 0.5rem;
}

.btn-link:hover {
  color: #0550ae;
  text-decoration: underline;
}

@media (max-width: 768px) {
  .organization-dashboard {
    padding: 1rem;
  }

  .dashboard-header {
    flex-direction: column;
    gap: 1rem;
    align-items: stretch;
  }

  .dashboard-sections {
    grid-template-columns: 1fr;
  }

  .stats-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .members-grid {
    grid-template-columns: 1fr;
  }
}
</style>
