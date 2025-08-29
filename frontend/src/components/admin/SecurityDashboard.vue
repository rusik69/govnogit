<template>
  <div class="security-dashboard">
    <div class="dashboard-header">
      <h2>Security Dashboard</h2>
      <div class="dashboard-actions">
        <button @click="refreshDashboard" :disabled="loading" class="btn btn-primary">
          <i class="icon-refresh"></i>
          Refresh
        </button>
      </div>
    </div>

    <!-- Loading State -->
    <div v-if="loading" class="loading-container">
      <div class="loading-spinner"></div>
      <p>Loading security dashboard...</p>
    </div>

    <!-- Error State -->
    <div v-else-if="error" class="error-container">
      <div class="error-message">
        <i class="icon-alert-circle"></i>
        <p>{{ error }}</p>
        <button @click="refreshDashboard" class="btn btn-primary">
          Try Again
        </button>
      </div>
    </div>

    <!-- Dashboard Content -->
    <div v-else class="dashboard-content">
      <!-- Security Statistics -->
      <div class="stats-grid">
        <div class="stat-card success">
          <div class="stat-icon">
            <i class="icon-check-circle"></i>
          </div>
          <div class="stat-content">
            <h3>{{ statistics.successful_logins || 0 }}</h3>
            <p>Successful Logins</p>
            <span class="stat-period">Last 7 days</span>
          </div>
        </div>

        <div class="stat-card warning">
          <div class="stat-icon">
            <i class="icon-x-circle"></i>
          </div>
          <div class="stat-content">
            <h3>{{ statistics.failed_logins || 0 }}</h3>
            <p>Failed Login Attempts</p>
            <span class="stat-period">Last 7 days</span>
          </div>
        </div>

        <div class="stat-card info">
          <div class="stat-icon">
            <i class="icon-globe"></i>
          </div>
          <div class="stat-content">
            <h3>{{ statistics.unique_ips || 0 }}</h3>
            <p>Unique IP Addresses</p>
            <span class="stat-period">Last 7 days</span>
          </div>
        </div>

        <div class="stat-card danger">
          <div class="stat-icon">
            <i class="icon-alert-triangle"></i>
          </div>
          <div class="stat-content">
            <h3>{{ statistics.security_events || 0 }}</h3>
            <p>Security Events</p>
            <span class="stat-period">Last 7 days</span>
          </div>
        </div>

        <div class="stat-card critical">
          <div class="stat-icon">
            <i class="icon-shield"></i>
          </div>
          <div class="stat-content">
            <h3>{{ statistics.high_risk_actions || 0 }}</h3>
            <p>High-Risk Actions</p>
            <span class="stat-period">Last 7 days</span>
          </div>
        </div>

        <div class="stat-card active-threats">
          <div class="stat-icon">
            <i class="icon-activity"></i>
          </div>
          <div class="stat-content">
            <h3>{{ activeThreats.brute_force_ips + activeThreats.suspicious_ips || 0 }}</h3>
            <p>Active Threats</p>
            <span class="stat-period">Currently monitored</span>
          </div>
        </div>
      </div>

      <!-- Active Threats Section -->
      <div class="threats-section">
        <h3>Active Threats</h3>
        <div class="threats-grid">
          <div class="threat-card">
            <div class="threat-header">
              <h4>Brute Force Attacks</h4>
              <span class="threat-count">{{ activeThreats.brute_force_ips || 0 }}</span>
            </div>
            <p class="threat-description">
              IP addresses currently attempting brute force attacks
            </p>
            <div class="threat-severity critical">
              <i class="icon-alert-circle"></i>
              Critical
            </div>
          </div>

          <div class="threat-card">
            <div class="threat-header">
              <h4>Suspicious IPs</h4>
              <span class="threat-count">{{ activeThreats.suspicious_ips || 0 }}</span>
            </div>
            <p class="threat-description">
              IP addresses flagged as potentially malicious
            </p>
            <div class="threat-severity high">
              <i class="icon-alert-triangle"></i>
              High
            </div>
          </div>
        </div>
      </div>

      <!-- Recent Security Events -->
      <div class="events-section">
        <div class="section-header">
          <h3>Recent Security Events</h3>
          <router-link to="/admin/audit-logs" class="btn btn-outline">
            View All Logs
          </router-link>
        </div>

        <div v-if="recentEvents.length === 0" class="empty-events">
          <i class="icon-shield-check"></i>
          <p>No recent security events</p>
        </div>

        <div v-else class="events-list">
          <div
            v-for="event in recentEvents"
            :key="event.id"
            class="event-item"
            :class="getEventClass(event)"
          >
            <div class="event-icon">
              <i :class="getEventIcon(event.action)"></i>
            </div>
            <div class="event-content">
              <div class="event-title">
                {{ formatEventTitle(event.action) }}
              </div>
              <div class="event-details">
                <span class="event-time">{{ formatTime(event.created_at) }}</span>
                <span class="event-ip">IP: {{ event.ip_address }}</span>
                <span v-if="event.user_id" class="event-user">User: {{ event.user_id }}</span>
              </div>
            </div>
            <div class="event-status">
              <span :class="event.success ? 'status-success' : 'status-failed'">
                <i :class="event.success ? 'icon-check' : 'icon-x'"></i>
                {{ event.success ? 'Success' : 'Failed' }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- Security Recommendations -->
      <div class="recommendations-section">
        <h3>Security Recommendations</h3>
        <div class="recommendations-list">
          <div
            v-if="statistics.failed_logins > 10"
            class="recommendation warning"
          >
            <i class="icon-alert-triangle"></i>
            <div class="recommendation-content">
              <h4>High Failed Login Rate</h4>
              <p>Consider implementing additional security measures like rate limiting or CAPTCHA.</p>
            </div>
          </div>

          <div
            v-if="statistics.security_events > 5"
            class="recommendation danger"
          >
            <i class="icon-shield-off"></i>
            <div class="recommendation-content">
              <h4>Multiple Security Events</h4>
              <p>Review recent security events and consider strengthening access controls.</p>
            </div>
          </div>

          <div
            v-if="activeThreats.brute_force_ips > 0"
            class="recommendation critical"
          >
            <i class="icon-alert-octagon"></i>
            <div class="recommendation-content">
              <h4>Active Brute Force Attacks</h4>
              <p>Consider implementing IP blocking or additional authentication measures.</p>
            </div>
          </div>

          <div
            v-if="statistics.high_risk_actions > 3"
            class="recommendation info"
          >
            <i class="icon-info"></i>
            <div class="recommendation-content">
              <h4>High-Risk Activity</h4>
              <p>Review recent administrative actions and ensure they are authorized.</p>
            </div>
          </div>

          <div
            v-if="!hasRecommendations"
            class="recommendation success"
          >
            <i class="icon-shield-check"></i>
            <div class="recommendation-content">
              <h4>Security Status Good</h4>
              <p>No immediate security concerns detected. Continue monitoring.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, computed, onMounted } from 'vue'
import { useToast } from '@/composables/useToast'
import adminService from '@/services/admin'

export default {
  name: 'SecurityDashboard',
  setup() {
    const { showToast } = useToast()

    const loading = ref(false)
    const error = ref(null)
    const dashboardData = ref({
      statistics: {},
      recent_events: [],
      active_threats: {}
    })

    const statistics = computed(() => dashboardData.value.statistics || {})
    const recentEvents = computed(() => dashboardData.value.recent_events || [])
    const activeThreats = computed(() => dashboardData.value.active_threats || {})

    const hasRecommendations = computed(() => {
      return statistics.value.failed_logins > 10 ||
             statistics.value.security_events > 5 ||
             activeThreats.value.brute_force_ips > 0 ||
             statistics.value.high_risk_actions > 3
    })

    const loadDashboard = async () => {
      loading.value = true
      error.value = null

      try {
        const data = await adminService.getSecurityDashboard()
        dashboardData.value = data
      } catch (err) {
        error.value = err.message || 'Failed to load security dashboard'
        showToast('Failed to load security dashboard', 'error')
      } finally {
        loading.value = false
      }
    }

    const refreshDashboard = () => {
      loadDashboard()
    }

    const formatEventTitle = (action) => {
      return action.replace(/\./g, ' ').replace(/\b\w/g, l => l.toUpperCase())
    }

    const formatTime = (timestamp) => {
      const date = new Date(timestamp)
      const now = new Date()
      const diffMs = now - date
      const diffMins = Math.floor(diffMs / 60000)
      const diffHours = Math.floor(diffMs / 3600000)
      const diffDays = Math.floor(diffMs / 86400000)

      if (diffMins < 1) return 'Just now'
      if (diffMins < 60) return `${diffMins}m ago`
      if (diffHours < 24) return `${diffHours}h ago`
      if (diffDays < 7) return `${diffDays}d ago`
      return date.toLocaleDateString()
    }

    const getEventClass = (event) => {
      const classes = ['event-item']

      if (!event.success) {
        classes.push('event-failed')
      }

      if (event.action.startsWith('security.')) {
        classes.push('event-security')
      }

      return classes.join(' ')
    }

    const getEventIcon = (action) => {
      const iconMap = {
        'security.login_failed': 'icon-x-circle',
        'security.brute_force': 'icon-alert-octagon',
        'security.suspicious_ip': 'icon-alert-triangle',
        'security.unauthorized_access': 'icon-shield-off',
        'user.login': 'icon-log-in',
        'user.logout': 'icon-log-out',
        'user.role_change': 'icon-user-check',
        'system.config_update': 'icon-settings'
      }

      return iconMap[action] || 'icon-activity'
    }

    onMounted(() => {
      loadDashboard()
    })

    return {
      loading,
      error,
      statistics,
      recentEvents,
      activeThreats,
      hasRecommendations,
      refreshDashboard,
      formatEventTitle,
      formatTime,
      getEventClass,
      getEventIcon
    }
  }
}
</script>

<style scoped>
.security-dashboard {
  padding: 2rem;
  max-width: 1400px;
  margin: 0 auto;
}

.dashboard-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2rem;
}

.dashboard-header h2 {
  margin: 0;
  color: #2c3e50;
}

.dashboard-actions {
  display: flex;
  gap: 1rem;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 1.5rem;
  margin-bottom: 2rem;
}

.stat-card {
  background: var(--card-bg);
  border-radius: var(--radius-lg);
  padding: var(--space-6);
  box-shadow: var(--card-shadow);
  display: flex;
  align-items: center;
  gap: var(--space-4);
  border-left: 4px solid;
  transition: var(--transition-shadow);
}

.stat-card:hover {
  box-shadow: var(--card-shadow-hover);
}

.stat-card.success {
  border-left-color: var(--color-success);
}

.stat-card.warning {
  border-left-color: var(--color-warning);
}

.stat-card.info {
  border-left-color: var(--color-info);
}

.stat-card.danger {
  border-left-color: var(--color-error);
}

.stat-card.critical {
  border-left-color: var(--color-primary);
}

.stat-card.active-threats {
  border-left-color: var(--color-warning-hover);
}

.stat-icon {
  font-size: var(--font-size-4xl);
  opacity: 0.8;
}

.stat-card.success .stat-icon {
  color: var(--color-success);
}

.stat-card.warning .stat-icon {
  color: var(--color-warning);
}

.stat-card.info .stat-icon {
  color: var(--color-info);
}

.stat-card.danger .stat-icon {
  color: var(--color-error);
}

.stat-card.critical .stat-icon {
  color: var(--color-primary);
}

.stat-card.active-threats .stat-icon {
  color: var(--color-warning-hover);
}

.stat-content h3 {
  margin: 0 0 0.5rem 0;
  font-size: 2rem;
  font-weight: 700;
  color: #2c3e50;
}

.stat-content p {
  margin: 0 0 0.25rem 0;
  font-weight: 600;
  color: #495057;
}

.stat-period {
  font-size: 0.8rem;
  color: #6c757d;
}

.threats-section,
.events-section,
.recommendations-section {
  background: white;
  border-radius: 8px;
  padding: 1.5rem;
  margin-bottom: 2rem;
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
}

.threats-section h3,
.events-section h3,
.recommendations-section h3 {
  margin: 0 0 1.5rem 0;
  color: #2c3e50;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.5rem;
}

.section-header h3 {
  margin: 0;
}

.threats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 1rem;
}

.threat-card {
  background: var(--card-bg);
  border-radius: var(--radius-md);
  padding: var(--space-4);
  border: 1px solid var(--card-border);
  box-shadow: var(--card-shadow);
  transition: var(--transition-shadow);
}

.threat-card:hover {
  box-shadow: var(--card-shadow-hover);
}

.threat-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--space-2);
}

.threat-header h4 {
  margin: 0;
  color: var(--color-text-primary);
}

.threat-count {
  background: var(--color-primary);
  color: var(--color-text-inverse);
  padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-xl);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-semibold);
}

.threat-description {
  margin: 0 0 var(--space-4) 0;
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
}

.threat-severity {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.8rem;
  font-weight: 600;
}

.threat-severity.critical {
  color: #dc3545;
}

.threat-severity.high {
  color: #fd7e14;
}

.empty-events {
  text-align: center;
  padding: 2rem;
  color: #6c757d;
}

.empty-events i {
  font-size: 3rem;
  margin-bottom: 1rem;
  opacity: 0.5;
}

.events-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.event-item {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem;
  background: #f8f9fa;
  border-radius: 6px;
  border: 1px solid #dee2e6;
}

.event-item.event-failed {
  background: #fff5f5;
  border-color: #fed7d7;
}

.event-item.event-security {
  background: #fef5e7;
  border-color: #fbd38d;
}

.event-icon {
  font-size: 1.5rem;
  color: #6c757d;
}

.event-content {
  flex: 1;
}

.event-title {
  font-weight: 600;
  color: #495057;
  margin-bottom: 0.25rem;
}

.event-details {
  display: flex;
  gap: 1rem;
  font-size: 0.8rem;
  color: #6c757d;
}

.event-status .status-success {
  color: #28a745;
  font-weight: 500;
}

.event-status .status-failed {
  color: #dc3545;
  font-weight: 500;
}

.recommendations-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.recommendation {
  display: flex;
  align-items: flex-start;
  gap: 1rem;
  padding: 1rem;
  border-radius: 6px;
  border: 1px solid;
}

.recommendation.success {
  background: #d4edda;
  border-color: #c3e6cb;
  color: #155724;
}

.recommendation.info {
  background: #d1ecf1;
  border-color: #bee5eb;
  color: #0c5460;
}

.recommendation.warning {
  background: #fff3cd;
  border-color: #ffeaa7;
  color: #856404;
}

.recommendation.danger {
  background: #f8d7da;
  border-color: #f5c6cb;
  color: #721c24;
}

.recommendation.critical {
  background: #e2d9f3;
  border-color: #d1b7e6;
  color: #4a1a5c;
}

.recommendation i {
  font-size: 1.5rem;
  margin-top: 0.25rem;
}

.recommendation-content h4 {
  margin: 0 0 0.5rem 0;
  font-size: 1rem;
}

.recommendation-content p {
  margin: 0;
  font-size: 0.9rem;
  opacity: 0.9;
}

.loading-container,
.error-container {
  text-align: center;
  padding: 3rem;
}

.loading-spinner {
  width: 40px;
  height: 40px;
  border: 4px solid #f3f3f3;
  border-top: 4px solid #007bff;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin: 0 auto 1rem;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.error-message {
  color: #dc3545;
}

.error-message i {
  font-size: 2rem;
  margin-bottom: 1rem;
}

/* Button Styles */
.btn {
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.9rem;
  font-weight: 500;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  transition: all 0.2s;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-primary {
  background: #007bff;
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background: #0056b3;
}

.btn-outline {
  background: transparent;
  color: #007bff;
  border: 1px solid #007bff;
}

.btn-outline:hover:not(:disabled) {
  background: #007bff;
  color: white;
}

/* Responsive Design */
@media (max-width: 768px) {
  .security-dashboard {
    padding: 1rem;
  }

  .dashboard-header {
    flex-direction: column;
    gap: 1rem;
    align-items: stretch;
  }

  .stats-grid {
    grid-template-columns: 1fr;
  }

  .threats-grid {
    grid-template-columns: 1fr;
  }

  .section-header {
    flex-direction: column;
    gap: 1rem;
    align-items: stretch;
  }

  .event-details {
    flex-direction: column;
    gap: 0.25rem;
  }
}
</style>
