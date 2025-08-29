module.exports = {
  displayName: 'E2E Tests',
  testMatch: ['<rootDir>/tests/e2e/**/*.spec.js'],
  testEnvironment: 'node',
  setupFilesAfterEnv: ['<rootDir>/tests/e2e/setup.js'],
  testTimeout: 30000,
  verbose: true,
  collectCoverage: false,
  transform: {
    '^.+\\.js$': 'babel-jest'
  }
}