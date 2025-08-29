<template>
  <div id="app">
    <ErrorBoundary @error="handleGlobalError">
      <!-- Responsive Navigation -->
      <ResponsiveNavigation v-if="!isLoginPage" />

      <!-- Main Content -->
      <main
        id="main-content"
        class="main-content"
        :class="{ 'no-nav': isLoginPage }"
        role="main"
        :aria-label="pageTitle"
      >
        <router-view />
      </main>
    </ErrorBoundary>

    <!-- Toast Notifications -->
    <Toast />

    <!-- Loading Overlay -->
    <div v-if="isLoading" class="loading-overlay" role="status" aria-live="polite">
      <div class="loading-spinner"></div>
      <span class="loading-text">{{ loadingMessage }}</span>
    </div>
  </div>
</template>

<script>
import { computed, onMounted, watch } from 'vue'
import { useStore } from 'vuex'
import { useRoute } from 'vue-router'
import Toast from '@/components/common/Toast.vue'
import ErrorBoundary from '@/components/common/ErrorBoundary.vue'
import ResponsiveNavigation from '@/components/common/ResponsiveNavigation.vue'
import { mobileAccessibility, pwaUtils, liveRegionManager } from '@/utils/accessibility'

export default {
  name: 'App',
  components: {
    Toast,
    ErrorBoundary,
    ResponsiveNavigation
  },
  setup() {
    const store = useStore()
    const route = useRoute()

    const isAuthenticated = computed(() => store.getters.isAuthenticated)
    const isLoading = computed(() => store.state.loading)
    const loadingMessage = computed(() => store.state.loadingMessage || 'Loading...')

    const isLoginPage = computed(() => {
      return route.name === 'Login' || route.path === '/login'
    })

    const pageTitle = computed(() => {
      const routeName = route.name || 'Page'
      return `${routeName} - Govnogit`
    })

    const handleGlobalError = (errorData) => {
      console.error('Global error caught:', errorData)
      store.dispatch('showErrorToast', 'An unexpected error occurred')
      liveRegionManager.announceError('An unexpected error occurred')
    }

    const setupGlobalErrorHandling = () => {
      // Handle unhandled promise rejections
      window.addEventListener('unhandledrejection', (event) => {
        console.error('Unhandled promise rejection:', event.reason)
        store.dispatch('showErrorToast', 'An unexpected error occurred')
        liveRegionManager.announceError('An unexpected error occurred')
        event.preventDefault()
      })

      // Handle JavaScript errors
      window.addEventListener('error', (event) => {
        console.error('JavaScript error:', event.error)
        store.dispatch('showErrorToast', 'A JavaScript error occurred')
        liveRegionManager.announceError('A JavaScript error occurred')
      })

      // Handle network errors
      window.addEventListener('offline', () => {
        store.dispatch('showErrorToast', 'You are now offline. Some features may not be available.')
        liveRegionManager.announce('You are now offline', 'assertive')
      })

      window.addEventListener('online', () => {
        store.dispatch('showSuccessToast', 'You are back online.')
        liveRegionManager.announce('You are back online', 'polite')
      })
    }

    const setupAccessibility = () => {
      // Initialize mobile accessibility features
      mobileAccessibility.init()

      // Optimize forms for mobile
      const forms = document.querySelectorAll('form')
      forms.forEach(form => {
        mobileAccessibility.optimizeFormForMobile(form)
      })

      // Optimize tables for mobile
      const tables = document.querySelectorAll('table')
      tables.forEach(table => {
        mobileAccessibility.optimizeTableForMobile(table)
      })
    }

    const setupPWA = () => {
      // Initialize PWA features
      pwaUtils.init()

      // Add install prompt
      pwaUtils.addInstallPrompt((installFn) => {
        // Show install prompt in UI
        store.dispatch('showInstallPrompt', installFn)
      })
    }

    const updatePageTitle = () => {
      document.title = pageTitle.value

      // Announce page changes to screen readers
      const routeTitle = route.meta?.title || route.name || 'Page'
      liveRegionManager.announce(`Navigated to ${routeTitle}`, 'polite')
    }

    // Watch for route changes to update page title and announce navigation
    watch(route, updatePageTitle, { immediate: true })

    // Watch for loading state changes
    watch(isLoading, (loading, wasLoading) => {
      if (loading && !wasLoading) {
        liveRegionManager.announceLoading(loadingMessage.value)
      }
    })

    onMounted(() => {
      setupGlobalErrorHandling()
      setupAccessibility()
      setupPWA()
      updatePageTitle()

      // Set initial theme from store or user preference
      const storedTheme = store.state.darkTheme
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches

      if (storedTheme !== null) {
        // Use stored theme preference
        store.dispatch('setDarkTheme', storedTheme)
      } else if (prefersDark) {
        // Use system preference if no stored preference
        store.dispatch('setDarkTheme', true)
      }

      // Listen for system theme changes only if no user preference is stored
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
        const hasStoredPreference = localStorage.getItem('darkTheme') !== null
        if (!hasStoredPreference) {
          store.dispatch('setDarkTheme', e.matches)
        }
      })

      // Handle viewport changes for responsive design
      const handleViewportChange = () => {
        const vh = window.innerHeight * 0.01
        document.documentElement.style.setProperty('--vh', `${vh}px`)
      }

      handleViewportChange()
      window.addEventListener('resize', handleViewportChange)
      window.addEventListener('orientationchange', handleViewportChange)

      // Cleanup function
      return () => {
        window.removeEventListener('resize', handleViewportChange)
        window.removeEventListener('orientationchange', handleViewportChange)
      }
    })

    return {
      isAuthenticated,
      isLoading,
      loadingMessage,
      isLoginPage,
      pageTitle,
      handleGlobalError
    }
  }
}
</script>

<style>
/* Import responsive CSS */
@import '@/assets/css/responsive.css';

/* Global App Styles */
#app {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  min-height: 100vh;
  min-height: calc(var(--vh, 1vh) * 100);
  background: #f8fafc;
  color: #1e293b;
  line-height: 1.6;
}

/* Main Content */
.main-content {
  padding: 2rem;
  max-width: 1400px;
  margin: 0 auto;
  min-height: calc(100vh - 64px);
  min-height: calc(calc(var(--vh, 1vh) * 100) - 64px);
}

.main-content.no-nav {
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  min-height: calc(var(--vh, 1vh) * 100);
}

/* Loading Overlay */
.loading-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(248, 250, 252, 0.9);
  backdrop-filter: blur(4px);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  z-index: 9999;
}

.loading-spinner {
  width: 48px;
  height: 48px;
  border: 4px solid #e2e8f0;
  border-top: 4px solid #6366f1;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: 1rem;
}

.loading-text {
  color: #64748b;
  font-size: 1rem;
  font-weight: 500;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

/* Screen Reader Only Content */
.sr-only {
  position: absolute !important;
  width: 1px !important;
  height: 1px !important;
  padding: 0 !important;
  margin: -1px !important;
  overflow: hidden !important;
  clip: rect(0, 0, 0, 0) !important;
  white-space: nowrap !important;
  border: 0 !important;
}

/* Focus Styles */
*:focus {
  outline: 2px solid #6366f1;
  outline-offset: 2px;
}

/* Dark Theme Support */
.dark-theme {
  background: #0f172a;
  color: #f1f5f9;
}

.dark-theme .main-content {
  background: #0f172a;
}

.dark-theme .loading-overlay {
  background: rgba(15, 23, 42, 0.9);
}

.dark-theme .loading-spinner {
  border-color: #334155;
  border-top-color: #8b5cf6;
}

.dark-theme .loading-text {
  color: #94a3b8;
}

/* Enhanced Dark Theme Styles */
.dark-theme .card,
.dark-theme .modal-content,
.dark-theme .repository-card {
  background: #1e293b;
  border-color: #334155;
  color: #f1f5f9;
}

.dark-theme .btn {
  border-color: #334155;
  color: #f1f5f9;
}

.dark-theme .btn-primary {
  background: #6366f1;
  border-color: #6366f1;
}

.dark-theme .btn-secondary {
  background: #64748b;
  border-color: #64748b;
}

.dark-theme .form-control,
.dark-theme .form-select,
.dark-theme input,
.dark-theme textarea,
.dark-theme select {
  background: #1e293b;
  border-color: #334155;
  color: #f1f5f9;
}

.dark-theme .form-control:focus,
.dark-theme .form-select:focus,
.dark-theme input:focus,
.dark-theme textarea:focus,
.dark-theme select:focus {
  border-color: #6366f1;
  box-shadow: 0 0 0 0.2rem rgba(99, 102, 241, 0.25);
}

.dark-theme .table {
  color: #f1f5f9;
}

.dark-theme .table th {
  border-color: #334155;
  background: #1e293b;
}

.dark-theme .table td {
  border-color: #334155;
}

.dark-theme .table-striped tbody tr:nth-of-type(odd) {
  background: rgba(30, 41, 59, 0.5);
}

.dark-theme .alert {
  border-color: #334155;
}

.dark-theme .alert-info {
  background: rgba(59, 130, 246, 0.1);
  border-color: #3b82f6;
  color: #93c5fd;
}

.dark-theme .alert-success {
  background: rgba(34, 197, 94, 0.1);
  border-color: #22c55e;
  color: #86efac;
}

.dark-theme .alert-warning {
  background: rgba(245, 158, 11, 0.1);
  border-color: #f59e0b;
  color: #fbbf24;
}

.dark-theme .alert-danger {
  background: rgba(239, 68, 68, 0.1);
  border-color: #ef4444;
  color: #fca5a5;
}

/* High Contrast Mode */
@media (prefers-contrast: high) {
  #app {
    background: #ffffff;
    color: #000000;
  }

  .loading-overlay {
    background: rgba(255, 255, 255, 0.95);
  }

  .loading-spinner {
    border-color: #000000;
    border-top-color: #0000ff;
  }

  .loading-text {
    color: #000000;
  }
}

/* Reduced Motion */
@media (prefers-reduced-motion: reduce) {
  .loading-spinner {
    animation: none;
  }

  * {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}

/* Mobile Styles */
@media (max-width: 767.98px) {
  .main-content {
    padding: 1rem;
    min-height: calc(100vh - 64px);
    min-height: calc(calc(var(--vh, 1vh) * 100) - 64px);
  }

  .loading-overlay {
    padding: 1rem;
  }

  .loading-spinner {
    width: 40px;
    height: 40px;
    border-width: 3px;
  }

  .loading-text {
    font-size: 0.875rem;
    text-align: center;
  }
}

/* Tablet Styles */
@media (min-width: 768px) and (max-width: 1023.98px) {
  .main-content {
    padding: 1.5rem;
  }
}

/* Print Styles */
@media print {
  .loading-overlay {
    display: none !important;
  }

  .main-content {
    padding: 0 !important;
    max-width: none !important;
    min-height: auto !important;
  }

  #app {
    background: white !important;
    color: black !important;
  }
}

/* PWA Standalone Mode */
@media (display-mode: standalone) {
  #app {
    padding-top: env(safe-area-inset-top);
    padding-bottom: env(safe-area-inset-bottom);
    padding-left: env(safe-area-inset-left);
    padding-right: env(safe-area-inset-right);
  }

  .main-content {
    min-height: calc(100vh - 64px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
  }
}

/* Touch Device Optimizations */
@media (hover: none) and (pointer: coarse) {
  /* Ensure all interactive elements meet minimum touch target size */
  button,
  input,
  select,
  textarea,
  a {
    min-height: 44px;
    min-width: 44px;
  }

  /* Remove hover effects on touch devices */
  *:hover {
    background-color: inherit;
    color: inherit;
  }
}

/* Landscape Phone Optimizations */
@media (max-width: 767.98px) and (orientation: landscape) {
  .main-content {
    padding: 0.75rem;
  }

  .loading-overlay {
    padding: 0.5rem;
  }
}
</style>
