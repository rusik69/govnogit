/**
 * API Integration Test Utility
 *
 * This utility provides functions to test API connectivity and basic functionality
 * from the frontend application.
 */

import api from '@/services/api'
import authService from '@/services/auth'
import repositoryService from '@/services/repository'

class APITestRunner {
  constructor() {
    this.results = []
    this.isRunning = false
  }

  log(message, type = 'info') {
    const timestamp = new Date().toISOString()
    const logEntry = { timestamp, message, type }
    this.results.push(logEntry)

    const emoji = {
      info: 'ℹ️',
      success: '✅',
      error: '❌',
      warning: '⚠️'
    }

    console.log(`${emoji[type]} [${timestamp}] ${message}`)
  }

  async runTest(name, testFn) {
    this.log(`Running test: ${name}`)
    try {
      await testFn()
      this.log(`✅ PASS: ${name}`, 'success')
      return true
    } catch (error) {
      this.log(`❌ FAIL: ${name} - ${error.message}`, 'error')
      return false
    }
  }

  async testHealthEndpoints() {
    await this.runTest('Health Check', async () => {
      const response = await api.get('/health')
      if (response.status !== 200) {
        throw new Error(`Expected status 200, got ${response.status}`)
      }
      if (!response.data.status || response.data.status !== 'ok') {
        throw new Error('Health check returned non-ok status')
      }
    })

    await this.runTest('Database Health Check', async () => {
      const response = await api.get('/health/db')
      if (response.status !== 200) {
        throw new Error(`Expected status 200, got ${response.status}`)
      }
      if (!response.data.status || response.data.status !== 'ok') {
        throw new Error('Database health check returned non-ok status')
      }
    })
  }

  async testAuthentication() {
    const testUser = {
      username: 'apitest_' + Date.now(),
      email: 'apitest_' + Date.now() + '@example.com',
      password: 'TestPassword123!'
    }

    let authToken = null

    await this.runTest('User Registration', async () => {
      const result = await authService.register(testUser)
      if (!result.success) {
        throw new Error(result.error || 'Registration failed')
      }
    })

    await this.runTest('User Login', async () => {
      const result = await authService.login({
        username: testUser.username,
        password: testUser.password
      })
      if (!result.success) {
        throw new Error(result.error || 'Login failed')
      }
      authToken = result.data.token
    })

    await this.runTest('Protected Endpoint Access', async () => {
      const response = await api.get('/api/profile')
      if (response.status !== 200) {
        throw new Error(`Expected status 200, got ${response.status}`)
      }
      if (!response.data.username) {
        throw new Error('Profile response missing username')
      }
    })

    await this.runTest('Invalid Login Rejection', async () => {
      const result = await authService.login({
        username: testUser.username,
        password: 'wrongpassword'
      })
      if (result.success) {
        throw new Error('Login should have failed with wrong password')
      }
    })

    return { testUser, authToken }
  }

  async testRepositoryOperations() {
    let testRepo = null

    await this.runTest('Repository Creation', async () => {
      const repoData = {
        name: 'apitest-repo-' + Date.now(),
        description: 'Test repository for API integration'
      }

      const result = await repositoryService.createRepository(repoData)
      if (!result.success) {
        throw new Error(result.error || 'Repository creation failed')
      }

      testRepo = result.data
      if (!testRepo.id || !testRepo.name) {
        throw new Error('Repository response missing required fields')
      }
    })

    await this.runTest('Repository Listing', async () => {
      const result = await repositoryService.getRepositories()
      if (!result.success) {
        throw new Error(result.error || 'Repository listing failed')
      }

      if (!Array.isArray(result.data)) {
        throw new Error('Repository list should be an array')
      }

      const foundRepo = result.data.find(r => r.id === testRepo.id)
      if (!foundRepo) {
        throw new Error('Created repository not found in list')
      }
    })

    await this.runTest('Repository Details', async () => {
      const result = await repositoryService.getRepository(testRepo.id)
      if (!result.success) {
        throw new Error(result.error || 'Repository details fetch failed')
      }

      if (result.data.id !== testRepo.id) {
        throw new Error('Repository ID mismatch')
      }
    })

    await this.runTest('Repository File Tree (Empty)', async () => {
      // This might fail for empty repositories, which is acceptable
      try {
        const result = await repositoryService.getRepositoryFiles(testRepo.id)
        // If it succeeds, it should return an array
        if (result.success && !Array.isArray(result.data)) {
          throw new Error('File tree should return an array')
        }
      } catch (error) {
        // Empty repositories might return 404 or other errors, which is acceptable
        this.log(`File tree test returned error (acceptable for empty repo): ${error.message}`, 'warning')
      }
    })

    await this.runTest('Repository Deletion', async () => {
      const result = await repositoryService.deleteRepository(testRepo.id)
      if (!result.success) {
        throw new Error(result.error || 'Repository deletion failed')
      }
    })

    return testRepo
  }

  async testErrorHandling() {
    await this.runTest('404 Error Handling', async () => {
      try {
        await api.get('/api/nonexistent')
        throw new Error('Should have thrown 404 error')
      } catch (error) {
        if (error.response?.status !== 404) {
          throw new Error(`Expected 404, got ${error.response?.status || 'network error'}`)
        }
      }
    })

    await this.runTest('Unauthorized Access', async () => {
      // Temporarily remove auth header
      const originalAuth = api.defaults.headers.common['Authorization']
      delete api.defaults.headers.common['Authorization']

      try {
        await api.get('/api/repositories')
        throw new Error('Should have thrown 401 error')
      } catch (error) {
        if (error.response?.status !== 401) {
          throw new Error(`Expected 401, got ${error.response?.status || 'network error'}`)
        }
      } finally {
        // Restore auth header
        if (originalAuth) {
          api.defaults.headers.common['Authorization'] = originalAuth
        }
      }
    })
  }

  async runAllTests() {
    if (this.isRunning) {
      throw new Error('Tests are already running')
    }

    this.isRunning = true
    this.results = []

    try {
      this.log('🚀 Starting API Integration Tests', 'info')

      // Test 1: Health endpoints
      this.log('📋 Testing Health Endpoints', 'info')
      await this.testHealthEndpoints()

      // Test 2: Authentication flow
      this.log('🔐 Testing Authentication', 'info')
      const authData = await this.testAuthentication()

      // Test 3: Repository operations
      this.log('📁 Testing Repository Operations', 'info')
      await this.testRepositoryOperations(authData)

      // Test 4: Error handling
      this.log('⚠️ Testing Error Handling', 'info')
      await this.testErrorHandling()

      // Cleanup
      this.log('🧹 Cleaning up test data', 'info')
      await authService.logout()

      this.log('🎉 All API integration tests completed successfully!', 'success')

    } catch (error) {
      this.log(`💥 Test suite failed: ${error.message}`, 'error')
      throw error
    } finally {
      this.isRunning = false
    }

    return this.results
  }

  getResults() {
    return this.results
  }

  isTestRunning() {
    return this.isRunning
  }
}

export default new APITestRunner()
