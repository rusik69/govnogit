import { createRouter, createWebHistory } from 'vue-router'
import { createStore } from 'vuex'
import Dashboard from '@/views/Dashboard.vue'
import Login from '@/views/Login.vue'

const mockStore = createStore({
  state: {
    token: null,
    user: null
  },
  getters: {
    isAuthenticated: state => !!state.token
  },
  mutations: {
    SET_TOKEN(state, token) {
      state.token = token
    }
  }
})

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
    component: () => import('@/views/Repositories.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/repositories/:id',
    name: 'Repository',
    component: () => import('@/views/Repository.vue'),
    meta: { requiresAuth: true },
    props: true
  },
  {
    path: '/profile',
    name: 'Profile',
    component: () => import('@/views/Profile.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/'
  }
]

function createTestRouter(store = mockStore) {
  const router = createRouter({
    history: createWebHistory(),
    routes
  })

  router.beforeEach((to, from, next) => {
    const isAuthenticated = store.getters.isAuthenticated

    if (to.meta.requiresAuth && !isAuthenticated) {
      next('/login')
    } else if (to.name === 'Login' && isAuthenticated) {
      next('/')
    } else {
      next()
    }
  })

  return router
}

describe('Vue Router', () => {
  let router
  let store

  beforeEach(() => {
    store = createStore({
      state: {
        token: null,
        user: null
      },
      getters: {
        isAuthenticated: state => !!state.token
      },
      mutations: {
        SET_TOKEN(state, token) {
          state.token = token
        }
      }
    })
    router = createTestRouter(store)
  })

  describe('Route Configuration', () => {
    test('has correct route definitions', () => {
      const routeNames = router.getRoutes().map(route => route.name).filter(Boolean)
      expect(routeNames).toContain('Dashboard')
      expect(routeNames).toContain('Login')
      expect(routeNames).toContain('Repositories')
      expect(routeNames).toContain('Repository')
      expect(routeNames).toContain('Profile')
    })

    test('Dashboard route requires authentication', () => {
      const dashboardRoute = router.getRoutes().find(route => route.name === 'Dashboard')
      expect(dashboardRoute.meta.requiresAuth).toBe(true)
    })

    test('Login route does not require authentication', () => {
      const loginRoute = router.getRoutes().find(route => route.name === 'Login')
      expect(loginRoute.meta.requiresAuth).toBe(false)
    })

    test('Repository route accepts id parameter', () => {
      const repositoryRoute = router.getRoutes().find(route => route.name === 'Repository')
      expect(repositoryRoute.path).toBe('/repositories/:id')
      expect(repositoryRoute.props).toBe(true)
    })
  })

  describe('Navigation Guards', () => {
    test('redirects to login when accessing protected route without authentication', async () => {
      expect(store.getters.isAuthenticated).toBe(false)

      await router.push('/')
      expect(router.currentRoute.value.path).toBe('/login')
    })

    test('allows access to protected routes when authenticated', async () => {
      store.commit('SET_TOKEN', 'test-token')
      expect(store.getters.isAuthenticated).toBe(true)

      await router.push('/')
      expect(router.currentRoute.value.path).toBe('/')
    })

    test('redirects to dashboard when accessing login while authenticated', async () => {
      store.commit('SET_TOKEN', 'test-token')
      expect(store.getters.isAuthenticated).toBe(true)

      await router.push('/login')
      expect(router.currentRoute.value.path).toBe('/')
    })

    test('allows access to login when not authenticated', async () => {
      expect(store.getters.isAuthenticated).toBe(false)

      await router.push('/login')
      expect(router.currentRoute.value.path).toBe('/login')
    })

    test('redirects unknown routes to dashboard', async () => {
      store.commit('SET_TOKEN', 'test-token')

      await router.push('/unknown-route')
      expect(router.currentRoute.value.path).toBe('/')
    })

    test('redirects unknown routes to login when not authenticated', async () => {
      expect(store.getters.isAuthenticated).toBe(false)

      await router.push('/unknown-route')
      expect(router.currentRoute.value.path).toBe('/login')
    })
  })

  describe('Route Parameters', () => {
    test('Repository route passes id as prop', async () => {
      store.commit('SET_TOKEN', 'test-token')

      await router.push('/repositories/123')
      expect(router.currentRoute.value.params.id).toBe('123')
    })
  })

  describe('Authentication Flow', () => {
    test('complete authentication flow', async () => {
      expect(store.getters.isAuthenticated).toBe(false)

      await router.push('/')
      expect(router.currentRoute.value.path).toBe('/login')

      store.commit('SET_TOKEN', 'test-token')

      await router.push('/')
      expect(router.currentRoute.value.path).toBe('/')

      await router.push('/login')
      expect(router.currentRoute.value.path).toBe('/')
    })

    test('navigation between authenticated routes', async () => {
      store.commit('SET_TOKEN', 'test-token')

      await router.push('/')
      expect(router.currentRoute.value.path).toBe('/')

      await router.push('/repositories')
      expect(router.currentRoute.value.path).toBe('/repositories')

      await router.push('/profile')
      expect(router.currentRoute.value.path).toBe('/profile')

      await router.push('/repositories/456')
      expect(router.currentRoute.value.path).toBe('/repositories/456')
      expect(router.currentRoute.value.params.id).toBe('456')
    })
  })

  describe('Route Meta Information', () => {
    test('all protected routes have requiresAuth meta', () => {
      const protectedRoutes = ['Dashboard', 'Repositories', 'Repository', 'Profile']

      protectedRoutes.forEach(routeName => {
        const route = router.getRoutes().find(route => route.name === routeName)
        expect(route.meta.requiresAuth).toBe(true)
      })
    })

    test('login route has correct meta', () => {
      const loginRoute = router.getRoutes().find(route => route.name === 'Login')
      expect(loginRoute.meta.requiresAuth).toBe(false)
    })
  })
})
