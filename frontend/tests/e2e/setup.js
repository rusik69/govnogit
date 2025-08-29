/**
 * E2E Test Setup
 *
 * This file sets up the testing environment for end-to-end API integration tests.
 */

// Set test timeout for all tests
jest.setTimeout(30000)

// Global test setup
beforeAll(() => {
  console.log('🚀 Starting E2E API Integration Tests')
  console.log(`API Base URL: ${process.env.VUE_APP_API_BASE_URL || 'http://localhost:8080'}`)
})

afterAll(() => {
  console.log('✅ E2E API Integration Tests Complete')
})

// Global error handler for unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason)
})
