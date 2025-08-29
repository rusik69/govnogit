<template>
  <div class="admin-dashboard">
    <div class="admin-header">
      <h1>Admin Dashboard</h1>
      <p class="admin-subtitle">System administration and monitoring</p>
    </div>

    <!-- System Statistics Cards -->
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-icon">
          <i class="fas fa-users"></i>
        </div>
        <div class="stat-content">
          <h3>{{ systemStats.totalUsers || 0 }}</h3>
          <p>Total Users</p>
          <span class="stat-change" :class="{ positive: systemStats.userGrowth > 0 }">
            {{ systemStats.userGrowth > 0 ? '+' : '' }}{{ systemStats.userGrowth || 0 }}% this month
          </span>
        </div>
      </div>

      <div class="stat-card">
        <div class="stat-icon">
          <i class="fas fa-building"></i>
        </div>
        <div class="stat-content">
          <h3>{{ systemStats.totalOrganizations || 0 }}</h3>
          <p>Organizations</p>
          <span class="stat-change" :class="{ positive: systemStats.orgGrowth > 0 }">
            {{ systemStats.orgGrowth > 0 ? '+' : '' }}{{ systemStats.orgGrowth || 0 }}% this month
          </span>
        </div>
      </div>

      <div class="stat-card">
        <div class="stat-icon">
          <i class="fas fa-code-branch"></i>
        </div>
        <div class="stat-content">
          <h3>{{ systemStats.totalRepositories || 0 }}</h3>
          <p>Repositories</p>
          <span class="stat-change" :class="{ positive: systemStats.repoGrowth > 0 }">
            {{ systemStats.repoGrowth > 0 ? '+' : '' }}{{ systemStats.repoGrowth || 0 }}% this month
          </span>
        </div>
      </div>

      <div class="stat-card">
        <div class="stat-icon">
          <i class="fas fa-server"></i>
        </div>
        <div class="stat-content">
          <h3>{{ systemStats.systemHealth || 'Unknown' }}</h3>
          <p>System Health</p>
          <span class="stat-change" :class="getHealthClass(systemStats.systemHealth)">
            {{ getHealthStatus(systemStats.systemHealth) }}
          </span>
        </div>
      </div>
    </div>

    <!-- Quick Actions -->
    <div class="quick-actions">
      <h2>Quick Actions</h2>
      <div class="action-buttons">
        <router-link to="/admin/users" class="action-btn">
          <i class="fas fa-user-cog"></i>
          Manage Users
        </router-link>
        <router-link to="/admin/organizations" class="action-btn">
          <i class="fas fa-building"></i>
          Manage Organizations
        </router-link>
        <router-link to="/admin/settings" class="action-btn">
          <i class="fas fa-cogs"></i>
          System Settings
        </router-link>
        <router-link to="/admin/audit" class="action-btn">
          <i class="fas fa-clipboard-list"></i>
          Audit Logs
        </router-link>
      </div>
    </div>

    <!-- Recent Activity -->
    <div class="recent-activity">
      <h2>Recent Activity</h2>
      <div class="activity-list" v-if="recentActivity.length > 0">
        <div
          v-for="activity in recentActivity"
          :key="activity.id"
          class="activity-item"
        >
          <div class="activity-icon" :class="getActivityIconClass(activity.type)">
            <i :class="getActivityIcon(activity.type)"></i>
          </div>
          <div class="activity-content">
            <p class="activity-description">{{ activity.description }}</p>
            <span class="activity-time">{{ formatTime(activity.timestamp) }}</span>
          </div>
        </div>
      </div>
      <div v-else class="no-activity">
        <p>No recent activity</p>
      </div>
    </div>

    <!-- System Alerts -->
    <div class="system-alerts" v-if="systemAlerts.length > 0">
      <h2>System Alerts</h2>
      <div class="alert-list">
        <div
          v-for="alert in systemAlerts"
          :key="alert.id"
          class="alert-item"
          :class="alert.severity"
        >
          <div class="alert-icon">
            <i :class="getAlertIcon(alert.severity)"></i>
          </div>
          <div class="alert-content">
            <h4>{{ alert.title }}</h4>
            <p>{{ alert.message }}</p>
            <span class="alert-time">{{ formatTime(alert.timestamp) }}</span>
          </div>
          <button
            class="alert-dismiss"
            @click="dismissAlert(alert.id)"
            :disabled="loading"
          >
            <i class="fas fa-times"></i>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, onMounted, computed } from 'vue'
import { useStore } from 'vuex'
import adminService from '@/services/admin'

export default {
  name: 'AdminDashboard',
  setup() {
    const store = useStore()
    const loading = ref(false)
    const systemStats = ref({})
    const recentActivity = ref([])
    const systemAlerts = ref([])

    const currentUser = computed(() => store.state.user)

    const loadDashboardData = async () => {
      loading.value = true
      try {
        const [stats, activity, alerts] = await Promise.all([
          adminService.getSystemStats(),
          adminService.getRecentActivity(),
          adminService.getSystemAlerts()
        ])

        systemStats.value = stats
        recentActivity.value = activity
        systemAlerts.value = alerts
      } catch (error) {
        console.error('Failed to load dashboard data:', error)
        store.dispatch('showErrorToast', 'Failed to load dashboard data')
      } finally {
        loading.value = false
      }
    }

    const getHealthClass = (health) => {
      switch (health) {
      case 'Excellent':
        return 'positive'
      case 'Good':
        return 'positive'
      case 'Warning':
        return 'warning'
      case 'Critical':
        return 'negative'
      default:
        return ''
      }
    }

    const getHealthStatus = (health) => {
      switch (health) {
      case 'Excellent':
        return 'All systems operational'
      case 'Good':
        return 'Minor issues detected'
      case 'Warning':
        return 'Attention required'
      case 'Critical':
        return 'Immediate action needed'
      default:
        return 'Status unknown'
      }
    }

    const getActivityIconClass = (type) => {
      switch (type) {
      case 'user_created':
        return 'user-activity'
      case 'organization_created':
        return 'org-activity'
      case 'repository_created':
        return 'repo-activity'
      case 'security_event':
        return 'security-activity'
      default:
        return 'general-activity'
      }
    }

    const getActivityIcon = (type) => {
      switch (type) {
      case 'user_created':
        return 'fas fa-user-plus'
      case 'organization_created':
        return 'fas fa-building'
      case 'repository_created':
        return 'fas fa-code-branch'
      case 'security_event':
        return 'fas fa-shield-alt'
      default:
        return 'fas fa-info-circle'
      }
    }

    const getAlertIcon = (severity) => {
      switch (severity) {
      case 'critical':
        return 'fas fa-exclamation-triangle'
      case 'warning':
        return 'fas fa-exclamation-circle'
      case 'info':
        return 'fas fa-info-circle'
      default:
        return 'fas fa-bell'
      }
    }

    const formatTime = (timestamp) => {
      return new Date(timestamp).toLocaleString()
    }

    const dismissAlert = async (alertId) => {
      try {
        await adminService.dismissAlert(alertId)
        systemAlerts.value = systemAlerts.value.filter(alert => alert.id !== alertId)
        store.dispatch('showSuccessToast', 'Alert dismissed')
      } catch (error) {
        console.error('Failed to dismiss alert:', error)
        store.dispatch('showErrorToast', 'Failed to dismiss alert')
      }
    }

    onMounted(() => {
      loadDashboardData()
    })

    return {
      loading,
      systemStats,
      recentActivity,
      systemAlerts,
      currentUser,
      getHealthClass,
      getHealthStatus,
      getActivityIconClass,
      getActivityIcon,
      getAlertIcon,
      formatTime,
      dismissAlert
    }
  }
}
</script>

<style scoped>
.admin-dashboard {
  padding: 2rem;
  max-width: 1200px;
  margin: 0 auto;
}

.admin-header {
  margin-bottom: 2rem;
}

.admin-header h1 {
  font-size: 2.5rem;
  font-weight: 700;
  color: #1f2937;
  margin-bottom: 0.5rem;
}

.admin-subtitle {
  font-size: 1.1rem;
  color: #6b7280;
  margin: 0;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 1.5rem;
  margin-bottom: 3rem;
}

.stat-card {
  background: white;
  border-radius: 12px;
  padding: 1.5rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  border: 1px solid #e5e7eb;
  display: flex;
  align-items: center;
  gap: 1rem;
}

.stat-icon {
  width: 60px;
  height: 60px;
  border-radius: 12px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 1.5rem;
}

.stat-content h3 {
  font-size: 2rem;
  font-weight: 700;
  color: #1f2937;
  margin: 0 0 0.25rem 0;
}

.stat-content p {
  font-size: 0.9rem;
  color: #6b7280;
  margin: 0 0 0.5rem 0;
}

.stat-change {
  font-size: 0.8rem;
  font-weight: 500;
  color: #6b7280;
}

.stat-change.positive {
  color: #10b981;
}

.stat-change.warning {
  color: #f59e0b;
}

.stat-change.negative {
  color: #ef4444;
}

.quick-actions {
  margin-bottom: 3rem;
}

.quick-actions h2 {
  font-size: 1.5rem;
  font-weight: 600;
  color: #1f2937;
  margin-bottom: 1rem;
}

.action-buttons {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
}

.action-btn {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 1rem 1.5rem;
  background: white;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  text-decoration: none;
  color: #374151;
  font-weight: 500;
  transition: all 0.2s;
}

.action-btn:hover {
  background: #f9fafb;
  border-color: #d1d5db;
  transform: translateY(-1px);
}

.action-btn i {
  font-size: 1.1rem;
  color: #6366f1;
}

.recent-activity,
.system-alerts {
  background: white;
  border-radius: 12px;
  padding: 1.5rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  border: 1px solid #e5e7eb;
  margin-bottom: 2rem;
}

.recent-activity h2,
.system-alerts h2 {
  font-size: 1.25rem;
  font-weight: 600;
  color: #1f2937;
  margin-bottom: 1rem;
}

.activity-list,
.alert-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.activity-item,
.alert-item {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem;
  border-radius: 8px;
  background: #f9fafb;
}

.activity-icon {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 1rem;
}

.activity-icon.user-activity {
  background: #10b981;
}

.activity-icon.org-activity {
  background: #6366f1;
}

.activity-icon.repo-activity {
  background: #f59e0b;
}

.activity-icon.security-activity {
  background: #ef4444;
}

.activity-icon.general-activity {
  background: #6b7280;
}

.activity-content {
  flex: 1;
}

.activity-description {
  font-weight: 500;
  color: #1f2937;
  margin: 0 0 0.25rem 0;
}

.activity-time {
  font-size: 0.8rem;
  color: #6b7280;
}

.alert-item {
  border-left: 4px solid #6b7280;
}

.alert-item.critical {
  border-left-color: #ef4444;
  background: #fef2f2;
}

.alert-item.warning {
  border-left-color: #f59e0b;
  background: #fffbeb;
}

.alert-item.info {
  border-left-color: #3b82f6;
  background: #eff6ff;
}

.alert-icon {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1rem;
}

.alert-item.critical .alert-icon {
  background: #ef4444;
  color: white;
}

.alert-item.warning .alert-icon {
  background: #f59e0b;
  color: white;
}

.alert-item.info .alert-icon {
  background: #3b82f6;
  color: white;
}

.alert-content {
  flex: 1;
}

.alert-content h4 {
  font-weight: 600;
  color: #1f2937;
  margin: 0 0 0.25rem 0;
}

.alert-content p {
  color: #6b7280;
  margin: 0 0 0.25rem 0;
}

.alert-time {
  font-size: 0.8rem;
  color: #6b7280;
}

.alert-dismiss {
  background: none;
  border: none;
  color: #6b7280;
  cursor: pointer;
  padding: 0.5rem;
  border-radius: 4px;
  transition: all 0.2s;
}

.alert-dismiss:hover {
  background: rgba(0, 0, 0, 0.05);
  color: #374151;
}

.alert-dismiss:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.no-activity {
  text-align: center;
  color: #6b7280;
  padding: 2rem;
}

@media (max-width: 768px) {
  .admin-dashboard {
    padding: 1rem;
  }

  .stats-grid {
    grid-template-columns: 1fr;
  }

  .action-buttons {
    grid-template-columns: 1fr;
  }

  .activity-item,
  .alert-item {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.5rem;
  }
}
</style>
