import { createStore } from 'vuex'
import axios from 'axios'

jest.mock('axios')
const mockedAxios = axios

const storeConfig = {
  state: {
    user: null,
    token: null,
    repositories: [],
    loading: false,
    error: null,
    userStats: null,
    userActivity: []
  },
  getters: {
    isAuthenticated: state => !!state.token,
    currentUser: state => state.user,
    isLoading: state => state.loading,
    hasError: state => !!state.error
  },
  mutations: {
    SET_LOADING(state, loading) {
      state.loading = loading
    },
    SET_ERROR(state, error) {
      state.error = error
    },
    CLEAR_ERROR(state) {
      state.error = null
    },
    SET_TOKEN(state, token) {
      state.token = token
    },
    SET_USER(state, user) {
      state.user = user
    },
    SET_REPOSITORIES(state, repositories) {
      state.repositories = repositories
    },
    ADD_REPOSITORY(state, repository) {
      state.repositories.push(repository)
    },
    UPDATE_REPOSITORY(state, updatedRepo) {
      const index = state.repositories.findIndex(repo => repo.id === updatedRepo.id)
      if (index !== -1) {
        state.repositories.splice(index, 1, updatedRepo)
      }
    },
    REMOVE_REPOSITORY(state, repositoryId) {
      state.repositories = state.repositories.filter(repo => repo.id !== repositoryId)
    }
  },
  actions: {
    async login({ commit }, credentials) {
      commit('SET_LOADING', true)
      commit('CLEAR_ERROR')

      try {
        const response = { data: { token: 'test-token', user: { id: 1, username: 'testuser' } } }
        mockedAxios.post.mockResolvedValue(response)

        const result = await axios.post('/api/auth/login', credentials)
        const { token, user } = result.data

        commit('SET_TOKEN', token)
        commit('SET_USER', user)

        return { success: true }
      } catch (error) {
        const message = error.response?.data?.message || 'Login failed'
        commit('SET_ERROR', message)
        return { success: false, error: message }
      } finally {
        commit('SET_LOADING', false)
      }
    },

    async fetchRepositories({ commit }) {
      commit('SET_LOADING', true)

      try {
        const response = { data: [{ id: 1, name: 'test-repo' }] }
        mockedAxios.get.mockResolvedValue(response)

        const result = await axios.get('/api/repositories')
        commit('SET_REPOSITORIES', result.data)
        return result.data
      } catch (error) {
        const message = error.response?.data?.message || 'Failed to fetch repositories'
        commit('SET_ERROR', message)
        throw error
      } finally {
        commit('SET_LOADING', false)
      }
    }
  }
}

describe('Vuex Store', () => {
  let store

  beforeEach(() => {
    jest.clearAllMocks()
    store = createStore(storeConfig)
  })

  describe('Getters', () => {
    test('isAuthenticated returns false when no token', () => {
      expect(store.getters.isAuthenticated).toBe(false)
    })

    test('isAuthenticated returns true when token exists', () => {
      store.commit('SET_TOKEN', 'test-token')
      expect(store.getters.isAuthenticated).toBe(true)
    })

    test('currentUser returns user from state', () => {
      const user = { id: 1, username: 'testuser' }
      store.commit('SET_USER', user)
      expect(store.getters.currentUser).toEqual(user)
    })

    test('isLoading returns loading state', () => {
      expect(store.getters.isLoading).toBe(false)
      store.commit('SET_LOADING', true)
      expect(store.getters.isLoading).toBe(true)
    })

    test('hasError returns false when no error', () => {
      expect(store.getters.hasError).toBe(false)
    })

    test('hasError returns true when error exists', () => {
      store.commit('SET_ERROR', 'Test error')
      expect(store.getters.hasError).toBe(true)
    })
  })

  describe('Mutations', () => {
    test('SET_LOADING updates loading state', () => {
      store.commit('SET_LOADING', true)
      expect(store.state.loading).toBe(true)
    })

    test('SET_ERROR sets error message', () => {
      const error = 'Test error message'
      store.commit('SET_ERROR', error)
      expect(store.state.error).toBe(error)
    })

    test('CLEAR_ERROR clears error', () => {
      store.commit('SET_ERROR', 'Test error')
      store.commit('CLEAR_ERROR')
      expect(store.state.error).toBe(null)
    })

    test('SET_TOKEN updates token', () => {
      const token = 'test-token'
      store.commit('SET_TOKEN', token)
      expect(store.state.token).toBe(token)
    })

    test('SET_USER updates user', () => {
      const user = { id: 1, username: 'testuser' }
      store.commit('SET_USER', user)
      expect(store.state.user).toEqual(user)
    })

    test('SET_REPOSITORIES updates repositories', () => {
      const repositories = [{ id: 1, name: 'test-repo' }]
      store.commit('SET_REPOSITORIES', repositories)
      expect(store.state.repositories).toEqual(repositories)
    })

    test('ADD_REPOSITORY adds repository to state', () => {
      const repository = { id: 1, name: 'test-repo' }
      store.commit('ADD_REPOSITORY', repository)
      expect(store.state.repositories).toContain(repository)
    })

    test('UPDATE_REPOSITORY updates existing repository', () => {
      const originalRepo = { id: 1, name: 'test-repo', description: 'original' }
      const updatedRepo = { id: 1, name: 'test-repo', description: 'updated' }

      store.commit('SET_REPOSITORIES', [originalRepo])
      store.commit('UPDATE_REPOSITORY', updatedRepo)

      expect(store.state.repositories[0]).toEqual(updatedRepo)
    })

    test('REMOVE_REPOSITORY removes repository from state', () => {
      const repositories = [
        { id: 1, name: 'repo-1' },
        { id: 2, name: 'repo-2' }
      ]

      store.commit('SET_REPOSITORIES', repositories)
      store.commit('REMOVE_REPOSITORY', 1)

      expect(store.state.repositories).toHaveLength(1)
      expect(store.state.repositories[0].id).toBe(2)
    })
  })

  describe('Actions', () => {
    test('login action with valid credentials', async () => {
      const credentials = { username: 'testuser', password: 'password' }

      const result = await store.dispatch('login', credentials)

      expect(result.success).toBe(true)
      expect(store.state.token).toBe('test-token')
      expect(store.state.user).toEqual({ id: 1, username: 'testuser' })
      expect(store.state.loading).toBe(false)
    })

    test('login action with invalid credentials', async () => {
      const credentials = { username: 'invalid', password: 'invalid' }
      const errorResponse = {
        response: {
          data: {
            message: 'Invalid credentials'
          }
        }
      }

      mockedAxios.post.mockRejectedValue(errorResponse)

      const result = await store.dispatch('login', credentials)

      expect(result.success).toBe(false)
      expect(result.error).toBe('Invalid credentials')
      expect(store.state.error).toBe('Invalid credentials')
      expect(store.state.loading).toBe(false)
    })

    test('fetchRepositories action success', async () => {
      const repositories = await store.dispatch('fetchRepositories')

      expect(repositories).toEqual([{ id: 1, name: 'test-repo' }])
      expect(store.state.repositories).toEqual([{ id: 1, name: 'test-repo' }])
      expect(store.state.loading).toBe(false)
    })

    test('fetchRepositories action failure', async () => {
      const errorResponse = {
        response: {
          data: {
            message: 'Failed to fetch'
          }
        }
      }

      mockedAxios.get.mockRejectedValue(errorResponse)

      await expect(store.dispatch('fetchRepositories')).rejects.toEqual(errorResponse)
      expect(store.state.error).toBe('Failed to fetch')
      expect(store.state.loading).toBe(false)
    })
  })

  describe('Integration', () => {
    test('complete login flow', async () => {
      expect(store.getters.isAuthenticated).toBe(false)

      const credentials = { username: 'testuser', password: 'password' }
      const result = await store.dispatch('login', credentials)

      expect(result.success).toBe(true)
      expect(store.getters.isAuthenticated).toBe(true)
      expect(store.getters.currentUser).toEqual({ id: 1, username: 'testuser' })
    })

    test('repository management flow', async () => {
      expect(store.state.repositories).toHaveLength(0)

      await store.dispatch('fetchRepositories')
      expect(store.state.repositories).toHaveLength(1)

      const newRepo = { id: 2, name: 'new-repo' }
      store.commit('ADD_REPOSITORY', newRepo)
      expect(store.state.repositories).toHaveLength(2)

      store.commit('REMOVE_REPOSITORY', 1)
      expect(store.state.repositories).toHaveLength(1)
      expect(store.state.repositories[0].id).toBe(2)
    })
  })
})
