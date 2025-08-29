/**
 * Lazy-loaded Route Definitions
 * 
 * This module provides lazy-loaded route components to reduce initial bundle size
 * and improve application startup performance.
 */

import { componentLazyLoader } from '@/utils/bundle-optimizer'

/**
 * Create lazy route component with error handling
 * @param {Function} importFn Dynamic import function
 * @param {string} routeName Route name for chunk naming
 * @param {Object} options Lazy loading options
 * @returns {Function} Route component loader
 */
function createLazyRoute(importFn, routeName, options = {}) {
  const {
    loading = () => import('@/components/common/LoadingSpinner.vue'),
    error = () => import('@/components/common/ErrorPage.vue'),
    delay = 200,
    timeout = 10000
  } = options

  return componentLazyLoader.createLazyComponent(importFn, {
    loading,
    error,
    delay,
    timeout,
    chunkName: `route-${routeName}`
  })
}

/**
 * Lazy route definitions with code splitting
 */
export const lazyRoutes = [
  {
    path: '/',
    name: 'Dashboard',
    component: createLazyRoute(
      () => import(
        /* webpackChunkName: "route-dashboard" */
        /* webpackPreload: true */
        '@/views/Dashboard.vue'
      ),
      'dashboard'
    ),
    meta: {
      requiresAuth: true,
      preload: true
    }
  },
  
  {
    path: '/login',
    name: 'Login',
    component: createLazyRoute(
      () => import(
        /* webpackChunkName: "route-auth" */
        '@/views/Login.vue'
      ),
      'login'
    ),
    meta: {
      requiresGuest: true,
      preload: true
    }
  },
  
  {
    path: '/repositories',
    name: 'Repositories',
    component: createLazyRoute(
      () => import(
        /* webpackChunkName: "route-repositories" */
        '@/views/Repositories.vue'
      ),
      'repositories'
    ),
    meta: {
      requiresAuth: true
    }
  },
  
  {
    path: '/repository/:id',
    name: 'Repository',
    component: createLazyRoute(
      () => import(
        /* webpackChunkName: "route-repository" */
        '@/views/Repository.vue'
      ),
      'repository'
    ),
    meta: {
      requiresAuth: true
    }
  },
  
  {
    path: '/organizations',
    name: 'Organizations',
    component: createLazyRoute(
      () => import(
        /* webpackChunkName: "route-organizations" */
        '@/views/Organizations.vue'
      ),
      'organizations'
    ),
    meta: {
      requiresAuth: true
    }
  },
  
  {
    path: '/organization/:id',
    name: 'Organization',
    component: createLazyRoute(
      () => import(
        /* webpackChunkName: "route-organization" */
        '@/views/Organization.vue'
      ),
      'organization'
    ),
    meta: {
      requiresAuth: true
    }
  },
  
  {
    path: '/organization/:id/overview',
    name: 'OrganizationOverview',
    component: createLazyRoute(
      () => import(
        /* webpackChunkName: "route-organization-overview" */
        '@/views/OrganizationOverview.vue'
      ),
      'organization-overview'
    ),
    meta: {
      requiresAuth: true
    }
  },
  
  {
    path: '/profile',
    name: 'Profile',
    component: createLazyRoute(
      () => import(
        /* webpackChunkName: "route-profile" */
        '@/views/Profile.vue'
      ),
      'profile'
    ),
    meta: {
      requiresAuth: true
    }
  },
  
  {
    path: '/admin',
    name: 'AdminDashboard',
    component: createLazyRoute(
      () => import(
        /* webpackChunkName: "route-admin" */
        '@/views/AdminDashboard.vue'
      ),
      'admin-dashboard'
    ),
    meta: {
      requiresAuth: true,
      requiresAdmin: true
    }
  },
  
  {
    path: '/admin/users',
    name: 'UserManagement',
    component: createLazyRoute(
      () => import(
        /* webpackChunkName: "route-admin-users" */
        '@/views/UserManagement.vue'
      ),
      'user-management'
    ),
    meta: {
      requiresAuth: true,
      requiresAdmin: true
    }
  },
  
  {
    path: '/admin/audit',
    name: 'AuditLog',
    component: createLazyRoute(
      () => import(
        /* webpackChunkName: "route-admin-audit" */
        '@/views/AuditLog.vue'
      ),
      'audit-log'
    ),
    meta: {
      requiresAuth: true,
      requiresAdmin: true
    }
  },
  
  {
    path: '/admin/settings',
    name: 'SystemSettings',
    component: createLazyRoute(
      () => import(
        /* webpackChunkName: "route-admin-settings" */
        '@/views/SystemSettings.vue'
      ),
      'system-settings'
    ),
    meta: {
      requiresAuth: true,
      requiresAdmin: true
    }
  },
  
  {
    path: '/invitation/:token',
    name: 'InvitationAccept',
    component: createLazyRoute(
      () => import(
        /* webpackChunkName: "route-invitation" */
        '@/views/InvitationAccept.vue'
      ),
      'invitation-accept'
    ),
    meta: {
      requiresGuest: true
    }
  }
]

/**
 * Route preloading utilities
 */
export class RoutePreloader {
  constructor() {
    this.preloadedRoutes = new Set()
    this.preloadPromises = new Map()
  }

  /**
   * Preload route component
   * @param {string} routeName Route name to preload
   * @returns {Promise} Preload promise
   */
  async preloadRoute(routeName) {
    if (this.preloadedRoutes.has(routeName)) {
      return
    }

    if (this.preloadPromises.has(routeName)) {
      return this.preloadPromises.get(routeName)
    }

    const route = lazyRoutes.find(r => r.name === routeName)
    if (!route) {
      console.warn(`Route "${routeName}" not found for preloading`)
      return
    }

    const preloadPromise = this._preloadRouteComponent(route)
    this.preloadPromises.set(routeName, preloadPromise)

    try {
      await preloadPromise
      this.preloadedRoutes.add(routeName)
      this.preloadPromises.delete(routeName)
    } catch (error) {
      console.warn(`Failed to preload route "${routeName}":`, error)
      this.preloadPromises.delete(routeName)
    }
  }

  /**
   * Preload route component
   * @private
   */
  async _preloadRouteComponent(route) {
    if (typeof route.component === 'function') {
      await route.component()
    } else if (route.component && typeof route.component.component === 'function') {
      await route.component.component()
    }
  }

  /**
   * Preload critical routes
   * @returns {Promise} Preload promise
   */
  async preloadCriticalRoutes() {
    const criticalRoutes = lazyRoutes
      .filter(route => route.meta && route.meta.preload)
      .map(route => route.name)

    const preloadPromises = criticalRoutes.map(routeName => 
      this.preloadRoute(routeName)
    )

    await Promise.allSettled(preloadPromises)
  }

  /**
   * Preload routes based on user navigation patterns
   * @param {string} currentRoute Current route name
   * @returns {Promise} Preload promise
   */
  async preloadLikelyRoutes(currentRoute) {
    const routePatterns = {
      'Dashboard': ['Repositories', 'Organizations', 'Profile'],
      'Login': ['Dashboard'],
      'Repositories': ['Repository', 'Organizations'],
      'Organizations': ['Organization', 'Repositories'],
      'AdminDashboard': ['UserManagement', 'AuditLog', 'SystemSettings']
    }

    const likelyRoutes = routePatterns[currentRoute] || []
    const preloadPromises = likelyRoutes.map(routeName => 
      this.preloadRoute(routeName)
    )

    await Promise.allSettled(preloadPromises)
  }

  /**
   * Get preload statistics
   * @returns {Object} Preload statistics
   */
  getStats() {
    return {
      preloaded: this.preloadedRoutes.size,
      loading: this.preloadPromises.size,
      routes: Array.from(this.preloadedRoutes)
    }
  }
}

/**
 * Route-based code splitting manager
 */
export class RouteSplittingManager {
  constructor() {
    this.preloader = new RoutePreloader()
    this.loadedChunks = new Set()
  }

  /**
   * Initialize route splitting
   * @param {Object} router Vue router instance
   */
  initialize(router) {
    this.router = router
    this.setupRoutePreloading()
    this.setupChunkTracking()
  }

  /**
   * Setup automatic route preloading
   * @private
   */
  setupRoutePreloading() {
    if (!this.router) return

    // Preload critical routes on app start
    this.preloader.preloadCriticalRoutes()

    // Preload likely routes on navigation
    this.router.afterEach((to) => {
      if (to.name) {
        // Preload likely next routes after a short delay
        setTimeout(() => {
          this.preloader.preloadLikelyRoutes(to.name)
        }, 1000)
      }
    })

    // Preload on hover for navigation links
    this.setupHoverPreloading()
  }

  /**
   * Setup hover-based preloading
   * @private
   */
  setupHoverPreloading() {
    if (typeof document === 'undefined') return

    // Add event listener for router-link hover
    document.addEventListener('mouseover', (event) => {
      const link = event.target.closest('a[href]')
      if (!link) return

      const href = link.getAttribute('href')
      if (!href || !href.startsWith('/')) return

      // Find matching route
      const matchedRoute = this.router.resolve(href)
      if (matchedRoute && matchedRoute.name) {
        this.preloader.preloadRoute(matchedRoute.name)
      }
    }, { passive: true })
  }

  /**
   * Setup chunk loading tracking
   * @private
   */
  setupChunkTracking() {
    // Track webpack chunk loading
    if (typeof window !== 'undefined' && window.__webpack_require__) {
      const originalEnsure = window.__webpack_require__.e
      
      window.__webpack_require__.e = (chunkId) => {
        const startTime = performance.now()
        
        return originalEnsure(chunkId).then(
          (result) => {
            const loadTime = performance.now() - startTime
            this.loadedChunks.add(chunkId)
            
            console.log(`Loaded chunk ${chunkId} in ${loadTime.toFixed(2)}ms`)
            return result
          },
          (error) => {
            console.error(`Failed to load chunk ${chunkId}:`, error)
            throw error
          }
        )
      }
    }
  }

  /**
   * Get splitting statistics
   * @returns {Object} Splitting statistics
   */
  getStats() {
    return {
      preloader: this.preloader.getStats(),
      loadedChunks: this.loadedChunks.size,
      chunks: Array.from(this.loadedChunks)
    }
  }
}

// Export singleton instance
export const routePreloader = new RoutePreloader()
export const routeSplittingManager = new RouteSplittingManager()

// Export utilities
export { createLazyRoute }