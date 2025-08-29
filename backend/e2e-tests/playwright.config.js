const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir: '.',
  fullyParallel: false, // Sequential execution for data consistency
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : 1, // Single worker for data consistency
  reporter: [
    ['html'],
    ['junit', { outputFile: 'results.xml' }],
    ['json', { outputFile: 'results.json' }]
  ],
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:8080',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure'
  },

  projects: [
    {
      name: 'user-management-integration',
      testMatch: 'user-management-integration.test.js',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'comprehensive-user-management',
      testMatch: 'comprehensive-user-management.test.js',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'security-vulnerability-assessment',
      testMatch: 'security-vulnerability-assessment.test.js',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'admin-dashboard-functionality',
      testMatch: 'admin-dashboard-functionality.test.js',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'accessibility',
      testMatch: 'accessibility.test.js',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'browser-workflow',
      testMatch: 'browser-workflow.test.js',
      use: { ...devices['Desktop Chrome'] },
    }
  ],

  webServer: {
    command: 'cd .. && make test-server',
    port: 8080,
    reuseExistingServer: !process.env.CI,
    timeout: 120 * 1000,
  },
});