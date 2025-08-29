import { createRouter, createWebHistory } from 'vue-router'
import authService from '@/services/auth'
import routerErrorHandler from '@/services/routerErrorHandler'

// Enhanced component loading with better error handling
const createAsyncComponent = (importFn, componentName) => {
  return () => {
    console.log(`🔄 Attempting to load ${componentName} component...`)
    
    return importFn().then(module => {
      console.log(`✅ Successfully loaded ${componentName} component:`, module)
      return module
    }).catch(err => {
      console.error(`❌ Failed to load ${componentName} component:`, err)
      console.error('Error details:', {
        message: err.message,
        stack: err.stack,
        name: err.name
      })
      
      // Report to router error handler
      routerErrorHandler.handleRouterError(new Error(`Component load failed: ${componentName}`))
      
      // For Repositories component, try to load the fallback
      if (componentName === 'Repositories') {
        console.log('🔄 Attempting to load Repositories fallback...')
        return import('@/components/common/RepositoriesFallback.vue').then(fallbackModule => {
          console.log('✅ Loaded Repositories fallback component')
          return fallbackModule
        }).catch(fallbackErr => {
          console.error('❌ Fallback component also failed:', fallbackErr)
          // If fallback also fails, use inline fallback
          return {
            template: `
              <div style="display: flex; align-items: center; justify-content: center; min-height: 60vh; padding: 2rem; background: #f8fafc; font-family: system-ui, -apple-system, sans-serif;">
                <div style="max-width: 500px; text-align: center; background: white; border-radius: 0.5rem; padding: 3rem 2rem; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);">
                  <div style="font-size: 3rem; margin-bottom: 1rem;">📁</div>
                  <h1 style="font-size: 1.5rem; font-weight: 700; color: #111827; margin-bottom: 1rem;">Repositories Unavailable</h1>
                  <p style="color: #6b7280; margin-bottom: 2rem; line-height: 1.6;">Unable to load the repositories page. Please try refreshing or go back to the dashboard.</p>
                  <div style="display: flex; gap: 1rem; justify-content: center; flex-wrap: wrap;">
                    <button onclick="window.location.reload()" style="background-color: #3b82f6; color: white; border: none; padding: 0.75rem 1.5rem; border-radius: 0.375rem; font-weight: 500; cursor: pointer;">Refresh Page</button>
                    <button onclick="window.location.href='/dashboard'" style="background-color: white; color: #374151; border: 1px solid #d1d5db; padding: 0.75rem 1.5rem; border-radius: 0.375rem; font-weight: 500; cursor: pointer;">Go to Dashboard</button>
                  </div>
                </div>
              </div>
            `
          }
        })
      }
      
      // Return error page component as fallback for other components
      return import('@/components/common/ErrorPage.vue').then(module => ({
        ...module.default,
        props: {
          title: 'Component Load Error',
          message: `Failed to load ${componentName}. Please refresh the page or try again.`,
          errorType: 'component',
          showRetry: true,
          onRetry: () => window.location.reload()
        }
      })).catch(() => {
        // Ultimate fallback if even ErrorPage fails to load
        return {
          template: `
            <div style="display: flex; align-items: center; justify-content: center; min-height: 100vh; padding: 2rem; background: #f8fafc; font-family: system-ui, -apple-system, sans-serif;">
              <div style="max-width: 500px; text-align: center; background: white; border-radius: 0.5rem; padding: 3rem 2rem; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);">
                <h1 style="font-size: 1.5rem; font-weight: 700; color: #111827; margin-bottom: 1rem;">Component Load Error</h1>
                <p style="color: #6b7280; margin-bottom: 2rem; line-height: 1.6;">Failed to load ${componentName}. Please refresh the page.</p>
                <button onclick="window.location.reload()" style="background-color: #3b82f6; color: white; border: none; padding: 0.75rem 1.5rem; border-radius: 0.375rem; font-weight: 500; cursor: pointer;">Refresh Page</button>
              </div>
            </div>
          `
        }
      })
    })
  }
}

// Route component imports with enhanced error handling
const Login = createAsyncComponent(() => import('@/views/Login.vue'), 'Login')
const Dashboard = createAsyncComponent(() => import('@/views/Dashboard.vue'), 'Dashboard')
const Repositories = createAsyncComponent(() => import('@/views/Repositories.vue'), 'Repositories')
const Repository = createAsyncComponent(() => import('@/views/Repository.vue'), 'Repository')
const Profile = createAsyncComponent(() => import('@/views/Profile.vue'), 'Profile')
const Organizations = createAsyncComponent(() => import('@/views/Organizations.vue'), 'Organizations')
const Organization = createAsyncComponent(() => import('@/views/Organization.vue'), 'Organization')
const UserManagement = createAsyncComponent(() => import('@/views/UserManagement.vue'), 'UserManagement')
const AdminDashboard = createAsyncComponent(() => import('@/views/AdminDashboard.vue'), 'AdminDashboard')
const AuditLog = createAsyncComponent(() => import('@/views/AuditLog.vue'), 'AuditLog')
const SystemSettings = createAsyncComponent(() => import('@/views/SystemSettings.vue'), 'SystemSettings')
const OrganizationOverview = createAsyncComponent(() => import('@/views/OrganizationOverview.vue'), 'OrganizationOverview')
const InvitationAccept = createAsyncComponent(() => import('@/views/InvitationAccept.vue'), 'InvitationAccept')

const routes = [
  {
    path: '/',
    redirect: '/dashboard'
  },
  {
    path: '/login',
    name: 'Login',
    component: Login,
    meta: {
      requiresAuth: false,
      title: 'Login'
    }
  },
  {
    path: '/dashboard',
    name: 'Dashboard',
    component: Dashboard,
    meta: {
      requiresAuth: true,
      title: 'Dashboard'
    }
  },
  {
    path: '/repositories',
    name: 'Repositories',
    component: Repositories,
    meta: {
      requiresAuth: true,
      title: 'Repositories'
    }
  },
  {
    path: '/repositories/:id',
    name: 'Repository',
    component: Repository,
    meta: {
      requiresAuth: true,
      title: 'Repository'
    }
  },
  {
    path: '/test/repositories',
    name: 'RepositoriesTest',
    component: () => import('@/components/debug/RepositoriesTest.vue'),
    meta: {
      requiresAuth: false,
      title: 'Repositories Test'
    }
  },
  {
    path: '/profile',
    name: 'Profile',
    component: Profile,
    meta: {
      requiresAuth: true,
      title: 'Profile'
    }
  },
  {
    path: '/organizations',
    name: 'Organizations',
    component: Organizations,
    meta: {
      requiresAuth: true,
      title: 'Organizations'
    }
  },
  {
    path: '/organizations/:id',
    name: 'Organization',
    component: Organization,
    meta: {
      requiresAuth: true,
      title: 'Organization'
    }
  },
  {
    path: '/admin/users',
    name: 'UserManagement',
    component: UserManagement,
    meta: {
      requiresAuth: true,
      requiresAdmin: true,
      title: 'User Management'
    }
  },
  {
    path: '/admin',
    name: 'AdminDashboard',
    component: AdminDashboard,
    meta: {
      requiresAuth: true,
      requiresAdmin: true,
      title: 'Admin Dashboard'
    }
  },
  // Additional admin routes
  {
    path: '/admin/audit',
    name: 'AuditLog',
    component: AuditLog,
    meta: {
      requiresAuth: true,
      requiresAdmin: true,
      title: 'Audit Log'
    }
  },
  {
    path: '/admin/settings',
    name: 'SystemSettings',
    component: SystemSettings,
    meta: {
      requiresAuth: true,
      requiresAdmin: true,
      title: 'System Settings'
    }
  },
  {
    path: '/organizations/overview',
    name: 'OrganizationOverview',
    component: OrganizationOverview,
    meta: {
      requiresAuth: true,
      title: 'Organization Overview'
    }
  },
  {
    path: '/invitation/:token',
    name: 'InvitationAccept',
    component: InvitationAccept,
    meta: {
      requiresAuth: false,
      title: 'Accept Invitation'
    }
  },
  // Error page route
  {
    path: '/error',
    name: 'ErrorPage',
    component: () => import('@/components/common/ErrorPage.vue').catch(() => ({
      template: `
        <div style="display: flex; align-items: center; justify-content: center; min-height: 100vh; padding: 2rem; background: #f8fafc; font-family: system-ui, -apple-system, sans-serif;">
          <div style="max-width: 500px; text-align: center; background: white; border-radius: 0.5rem; padding: 3rem 2rem; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);">
            <h1 style="font-size: 1.5rem; font-weight: 700; color: #111827; margin-bottom: 1rem;">Application Error</h1>
            <p style="color: #6b7280; margin-bottom: 2rem; line-height: 1.6;">An error occurred while loading the error page. Please refresh or go home.</p>
            <button onclick="window.location.reload()" style="background-color: #3b82f6; color: white; border: none; padding: 0.75rem 1.5rem; border-radius: 0.375rem; font-weight: 500; cursor: pointer; margin-right: 1rem;">Refresh</button>
            <button onclick="window.location.href='/'" style="background-color: white; color: #374151; border: 1px solid #d1d5db; padding: 0.75rem 1.5rem; border-radius: 0.375rem; font-weight: 500; cursor: pointer;">Go Home</button>
          </div>
        </div>
      `
    })),
    meta: {
      requiresAuth: false,
      title: 'Error'
    }
  },
  // Catch-all 404 route (must be last)
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('@/components/common/ErrorPage.vue').then(module => ({
      ...module.default,
      props: {
        title: 'Page Not Found',
        message: 'The page you are looking for does not exist or has been moved.',
        errorType: '404',
        showRetry: false
      }
    })).catch(() => ({
      template: `
        <div style="display: flex; align-items: center; justify-content: center; min-height: 100vh; padding: 2rem; background: #f8fafc; font-family: system-ui, -apple-system, sans-serif;">
          <div style="max-width: 500px; text-align: center; background: white; border-radius: 0.5rem; padding: 3rem 2rem; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);">
            <h1 style="font-size: 2rem; font-weight: 700; color: #111827; margin-bottom: 1rem;">Page Not Found</h1>
            <p style="color: #6b7280; margin-bottom: 2rem; line-height: 1.6;">The page you are looking for does not exist.</p>
            <button onclick="window.location.href='/'" style="background-color: #3b82f6; color: white; border: none; padding: 0.75rem 1.5rem; border-radius: 0.375rem; font-weight: 500; cursor: pointer;">Go Home</button>
          </div>
        </div>
      `
    })),
    meta: {
      requiresAuth: false,
      title: 'Page Not Found'
    }
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

// Initialize router error handler after router creation
let store = null

// Enhanced navigation guard with comprehensive error handling
router.beforeEach(async (to, from, next) => {
  try {
    const isAuthenticated = authService.isAuthenticated()
    const requiresAuth = to.matched.some(record => record.meta.requiresAuth !== false)
    const requiresAdmin = to.matched.some(record => record.meta.requiresAdmin === true)

    // Set page title
    if (to.meta.title) {
      document.title = `${to.meta.title} - Govnogit`
    }

    // Check authentication
    if (requiresAuth && !isAuthenticated) {
      console.log('Authentication required, redirecting to login')
      return next({ name: 'Login', query: { redirect: to.fullPath } })
    }

    // Check admin permissions
    if (requiresAdmin && isAuthenticated) {
      const user = authService.getUser()
      if (!user || !authService.isAdmin()) {
        console.warn('Access denied: Admin privileges required')
        if (store) {
          store.dispatch('showErrorToast', 'Administrator privileges required')
        }
        return next({ name: 'Dashboard' })
      }
    }

    // Redirect authenticated users away from login
    if (to.name === 'Login' && isAuthenticated) {
      const redirect = to.query.redirect
      return next(redirect ? { path: redirect } : { name: 'Dashboard' })
    }

    // Validate route exists (additional safety check)
    if (to.matched.length === 0 && to.name !== 'NotFound') {
      console.warn('Route not found:', to.path)
      return next({ name: 'NotFound' })
    }

    next()
  } catch (error) {
    console.error('Navigation guard error:', error)
    
    // Report error to router error handler
    if (routerErrorHandler.isInitialized) {
      routerErrorHandler.handleNavigationError(error, to, from)
    }

    // Try to recover gracefully
    if (to.name === 'Login') {
      // If login fails, allow it to continue
      next()
    } else if (authService.isAuthenticated()) {
      // If authenticated, try to go to dashboard
      next({ name: 'Dashboard' })
    } else {
      // If not authenticated, go to login
      next({ name: 'Login' })
    }
  }
})

// Enhanced after navigation hook
router.afterEach((to, from, failure) => {
  if (failure) {
    console.error('Navigation failure:', failure)
    
    // Report navigation failure
    if (routerErrorHandler.isInitialized) {
      routerErrorHandler.handleNavigationFailure(failure, to, from)
    }
  }
})

// Enhanced router error handler
router.onError((error) => {
  console.error('Router error occurred:', error)
  
  // Use router error handler if available
  if (routerErrorHandler.isInitialized) {
    routerErrorHandler.handleRouterError(error)
  } else {
    // Fallback error handling
    console.error('Router error handler not initialized, using fallback')
    
    // Handle component loading errors
    if (error.message && (error.message.includes('Can\'t resolve') || error.message.includes('Loading chunk'))) {
      console.error('Component loading failed, redirecting to error page')
      
      // Avoid infinite loops
      if (router.currentRoute.value.name !== 'ErrorPage' && router.currentRoute.value.name !== 'NotFound') {
        router.push({ 
          name: 'ErrorPage', 
          query: { 
            type: 'component',
            message: encodeURIComponent('Failed to load page component')
          }
        }).catch(err => {
          console.error('Failed to redirect to error page:', err)
          // Last resort: reload the page
          window.location.reload()
        })
      }
    } else {
      // Generic router error
      console.error('Generic router error, redirecting to error page')
      
      if (router.currentRoute.value.name !== 'ErrorPage') {
        router.push({ 
          name: 'ErrorPage', 
          query: { 
            type: 'generic',
            message: encodeURIComponent(error.message || 'Router error occurred')
          }
        }).catch(err => {
          console.error('Failed to redirect to error page:', err)
          window.location.reload()
        })
      }
    }
  }
})

// Function to initialize router with store (called from main.js)
router.initializeErrorHandling = (storeInstance) => {
  store = storeInstance
  routerErrorHandler.initialize(router, store)
}

export default router
