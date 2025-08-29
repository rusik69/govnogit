<template>
  <div class="organization-view">
    <div v-if="loading && !organization" class="loading-container">
      <LoadingSpinner />
    </div>

    <div v-else-if="error" class="error-container">
      <div class="error-content">
        <h2>Organization Not Found</h2>
        <p>{{ error }}</p>
        <router-link to="/" class="btn btn-primary">
          <i class="icon-home"></i>
          Go Home
        </router-link>
      </div>
    </div>

    <div v-else-if="organization" class="organization-content">
      <!-- Navigation Tabs -->
      <nav class="organization-nav">
        <div class="nav-header">
          <div class="organization-info">
            <div class="organization-avatar">
              <img
                v-if="organization.avatar_url"
                :src="organization.avatar_url"
                :alt="organization.display_name || organization.name"
              >
              <div v-else class="avatar-placeholder">
                {{ (organization.display_name || organization.name || 'O').charAt(0).toUpperCase() }}
              </div>
            </div>
            <div class="organization-details">
              <h1>{{ organization.display_name || organization.name }}</h1>
              <p v-if="organization.description">{{ organization.description }}</p>
            </div>
          </div>
        </div>

        <div class="nav-tabs">
          <button
            @click="activeTab = 'dashboard'"
            :class="['nav-tab', { active: activeTab === 'dashboard' }]"
          >
            <i class="icon-dashboard"></i>
            Overview
          </button>
          <button
            @click="activeTab = 'repositories'"
            :class="['nav-tab', { active: activeTab === 'repositories' }]"
          >
            <i class="icon-repository"></i>
            Repositories
            <span class="tab-count">{{ repositoryStats.total || 0 }}</span>
          </button>
          <button
            v-if="canViewMembers"
            @click="activeTab = 'members'"
            :class="['nav-tab', { active: activeTab === 'members' }]"
          >
            <i class="icon-users"></i>
            Members
            <span class="tab-count">{{ members.length }}</span>
          </button>
          <button
            v-if="canManageOrganization"
            @click="activeTab = 'settings'"
            :class="['nav-tab', { active: activeTab === 'settings' }]"
          >
            <i class="icon-settings"></i>
            Settings
          </button>
        </div>
      </nav>

      <!-- Tab Content -->
      <div class="tab-content">
        <!-- Dashboard Tab -->
        <OrganizationDashboard
          v-if="activeTab === 'dashboard'"
          :organization="organization"
          :stats="organizationStats"
          :recent-activity="recentActivity"
          :top-repositories="topRepositories"
          :recent-members="recentMembers"
          :loading="dashboardLoading"
          :user-role="userRole"
          @edit-organization="activeTab = 'settings'"
          @manage-members="activeTab = 'members'"
          @view-repositories="activeTab = 'repositories'"
          @view-repository="handleViewRepository"
          @create-repository="handleCreateRepository"
        />

        <!-- Repositories Tab -->
        <OrganizationRepositories
          v-if="activeTab === 'repositories'"
          :organization="organization"
          :repositories="repositories"
          :stats="repositoryStats"
          :pagination="repositoryPagination"
          :loading="repositoriesLoading"
          :user-role="userRole"
          @create-repository="handleCreateRepository"
          @view-repository="handleViewRepository"
          @edit-repository="handleEditRepository"
          @transfer-repository="handleTransferRepository"
          @archive-repository="handleArchiveRepository"
          @delete-repository="handleDeleteRepository"
          @change-page="handleRepositoryPageChange"
          @update-filters="handleRepositoryFiltersUpdate"
        />

        <!-- Members Tab -->
        <MemberManagement
          v-if="activeTab === 'members' && canViewMembers"
          :organization="organization"
          :members="members"
          :invitations="invitations"
          :loading="membersLoading"
          :user-role="userRole"
          :current-user-id="currentUser?.id"
          @invite-member="handleInviteMember"
          @update-member-role="handleUpdateMemberRole"
          @remove-member="handleRemoveMember"
          @resend-invitation="handleResendInvitation"
          @cancel-invitation="handleCancelInvitation"
        />

        <!-- Settings Tab -->
        <OrganizationSettings
          v-if="activeTab === 'settings' && canManageOrganization"
          :organization="organization"
          :loading="settingsLoading"
          :user-role="userRole"
          @update-organization="handleUpdateOrganization"
          @delete-organization="handleDeleteOrganization"
        />
      </div>
    </div>
  </div>
</template>

<script>
import { mapGetters } from 'vuex'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import OrganizationDashboard from '@/components/organization/OrganizationDashboard.vue'
import OrganizationRepositories from '@/components/organization/OrganizationRepositories.vue'
import MemberManagement from '@/components/organization/MemberManagement.vue'
import OrganizationSettings from '@/components/organization/OrganizationSettings.vue'
import organizationService from '@/services/organization'

export default {
  name: 'Organization',
  components: {
    LoadingSpinner,
    OrganizationDashboard,
    OrganizationRepositories,
    MemberManagement,
    OrganizationSettings
  },
  props: {
    id: {
      type: [String, Number],
      required: true
    }
  },
  data() {
    return {
      organization: null,
      members: [],
      invitations: [],
      repositories: [],
      recentActivity: [],
      topRepositories: [],
      recentMembers: [],
      organizationStats: {},
      repositoryStats: {},
      repositoryPagination: {
        current_page: 1,
        per_page: 20,
        total: 0
      },
      repositoryFilters: {
        search: '',
        visibility: '',
        sort: 'updated',
        order: 'desc'
      },
      activeTab: 'dashboard',
      userRole: 'guest',
      loading: false,
      dashboardLoading: false,
      repositoriesLoading: false,
      membersLoading: false,
      settingsLoading: false,
      error: null
    }
  },
  computed: {
    ...mapGetters(['currentUser']),
    canViewMembers() {
      return ['owner', 'admin', 'maintainer', 'developer'].includes(this.userRole)
    },
    canManageOrganization() {
      return ['owner', 'admin'].includes(this.userRole)
    }
  },
  watch: {
    id: {
      immediate: true,
      handler() {
        this.loadOrganization()
      }
    },
    activeTab(newTab) {
      // Load data when switching tabs
      switch (newTab) {
      case 'dashboard':
        this.loadDashboardData()
        break
      case 'repositories':
        this.loadRepositories()
        break
      case 'members':
        this.loadMembers()
        break
      }
    }
  },
  methods: {
    async loadOrganization() {
      this.loading = true
      this.error = null

      try {
        const result = await organizationService.getOrganization(this.id)

        if (result.success) {
          this.organization = result.data.organization
          this.userRole = result.data.user_role || 'guest'

          // Load initial tab data
          await this.loadDashboardData()
        } else {
          this.error = result.error
        }
      } catch (error) {
        console.error('Failed to load organization:', error)
        this.error = 'Failed to load organization'
      } finally {
        this.loading = false
      }
    },

    async loadDashboardData() {
      if (!this.organization) return

      this.dashboardLoading = true

      try {
        const [statsResult, membersResult, repositoriesResult] = await Promise.all([
          organizationService.getOrganizationStats(this.organization.id),
          organizationService.getOrganizationMembers(this.organization.id),
          organizationService.getOrganizationRepositories(this.organization.id, { limit: 5, sort: 'updated' })
        ])

        if (statsResult.success) {
          this.organizationStats = statsResult.data
        }

        if (membersResult.success) {
          this.recentMembers = membersResult.data.slice(0, 6)
        }

        if (repositoriesResult.success) {
          this.topRepositories = repositoriesResult.data.repositories || []
        }

        // TODO: Load recent activity when backend supports it
        this.recentActivity = []
      } catch (error) {
        console.error('Failed to load dashboard data:', error)
      } finally {
        this.dashboardLoading = false
      }
    },

    async loadRepositories() {
      if (!this.organization) return

      this.repositoriesLoading = true

      try {
        const params = {
          page: this.repositoryPagination.current_page,
          per_page: this.repositoryPagination.per_page,
          ...this.repositoryFilters
        }

        const result = await organizationService.getOrganizationRepositories(this.organization.id, params)

        if (result.success) {
          this.repositories = result.data.repositories || []
          this.repositoryStats = result.data.stats || {}
          this.repositoryPagination = result.data.pagination || this.repositoryPagination
        }
      } catch (error) {
        console.error('Failed to load repositories:', error)
        this.$store.dispatch('showErrorToast', 'Failed to load repositories')
      } finally {
        this.repositoriesLoading = false
      }
    },

    async loadMembers() {
      if (!this.organization || !this.canViewMembers) return

      this.membersLoading = true

      try {
        const [membersResult, invitationsResult] = await Promise.all([
          organizationService.getOrganizationMembers(this.organization.id),
          organizationService.getOrganizationInvitations(this.organization.id)
        ])

        if (membersResult.success) {
          this.members = membersResult.data
        }

        if (invitationsResult.success) {
          this.invitations = invitationsResult.data
        }
      } catch (error) {
        console.error('Failed to load members:', error)
        this.$store.dispatch('showErrorToast', 'Failed to load members')
      } finally {
        this.membersLoading = false
      }
    },

    // Repository handlers
    handleCreateRepository() {
      this.$router.push({
        name: 'CreateRepository',
        query: { organization: this.organization.id }
      })
    },

    handleViewRepository(repository) {
      this.$router.push({
        name: 'Repository',
        params: { id: repository.id }
      })
    },

    handleEditRepository(repository) {
      this.$router.push({
        name: 'EditRepository',
        params: { id: repository.id }
      })
    },

    async handleTransferRepository(repository) {
      // TODO: Implement repository transfer
      console.log('Transfer repository:', repository)
    },

    async handleArchiveRepository({ id, archived }) {
      try {
        // TODO: Implement repository archive/unarchive
        console.log('Archive repository:', id, archived)
        await this.loadRepositories()
        this.$store.dispatch('showSuccessToast',
          archived ? 'Repository archived' : 'Repository unarchived'
        )
      } catch (error) {
        console.error('Failed to archive repository:', error)
        this.$store.dispatch('showErrorToast', 'Failed to update repository')
      }
    },

    async handleDeleteRepository(repositoryId) {
      try {
        // TODO: Implement repository deletion
        console.log('Delete repository:', repositoryId)
        await this.loadRepositories()
        this.$store.dispatch('showSuccessToast', 'Repository deleted')
      } catch (error) {
        console.error('Failed to delete repository:', error)
        this.$store.dispatch('showErrorToast', 'Failed to delete repository')
      }
    },

    handleRepositoryPageChange(page) {
      this.repositoryPagination.current_page = page
      this.loadRepositories()
    },

    handleRepositoryFiltersUpdate(filters) {
      this.repositoryFilters = { ...this.repositoryFilters, ...filters }
      this.repositoryPagination.current_page = 1
      this.loadRepositories()
    },

    // Member handlers
    async handleInviteMember(invitationData) {
      try {
        const result = await organizationService.inviteMember(this.organization.id, invitationData)

        if (result.success) {
          this.$store.dispatch('showSuccessToast', 'Invitation sent successfully')
          await this.loadMembers()
        } else {
          this.$store.dispatch('showErrorToast', result.error)
        }
      } catch (error) {
        console.error('Failed to invite member:', error)
        this.$store.dispatch('showErrorToast', 'Failed to send invitation')
      }
    },

    async handleUpdateMemberRole({ memberId, userId, role }) {
      try {
        const result = await organizationService.updateMemberRole(this.organization.id, memberId, role)

        if (result.success) {
          this.$store.dispatch('showSuccessToast', 'Member role updated')
          await this.loadMembers()
        } else {
          this.$store.dispatch('showErrorToast', result.error)
        }
      } catch (error) {
        console.error('Failed to update member role:', error)
        this.$store.dispatch('showErrorToast', 'Failed to update member role')
      }
    },

    async handleRemoveMember({ memberId, userId }) {
      try {
        const result = await organizationService.removeMember(this.organization.id, memberId)

        if (result.success) {
          this.$store.dispatch('showSuccessToast', 'Member removed from organization')
          await this.loadMembers()
        } else {
          this.$store.dispatch('showErrorToast', result.error)
        }
      } catch (error) {
        console.error('Failed to remove member:', error)
        this.$store.dispatch('showErrorToast', 'Failed to remove member')
      }
    },

    async handleResendInvitation(invitationId) {
      try {
        // TODO: Implement resend invitation
        console.log('Resend invitation:', invitationId)
        this.$store.dispatch('showSuccessToast', 'Invitation resent')
      } catch (error) {
        console.error('Failed to resend invitation:', error)
        this.$store.dispatch('showErrorToast', 'Failed to resend invitation')
      }
    },

    async handleCancelInvitation(invitationId) {
      try {
        const result = await organizationService.cancelInvitation(this.organization.id, invitationId)

        if (result.success) {
          this.$store.dispatch('showSuccessToast', 'Invitation cancelled')
          await this.loadMembers()
        } else {
          this.$store.dispatch('showErrorToast', result.error)
        }
      } catch (error) {
        console.error('Failed to cancel invitation:', error)
        this.$store.dispatch('showErrorToast', 'Failed to cancel invitation')
      }
    },

    // Organization handlers
    async handleUpdateOrganization(organizationData) {
      this.settingsLoading = true

      try {
        const result = await organizationService.updateOrganization(this.organization.id, organizationData)

        if (result.success) {
          this.organization = { ...this.organization, ...result.data }
          this.$store.dispatch('showSuccessToast', 'Organization updated successfully')
        } else {
          this.$store.dispatch('showErrorToast', result.error)
        }
      } catch (error) {
        console.error('Failed to update organization:', error)
        this.$store.dispatch('showErrorToast', 'Failed to update organization')
      } finally {
        this.settingsLoading = false
      }
    },

    async handleDeleteOrganization() {
      try {
        const result = await organizationService.deleteOrganization(this.organization.id)

        if (result.success) {
          this.$store.dispatch('showSuccessToast', 'Organization deleted successfully')
          this.$router.push('/')
        } else {
          this.$store.dispatch('showErrorToast', result.error)
        }
      } catch (error) {
        console.error('Failed to delete organization:', error)
        this.$store.dispatch('showErrorToast', 'Failed to delete organization')
      }
    }
  }
}
</script>

<style scoped>
.organization-view {
  min-height: 100vh;
  background: #f6f8fa;
}

.loading-container,
.error-container {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 50vh;
}

.error-content {
  text-align: center;
  padding: 2rem;
}

.error-content h2 {
  margin: 0 0 1rem 0;
  color: #24292f;
}

.error-content p {
  margin: 0 0 2rem 0;
  color: #656d76;
}

.organization-nav {
  background: white;
  border-bottom: 1px solid #d0d7de;
  position: sticky;
  top: 0;
  z-index: 10;
}

.nav-header {
  padding: 2rem;
  border-bottom: 1px solid #e1e5e9;
}

.organization-info {
  display: flex;
  align-items: center;
  gap: 1rem;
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
  font-weight: 600;
}

.organization-details h1 {
  margin: 0 0 0.5rem 0;
  font-size: 2rem;
  font-weight: 700;
  color: #24292f;
}

.organization-details p {
  margin: 0;
  color: #656d76;
  font-size: 1.125rem;
}

.nav-tabs {
  display: flex;
  padding: 0 2rem;
  overflow-x: auto;
}

.nav-tab {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 1rem 1.5rem;
  border: none;
  background: none;
  color: #656d76;
  font-size: 0.875rem;
  font-weight: 500;
  cursor: pointer;
  border-bottom: 2px solid transparent;
  transition: all 0.2s;
  white-space: nowrap;
}

.nav-tab:hover {
  color: #24292f;
}

.nav-tab.active {
  color: #0969da;
  border-bottom-color: #0969da;
}

.tab-count {
  background: #f6f8fa;
  color: #24292f;
  padding: 0.125rem 0.375rem;
  border-radius: 10px;
  font-size: 0.75rem;
  font-weight: 600;
}

.nav-tab.active .tab-count {
  background: #ddf4ff;
  color: #0969da;
}

.tab-content {
  background: #f6f8fa;
  min-height: calc(100vh - 200px);
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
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

@media (max-width: 768px) {
  .nav-header {
    padding: 1rem;
  }

  .organization-info {
    flex-direction: column;
    text-align: center;
  }

  .nav-tabs {
    padding: 0 1rem;
  }

  .nav-tab {
    padding: 1rem;
  }
}
</style>
