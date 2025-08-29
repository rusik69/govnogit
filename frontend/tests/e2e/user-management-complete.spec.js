import { test, expect } from '@playwright/test'

test.describe('Complete User Management System E2E Tests', () => {
  let page
  let rootUserToken

  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage()

    // Setup test environment
    await page.goto('/')

    // Login as root user (assuming it exists from backend initialization)
    await page.goto('/login')
    await page.fill('[data-testid="username"]', 'root')
    await page.fill('[data-testid="password"]', 'admin123')
    await page.click('[data-testid="login-button"]')

    // Wait for successful login
    await expect(page).toHaveURL('/dashboard')
  })

  test.describe('Admin Dashboard Functionality', () => {
    test('should display admin dashboard with system statistics', async () => {
      await page.goto('/admin')

      // Check for admin dashboard elements
      await expect(page.locator('[data-testid="admin-dashboard"]')).toBeVisible()
      await expect(page.locator('[data-testid="user-count"]')).toBeVisible()
      await expect(page.locator('[data-testid="organization-count"]')).toBeVisible()
      await expect(page.locator('[data-testid="repository-count"]')).toBeVisible()
    })

    test('should navigate to user management', async () => {
      await page.goto('/admin')
      await page.click('[data-testid="user-management-link"]')

      await expect(page).toHaveURL('/admin/users')
      await expect(page.locator('[data-testid="user-list"]')).toBeVisible()
    })

    test('should navigate to organization overview', async () => {
      await page.goto('/admin')
      await page.click('[data-testid="organization-overview-link"]')

      await expect(page).toHaveURL('/admin/organizations')
      await expect(page.locator('[data-testid="organization-list"]')).toBeVisible()
    })
  })

  test.describe('User Management Interface', () => {
    test('should create new user', async () => {
      await page.goto('/admin/users')
      await page.click('[data-testid="create-user-button"]')

      // Fill user creation form
      await page.fill('[data-testid="username-input"]', 'e2euser')
      await page.fill('[data-testid="email-input"]', 'e2euser@example.com')
      await page.fill('[data-testid="password-input"]', 'password123')
      await page.fill('[data-testid="full-name-input"]', 'E2E Test User')
      await page.selectOption('[data-testid="role-select"]', 'user')

      await page.click('[data-testid="submit-user-button"]')

      // Verify user was created
      await expect(page.locator('[data-testid="success-message"]')).toBeVisible()
      await expect(page.locator('text=e2euser')).toBeVisible()
    })

    test('should search for users', async () => {
      await page.goto('/admin/users')
      await page.fill('[data-testid="user-search"]', 'e2euser')

      // Wait for search results
      await page.waitForTimeout(500)
      await expect(page.locator('text=e2euser')).toBeVisible()
    })

    test('should edit user profile', async () => {
      await page.goto('/admin/users')
      await page.click('[data-testid="user-e2euser"] [data-testid="edit-button"]')

      await page.fill('[data-testid="bio-input"]', 'Updated bio for E2E testing')
      await page.click('[data-testid="save-user-button"]')

      await expect(page.locator('[data-testid="success-message"]')).toBeVisible()
    })
  })

  test.describe('Organization Management Workflow', () => {
    test('should create organization', async () => {
      await page.goto('/organizations')
      await page.click('[data-testid="create-organization-button"]')

      // Fill organization form
      await page.fill('[data-testid="org-name-input"]', 'e2eorg')
      await page.fill('[data-testid="org-display-name-input"]', 'E2E Test Organization')
      await page.fill('[data-testid="org-description-input"]', 'Organization for E2E testing')

      await page.click('[data-testid="create-org-button"]')

      // Verify organization was created
      await expect(page.locator('[data-testid="success-message"]')).toBeVisible()
      await expect(page).toHaveURL(/\/organizations\/\d+/)
    })

    test('should invite user to organization', async () => {
      // Navigate to organization (assuming we're on org page from previous test)
      await page.click('[data-testid="members-tab"]')
      await page.click('[data-testid="invite-member-button"]')

      await page.fill('[data-testid="invite-email-input"]', 'e2euser@example.com')
      await page.selectOption('[data-testid="invite-role-select"]', 'developer')

      await page.click('[data-testid="send-invitation-button"]')

      await expect(page.locator('[data-testid="success-message"]')).toBeVisible()
    })

    test('should manage organization settings', async () => {
      await page.click('[data-testid="settings-tab"]')

      await page.fill('[data-testid="org-website-input"]', 'https://e2eorg.example.com')
      await page.fill('[data-testid="org-location-input"]', 'Test City')

      await page.click('[data-testid="save-settings-button"]')

      await expect(page.locator('[data-testid="success-message"]')).toBeVisible()
    })
  })

  test.describe('Repository Ownership Management', () => {
    test('should create user-owned repository', async () => {
      await page.goto('/repositories/new')

      await page.fill('[data-testid="repo-name-input"]', 'e2e-user-repo')
      await page.fill('[data-testid="repo-description-input"]', 'E2E test user repository')
      await page.selectOption('[data-testid="owner-type-select"]', 'user')

      await page.click('[data-testid="create-repo-button"]')

      await expect(page.locator('[data-testid="success-message"]')).toBeVisible()
      await expect(page).toHaveURL(/\/repositories\/\d+/)
    })

    test('should create organization-owned repository', async () => {
      await page.goto('/repositories/new')

      await page.fill('[data-testid="repo-name-input"]', 'e2e-org-repo')
      await page.fill('[data-testid="repo-description-input"]', 'E2E test organization repository')
      await page.selectOption('[data-testid="owner-type-select"]', 'organization')
      await page.selectOption('[data-testid="owner-select"]', 'e2eorg')

      await page.click('[data-testid="create-repo-button"]')

      await expect(page.locator('[data-testid="success-message"]')).toBeVisible()
    })

    test('should transfer repository ownership', async () => {
      // Navigate to user repository
      await page.goto('/repositories')
      await page.click('text=e2e-user-repo')

      await page.click('[data-testid="settings-tab"]')
      await page.click('[data-testid="transfer-ownership-button"]')

      await page.selectOption('[data-testid="new-owner-type-select"]', 'organization')
      await page.selectOption('[data-testid="new-owner-select"]', 'e2eorg')

      await page.click('[data-testid="confirm-transfer-button"]')

      await expect(page.locator('[data-testid="success-message"]')).toBeVisible()
    })
  })

  test.describe('Permission Enforcement UI', () => {
    test('should hide admin features from regular users', async () => {
      // Logout and login as regular user
      await page.click('[data-testid="user-menu"]')
      await page.click('[data-testid="logout-button"]')

      await page.goto('/login')
      await page.fill('[data-testid="username"]', 'e2euser')
      await page.fill('[data-testid="password"]', 'password123')
      await page.click('[data-testid="login-button"]')

      // Check that admin links are not visible
      await expect(page.locator('[data-testid="admin-link"]')).not.toBeVisible()

      // Try to navigate to admin page directly
      await page.goto('/admin')
      await expect(page.locator('[data-testid="access-denied"]')).toBeVisible()
    })

    test('should enforce organization permissions', async () => {
      // Try to access organization settings without proper permissions
      await page.goto('/organizations/1/settings')
      await expect(page.locator('[data-testid="permission-denied"]')).toBeVisible()
    })
  })

  test.describe('Responsive Design and Accessibility', () => {
    test('should work on mobile viewport', async () => {
      await page.setViewportSize({ width: 375, height: 667 })

      await page.goto('/dashboard')
      await expect(page.locator('[data-testid="mobile-menu-button"]')).toBeVisible()

      await page.click('[data-testid="mobile-menu-button"]')
      await expect(page.locator('[data-testid="mobile-navigation"]')).toBeVisible()
    })

    test('should have proper accessibility attributes', async () => {
      await page.goto('/admin/users')

      // Check for ARIA labels
      await expect(page.locator('[aria-label="User management"]')).toBeVisible()
      await expect(page.locator('[role="main"]')).toBeVisible()

      // Check keyboard navigation
      await page.keyboard.press('Tab')
      await expect(page.locator(':focus')).toBeVisible()
    })
  })

  test.describe('Error Handling and Recovery', () => {
    test('should handle network errors gracefully', async () => {
      // Simulate network failure
      await page.route('**/api/**', route => route.abort())

      await page.goto('/admin/users')
      await page.click('[data-testid="create-user-button"]')

      await expect(page.locator('[data-testid="network-error"]')).toBeVisible()

      // Remove network simulation
      await page.unroute('**/api/**')
    })

    test('should show validation errors', async () => {
      await page.goto('/admin/users')
      await page.click('[data-testid="create-user-button"]')

      // Submit form without required fields
      await page.click('[data-testid="submit-user-button"]')

      await expect(page.locator('[data-testid="validation-error"]')).toBeVisible()
    })
  })

  test.afterAll(async () => {
    await page.close()
  })
})
