<template>
  <div id="app" :data-theme="effectiveTheme">
    <ErrorBoundary @error="handleGlobalError">
      <nav v-if="isAuthenticated && !isLoginPage" class="nav">
        <div class="nav-container">
          <h1 class="nav-title">Govnogit</h1>
          <div class="nav-links">
            <router-link to="/dashboard" class="nav-link">Dashboard</router-link>
            <router-link to="/repositories" class="nav-link">Repositories</router-link>
            <button @click="logout" class="nav-button">Logout</button>
          </div>
        </div>
      </nav>

      <main class="main" :class="{ 'full-page': isLoginPage }">
        <ErrorBoundary @error="handleRouteError">
          <router-view />
        </ErrorBoundary>
      </main>

      <!-- Toast Messages -->
      <div v-if="toast.show" :class="`toast toast-${toast.type}`" role="alert">
        {{ toast.message }}
      </div>

      <!-- Loading Spinner -->
      <div v-if="loading || themeLoading" class="loading-overlay">
        <div class="spinner"></div>
        <span v-if="themeLoading && !themeInitialized">Initializing theme...</span>
        <span v-else-if="themeLoading">Changing theme...</span>
        <span v-else>Loading...</span>
      </div>

      <!-- Network Status -->
      <NetworkStatus />
    </ErrorBoundary>
  </div>
</template>

<script>
import { computed, reactive, onMounted, watch } from 'vue'
import { useStore } from 'vuex'
import { useRoute, useRouter } from 'vue-router'
import authService from '@/services/auth'
import ErrorBoundary from '@/components/common/ErrorBoundary.vue'
import NetworkStatus from '@/components/common/NetworkStatus.vue'
import { useTheme } from '@/composables/useTheme'

export default {
  name: 'App',
  components: {
    ErrorBoundary,
    NetworkStatus
  },
  setup() {
    const store = useStore()
    const route = useRoute()
    const router = useRouter()
    const { effectiveTheme } = useTheme()

    const toast = reactive({
      show: false,
      message: '',
      type: 'info'
    })

    const loading = computed(() => store.state.loading || false)
    const themeLoading = computed(() => store.getters['theme/isChanging'] || false)
    const themeInitialized = computed(() => store.getters['theme/isInitialized'])
    const isAuthenticated = computed(() => store.getters.isAuthenticated)
    const isLoginPage = computed(() => route.name === 'Login')

    // Apply theme class to document element for global CSS variables
    const applyThemeToDocument = (theme) => {
      document.documentElement.setAttribute('data-theme', theme)
      // Also apply to body for compatibility
      document.body.setAttribute('data-theme', theme)
    }

    // Watch for theme changes and apply immediately
    watch(effectiveTheme, (newTheme) => {
      applyThemeToDocument(newTheme)
    }, { immediate: true })

    const logout = async () => {
      await authService.logout()
      store.dispatch('logout')
      router.push('/login')
    }

    const showToast = (message, type = 'info') => {
      toast.message = message
      toast.type = type
      toast.show = true
      setTimeout(() => {
        toast.show = false
      }, 3000)
    }

    const handleGlobalError = (errorInfo) => {
      console.error('Global application error:', errorInfo)
      showToast('A critical error occurred. Please refresh the page.', 'error')
    }

    const handleRouteError = (errorInfo) => {
      console.error('Route component error:', errorInfo)
      showToast('Failed to load page content. Please try again.', 'error')
    }

    // Global error handler for unhandled JavaScript errors
    window.addEventListener('error', (event) => {
      console.error('Unhandled JavaScript error:', event.error)
      showToast('An unexpected error occurred', 'error')
    })

    // Global handler for unhandled promise rejections
    window.addEventListener('unhandledrejection', (event) => {
      console.error('Unhandled promise rejection:', event.reason)
      showToast('A network or processing error occurred', 'error')
      event.preventDefault() // Prevent the default browser behavior
    })

    onMounted(async () => {
      // Initialize auth
      authService.initializeAuth()
      
      // Initialize auth state in store
      await store.dispatch('initializeAuth')

      // Set up global toast handler
      window.showToast = showToast
    })

    return {
      toast,
      loading,
      themeLoading,
      themeInitialized,
      isAuthenticated,
      isLoginPage,
      effectiveTheme,
      logout,
      showToast,
      handleGlobalError,
      handleRouteError
    }
  }
}
</script>

<style>
/* Import theme CSS files */
@import '@/assets/css/themes/variables.css';
@import '@/assets/css/themes/light.css';
@import '@/assets/css/themes/dark.css';
@import '@/assets/css/themes/high-contrast.css';
@import '@/assets/css/accessibility.css';
@import '@/assets/css/responsive.css';
</style>

<style scoped>
#app {
  font-family: var(--font-family-sans);
  min-height: 100vh;
  background: var(--color-bg-secondary);
  color: var(--color-text-primary);
  transition: var(--transition-colors);
}

.nav {
  background: var(--nav-bg);
  border-bottom: 1px solid var(--nav-border);
  padding: 0 var(--space-4);
}

.nav-container {
  display: flex;
  justify-content: space-between;
  align-items: center;
  max-width: var(--container-xl);
  margin: 0 auto;
  height: 60px;
}

.nav-title {
  font-size: var(--font-size-xl);
  font-weight: var(--font-weight-semibold);
  color: var(--nav-text);
  margin: 0;
}

.nav-links {
  display: flex;
  gap: var(--space-4);
  align-items: center;
}

.nav-link {
  color: var(--nav-text-muted);
  text-decoration: none;
  padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-md);
  transition: var(--transition-colors);
}

.nav-link:hover,
.nav-link.router-link-active {
  color: var(--nav-link-active-text);
  background: var(--nav-link-hover-bg);
}

.nav-link.router-link-active {
  background: var(--nav-link-active-bg);
}

.nav-button {
  background: var(--btn-danger-bg);
  color: var(--btn-danger-text);
  border: 1px solid var(--btn-danger-border);
  padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-md);
  cursor: pointer;
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  transition: var(--transition-colors);
}

.nav-button:hover {
  background: var(--btn-danger-hover-bg);
}

.nav-button:focus {
  outline: var(--focus-ring-width) solid var(--focus-ring-color);
  outline-offset: var(--focus-ring-offset);
}

.main {
  max-width: var(--container-xl);
  margin: 0 auto;
  padding: var(--space-8) var(--space-4);
}

.main.full-page {
  max-width: none;
  margin: 0;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
}

.toast {
  position: fixed;
  top: var(--space-4);
  right: var(--space-4);
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  color: var(--color-text-inverse);
  z-index: var(--z-index-toast);
  max-width: 300px;
  box-shadow: var(--shadow-lg);
  transition: var(--transition-all);
}

.toast-info {
  background: var(--color-info);
}
.toast-success {
  background: var(--color-success);
}
.toast-error {
  background: var(--color-error);
}
.toast-warning {
  background: var(--color-warning);
}

.loading-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: var(--loading-bg);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  z-index: var(--z-index-modal);
  backdrop-filter: blur(2px);
}

.loading-overlay span {
  color: var(--loading-text-color);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
}

.spinner {
  width: 40px;
  height: 40px;
  border: 3px solid var(--color-border-light);
  border-top: 3px solid var(--loading-spinner-color);
  border-radius: var(--radius-full);
  animation: spin var(--duration-1000) linear infinite;
  margin-bottom: var(--space-4);
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

/* Responsive adjustments using CSS custom properties */
@media (max-width: 768px) {
  .nav {
    padding: 0 var(--space-2);
  }

  .nav-container {
    padding: 0 var(--space-2);
  }

  .nav-links {
    gap: var(--space-2);
  }

  .nav-link, .nav-button {
    padding: var(--space-1-5) var(--space-2);
    font-size: var(--font-size-sm);
  }

  .main {
    padding: var(--space-4) var(--space-2);
  }

  .toast {
    top: var(--space-2);
    right: var(--space-2);
    left: var(--space-2);
    max-width: none;
  }
}

/* Reduced motion support */
@media (prefers-reduced-motion: reduce) {
  .spinner {
    animation: none;
    border-top-color: var(--loading-spinner-color);
  }

  * {
    transition: none !important;
  }
}

/* High contrast support */
@media (prefers-contrast: high) {
  .nav-button {
    border-width: 2px;
  }

  .nav-link:focus,
  .nav-button:focus {
    outline-width: 3px;
  }
}
</style>
