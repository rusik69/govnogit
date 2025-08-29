import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import store from './store'

// Import responsive CSS
import './assets/css/responsive.css'

// Import accessibility utilities
import {
  liveRegionManager,
  mobileAccessibility,
  pwaUtils,
  ResponsiveImages
} from './utils/accessibility'

// Import error handler service
import errorHandler from './services/errorHandler'

// Initialize mobile accessibility features early
mobileAccessibility.init()

// Initialize error handler service
errorHandler.initialize()

const app = createApp(App)
  .use(store)
  .use(router)

// Global accessibility methods
app.config.globalProperties.$announce = (message, priority) => {
  liveRegionManager.announce(message, priority)
}

app.config.globalProperties.$announceError = (message) => {
  liveRegionManager.announceError(message)
}

app.config.globalProperties.$announceSuccess = (message) => {
  liveRegionManager.announceSuccess(message)
}

app.config.globalProperties.$announceLoading = (message) => {
  liveRegionManager.announceLoading(message)
}

// Global mobile optimization methods
app.config.globalProperties.$optimizeFormForMobile = (form) => {
  mobileAccessibility.optimizeFormForMobile(form)
}

app.config.globalProperties.$optimizeTableForMobile = (table) => {
  mobileAccessibility.optimizeTableForMobile(table)
}

app.config.globalProperties.$addSwipeSupport = (element, callback) => {
  return mobileAccessibility.addSwipeSupport(element, callback)
}

// Global responsive image methods
app.config.globalProperties.$optimizeImages = (container) => {
  ResponsiveImages.optimizeImages(container)
}

// Router navigation announcements
router.beforeEach((to, from, next) => {
  // Announce navigation to screen readers
  const toTitle = to.meta?.title || to.name || 'Page'
  if (from.name) {
    liveRegionManager.announce(`Navigating to ${toTitle}`, 'polite')
  }
  next()
})

router.afterEach((to) => {
  // Update page title and announce completion
  const title = to.meta?.title || to.name || 'Govnogit'
  document.title = `${title} - Govnogit`

  // Announce navigation completion
  liveRegionManager.announce(`Loaded ${title}`, 'polite')

  // Optimize new content for mobile
  setTimeout(() => {
    const forms = document.querySelectorAll('form')
    forms.forEach(form => mobileAccessibility.optimizeFormForMobile(form))

    const tables = document.querySelectorAll('table')
    tables.forEach(table => mobileAccessibility.optimizeTableForMobile(table))

    ResponsiveImages.optimizeImages()
  }, 100)
})

// Initialize PWA features
pwaUtils.init()

// Handle app installation
pwaUtils.addInstallPrompt((installFn) => {
  store.dispatch('setInstallPrompt', installFn)
})

// Enhanced global error handling for accessibility and centralized error management
app.config.errorHandler = (error, instance, info) => {
  console.error('Vue application error:', error, info)

  // Handle through centralized error handler
  const errorInfo = errorHandler.createComponentError(error, instance, info)
  errorHandler.handleError(errorInfo)

  // Announce to screen readers
  liveRegionManager.announceError('An application error occurred')

  // Also dispatch to store for UI handling
  if (store) {
    store.dispatch('showErrorToast', 'An unexpected error occurred. Please try refreshing the page.')
  }

  // Log additional context for debugging
  if (process.env.NODE_ENV === 'development') {
    console.group('Vue Error Details')
    console.error('Error:', error)
    console.error('Component:', instance?.$options?.name || 'Unknown')
    console.error('Info:', info)
    console.error('Route:', router.currentRoute.value.path)
    console.groupEnd()
  }
}

// Performance monitoring
if (process.env.NODE_ENV === 'production') {
  // Monitor performance metrics
  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (entry.entryType === 'navigation') {
        console.log('Navigation timing:', entry)
      } else if (entry.entryType === 'paint') {
        console.log('Paint timing:', entry.name, entry.startTime)
      }
    }
  })

  observer.observe({ entryTypes: ['navigation', 'paint'] })
}

// Initialize app with enhanced error handling
const initializeApp = async () => {
  try {
    console.log('Initializing Govnogit application...')

    // Initialize router error handling with store
    router.initializeErrorHandling(store)

    // Initialize theme system before mounting
    console.log('Initializing theme system...')
    const themeResult = await store.dispatch('theme/initializeTheme')

    if (!themeResult.success) {
      console.warn('Theme initialization failed, using fallback:', themeResult.error)
      // Continue with app initialization even if theme fails
    } else {
      console.log('Theme system initialized successfully')
    }

    // Initialize authentication
    console.log('Initializing authentication...')
    await store.dispatch('initializeAuth')

    // Mount the app
    console.log('Mounting application...')
    app.mount('#app')

    // Announce app ready to screen readers
    liveRegionManager.announce('Govnogit application loaded successfully', 'polite')

    console.log('Govnogit initialized successfully')
  } catch (error) {
    console.error('Failed to initialize application:', error)
    
    // Report initialization error
    const initErrorInfo = errorHandler.createComponentError(error, null, 'app-initialization')
    errorHandler.handleError(initErrorInfo)
    
    liveRegionManager.announceError('Failed to load application')

    // Ensure theme system has fallback even on error
    try {
      document.documentElement.setAttribute('data-theme', 'light')
      document.body.setAttribute('data-theme', 'light')
    } catch (themeError) {
      console.error('Failed to apply fallback theme:', themeError)
    }

    // Try to mount the app anyway to show error state
    try {
      app.mount('#app')
    } catch (mountError) {
      console.error('Failed to mount app even in error state:', mountError)
      
      // Ultimate fallback: show basic error message
      document.body.innerHTML = `
        <div style="display: flex; align-items: center; justify-content: center; min-height: 100vh; padding: 2rem; background: #f8fafc; font-family: system-ui, -apple-system, sans-serif;">
          <div style="max-width: 500px; text-align: center; background: white; border-radius: 0.5rem; padding: 3rem 2rem; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);">
            <h1 style="font-size: 1.5rem; font-weight: 700; color: #111827; margin-bottom: 1rem;">Application Failed to Load</h1>
            <p style="color: #6b7280; margin-bottom: 2rem; line-height: 1.6;">The application encountered a critical error during initialization. Please refresh the page or contact support.</p>
            <button onclick="window.location.reload()" style="background-color: #3b82f6; color: white; border: none; padding: 0.75rem 1.5rem; border-radius: 0.375rem; font-weight: 500; cursor: pointer; margin-right: 1rem;">Refresh Page</button>
            <button onclick="console.log('Error details:', ${JSON.stringify(error.message)})" style="background-color: white; color: #374151; border: 1px solid #d1d5db; padding: 0.75rem 1.5rem; border-radius: 0.375rem; font-weight: 500; cursor: pointer;">Show Details</button>
          </div>
        </div>
      `
    }
  }
}

// Start the application
initializeApp()
