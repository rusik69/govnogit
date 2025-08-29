<template>
  <div class="dashboard">
    <div v-if="error" class="error-message">
      <h2>Something went wrong</h2>
      <p>{{ error }}</p>
      <button @click="retry" class="retry-button">Try Again</button>
    </div>
    
    <template v-else>
      <header class="dashboard-header">
        <h1>Welcome to Govnogit</h1>
        <p v-if="user && user.username">Hello, {{ user.username }}!</p>
        <p v-else-if="isAuthenticated && isLoading">Loading user information...</p>
        <p v-else-if="isAuthenticated">Welcome!</p>
      </header>

      <div class="dashboard-content">
        <div class="dashboard-card">
          <h2>Quick Actions</h2>
          <div class="action-buttons">
            <router-link to="/repositories" class="action-button">
              View Repositories
            </router-link>
            <button class="action-button secondary">
              Create Repository
            </button>
          </div>
        </div>

        <div class="dashboard-card">
          <h2>Recent Activity</h2>
          <div class="activity-placeholder">
            <p>No recent activity</p>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script>
import { computed, onMounted, ref } from 'vue'
import { useStore } from 'vuex'
import authService from '@/services/auth'

export default {
  name: 'Dashboard',
  setup() {
    const store = useStore()
    const error = ref(null)

    const user = computed(() => store.getters.currentUser)
    const isAuthenticated = computed(() => store.getters.isAuthenticated)
    const isLoading = computed(() => store.getters.isLoading)

    const loadUserData = async () => {
      if (isAuthenticated.value && !user.value) {
        try {
          error.value = null
          const userData = await authService.getCurrentUser()
          store.commit('SET_USER', userData)
        } catch (err) {
          console.error('Failed to load user data:', err)
          error.value = 'Failed to load user information. Please try refreshing the page.'
          store.dispatch('showErrorToast', 'Failed to load user information')
        }
      }
    }

    const retry = () => {
      loadUserData()
    }

    // Ensure user data is loaded
    onMounted(() => {
      loadUserData()
    })

    return {
      user,
      isAuthenticated,
      isLoading,
      error,
      retry
    }
  }
}
</script>

<style scoped>
.dashboard {
  max-width: 1200px;
  margin: 0 auto;
  padding: 2rem 1rem;
}

.dashboard-header {
  text-align: center;
  margin-bottom: 3rem;
}

.dashboard-header h1 {
  font-size: 2.5rem;
  color: #1e293b;
  margin-bottom: 1rem;
}

.dashboard-header p {
  font-size: 1.25rem;
  color: #64748b;
}

.dashboard-content {
  display: grid;
  gap: 2rem;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
}

.dashboard-card {
  background: white;
  border-radius: 8px;
  box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1);
  padding: 2rem;
}

.dashboard-card h2 {
  margin-bottom: 1.5rem;
  color: #1e293b;
  font-size: 1.5rem;
}

.action-buttons {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.action-button {
  padding: 0.75rem 1.5rem;
  border-radius: 6px;
  text-decoration: none;
  text-align: center;
  font-weight: 500;
  transition: all 0.2s;
  border: none;
  cursor: pointer;
  font-size: 1rem;
}

.action-button:not(.secondary) {
  background: #3b82f6;
  color: white;
}

.action-button:not(.secondary):hover {
  background: #2563eb;
}

.action-button.secondary {
  background: #f1f5f9;
  color: #475569;
  border: 1px solid #e2e8f0;
}

.action-button.secondary:hover {
  background: #e2e8f0;
}

.activity-placeholder {
  text-align: center;
  padding: 2rem;
  color: #64748b;
  font-style: italic;
}

.error-message {
  text-align: center;
  padding: 2rem;
  background: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: 8px;
  margin: 2rem 0;
}

.error-message h2 {
  color: #dc2626;
  margin-bottom: 1rem;
}

.error-message p {
  color: #7f1d1d;
  margin-bottom: 1.5rem;
}

.retry-button {
  background: #dc2626;
  color: white;
  border: none;
  padding: 0.75rem 1.5rem;
  border-radius: 6px;
  cursor: pointer;
  font-weight: 500;
  transition: background-color 0.2s;
}

.retry-button:hover {
  background: #b91c1c;
}

@media (max-width: 768px) {
  .dashboard {
    padding: 1rem 0.5rem;
  }

  .dashboard-header h1 {
    font-size: 2rem;
  }

  .dashboard-header p {
    font-size: 1rem;
  }

  .dashboard-card {
    padding: 1.5rem;
  }
}
</style>
