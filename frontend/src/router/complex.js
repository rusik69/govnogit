import { createRouter, createWebHistory } from 'vue-router'
import Dashboard from '../views/Dashboard.vue'
import Login from '../views/Login.vue'
import store from '../store'
import authService from '@/services/auth'

const routes = [
  {
    path: '/',
    name: 'Dashboard',
    component: Dashboard,
    meta: { requiresAuth: true }
  },
  {
    path: '/login',
    name: 'Login',
    component: Login,
    meta: { requiresAuth: false }
  },
  {
    path: '/repositories',
    name: 'Repositories',
    component: () => import('../views/Repositories.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/repositories/:id',
    name: 'Repository',
    component: () => import('../views/Repository.vue'),
    meta: { requiresAuth: true },
    props: true
  },
  {
    path: '/profile',
    name: 'Profile',
    component: () => import('../views/Profile.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/settings',
    name: 'Settings',
    component: () => import('../views/Profile.vue'),
    meta: { requiresAuth: true },
    beforeEnter: (to, from, next) => {
      // Redirect to profile with settings tab
      next({ name: 'Profile', query: { tab: 'settings' } })
    }
  },
  {
    path: '/organizations',
    name: 'Organizations',
    component: () => import('../views/Organizations.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/organizations/:id',
    name: 'Organization',
    component: () => import('../views/Organization.vue'),
    meta: { requiresAuth: true, requiresOrganizationAccess: true },
    props: true
  },
  {
    path: '/admin',
    name: 'AdminDashboard',
    component: () => import('../views/AdminDashboard.vue'),
    meta: { requiresAuth: true, requiresAdmin: true }
  },
  {
    path: '/admin/users',
    name: 'UserManagement',
    component: () => import('../views/UserManagement.vue'),
    meta: { requiresAuth: true, requiresAdmin: true }
  },
  {
    path: '/admin/organizations',
    name: 'OrganizationOverview',
    component: () => import('../views/OrganizationOverview.vue'),
    meta: { requiresAuth: true, requiresAdmin: true }
  },
  {
    path: '/admin/settings',
    name: 'SystemSettings',
    component: () => import('../views/SystemSettings.vue'),
    meta: { requiresAuth: true, requiresRoot: true }
  },
  {
    path: '/admin/audit',
    name: 'AuditLog',
    component: () => import('../views/AuditLog.vue'),
    meta: { requiresAuth: true, requiresAdmin: true }
  },
  {
    path: '/invitations/accept/:token',
    name: 'InvitationAccept',
    component: () => import('../views/InvitationAccept.vue'),
    meta: { requiresAuth: true },
    props: true
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/'
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach(async (to, from, next) => {
  if (!store.getters.isInitialized) {
    await store.dispatch('initializeAuth')
  }

  const isAuthenticated = authService.isAuthenticated()

  if (to.meta.requiresAuth) {
    if (!isAuthenticated) {
      next({
        name: 'Login',
        query: to.path !== '/' ? { redirect: to.fullPath } : undefined
      })
      return
    }

    if (authService.isTokenExpiringSoon(10)) {
      try {
        await authService.refreshToken()
      } catch (error) {
        console.error('Token refresh failed:', error)
        next({
          name: 'Login',
          query: { redirect: to.fullPath, expired: 'true' }
        })
        return
      }
    }

    // Check admin role requirement
    if (to.meta.requiresAdmin) {
      if (!authService.isAdmin()) {
        store.dispatch('showErrorToast', 'Access denied. Administrator privileges required.')
        next('/')
        return
      }
    }

    // Check root role requirement
    if (to.meta.requiresRoot) {
      if (!authService.isRoot()) {
        store.dispatch('showErrorToast', 'Access denied. Root privileges required.')
        next('/')
        return
      }
    }

    // Check organization access requirement
    if (to.meta.requiresOrganizationAccess) {
      const orgId = to.params.id
      if (orgId && !authService.hasOrganizationAccess(parseInt(orgId))) {
        store.dispatch('showErrorToast', 'Access denied to this organization.')
        next('/')
        return
      }
    }

    // Check specific role requirements
    if (to.meta.requiresRole) {
      if (!authService.hasRole(to.meta.requiresRole)) {
        store.dispatch('showErrorToast', `Access denied. ${to.meta.requiresRole} role required.`)
        next('/')
        return
      }
    }

    // Check any role requirements
    if (to.meta.requiresAnyRole) {
      if (!authService.hasAnyRole(to.meta.requiresAnyRole)) {
        store.dispatch('showErrorToast', 'Access denied. Insufficient privileges.')
        next('/')
        return
      }
    }
  }

  if (to.name === 'Login' && isAuthenticated) {
    const redirect = to.query.redirect
    next(redirect || '/')
    return
  }

  next()
})

export default router
