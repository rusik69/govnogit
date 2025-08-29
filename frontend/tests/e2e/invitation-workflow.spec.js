import { test, expect } from '@playwright/test'

test.describe('Organization Invitation Workflow', () => {
  let organizationId
  let invitationToken
  let authToken

  test.beforeEach(async ({ page }) => {
    // Login as admin user
    await page.goto('/login')
    await page.fill('[data-testid="username"]', 'admin')
    await page.fill('[data-testid="password"]', 'admin123')
    await page.click('[data-testid="login-button"]')
    await expect(page).toHaveURL('/dashboard')

    // Store auth token for cleanup
    authToken = await page.evaluate(() => localStorage.getItem('token'))
  })

  test('should create organization and send invitation', async ({ page }) => {
    // Create a new organization
    await page.goto('/organizations')
    await page.click('[data-testid="create-organization-button"]')

    await page.fill('[data-testid="organization-name"]', 'test-org-invite')
    await page.fill('[data-testid="organization-display-name"]', 'Test Organization for Invites')
    await page.fill('[data-testid="organization-description"]', 'Testing invitation workflow')

    await page.click('[data-testid="create-organization-submit"]')
    await expect(page).toHaveURL(/\/organizations\/\d+/)

    // Extract organization ID from URL
    const url = page.url()
    organizationId = url.match(/\/organizations\/(\d+)/)[1]

    // Navigate to members section
    await page.click('[data-testid="organization-members-tab"]')

    // Send an invitation
    await page.click('[data-testid="invite-member-button"]')

    await page.fill('[data-testid="invite-email"]', 'newuser@example.com')
    await page.selectOption('[data-testid="invite-role"]', 'developer')
    await page.fill('[data-testid="invite-message"]', 'Welcome to our team!')

    await page.click('[data-testid="send-invitation-button"]')

    // Verify invitation appears in pending list
    await expect(page.locator('[data-testid="pending-invitation"]')).toContainText('newuser@example.com')
    await expect(page.locator('[data-testid="pending-invitation"]')).toContainText('developer')
  })

  test('should display invitation details correctly', async ({ page, request }) => {
    // First, create an invitation via API to get a token
    const response = await request.post(`/api/organizations/${organizationId}/invitations`, {
      data: {
        email: 'testuser@example.com',
        role: 'maintainer'
      },
      headers: {
        'Authorization': `Bearer ${await page.evaluate(() => localStorage.getItem('token'))}`
      }
    })

    const invitationData = await response.json()
    invitationToken = invitationData.invitation.token

    // Logout current user
    await page.goto('/logout')

    // Login as a different user who will accept the invitation
    await page.goto('/login')
    await page.fill('[data-testid="username"]', 'testuser')
    await page.fill('[data-testid="password"]', 'testuser123')
    await page.click('[data-testid="login-button"]')

    // Navigate to invitation acceptance page
    await page.goto(`/invitations/accept/${invitationToken}`)

    // Verify invitation details are displayed
    await expect(page.locator('[data-testid="organization-name"]')).toContainText('Test Organization for Invites')
    await expect(page.locator('[data-testid="invitation-role"]')).toContainText('maintainer')
    await expect(page.locator('[data-testid="inviter-name"]')).toContainText('admin')

    // Verify organization stats are shown
    await expect(page.locator('[data-testid="organization-stats"]')).toBeVisible()
  })

  test('should accept invitation and show onboarding', async ({ page }) => {
    // Continue from invitation details page
    await page.goto(`/invitations/accept/${invitationToken}`)

    // Accept the invitation
    await page.click('[data-testid="accept-invitation-button"]')

    // Verify success message
    await expect(page.locator('[data-testid="success-message"]')).toContainText('successfully joined')

    // Start onboarding
    await page.click('[data-testid="start-onboarding-button"]')

    // Verify onboarding steps are displayed
    await expect(page.locator('[data-testid="onboarding-step-1"]')).toBeVisible()
    await expect(page.locator('[data-testid="onboarding-step-2"]')).toBeVisible()
    await expect(page.locator('[data-testid="onboarding-step-3"]')).toBeVisible()
    await expect(page.locator('[data-testid="onboarding-step-4"]')).toBeVisible()

    // Verify progress bar
    await expect(page.locator('[data-testid="progress-bar"]')).toBeVisible()
    await expect(page.locator('[data-testid="progress-text"]')).toContainText('0 of 4 steps completed')
  })

  test('should complete onboarding steps', async ({ page }) => {
    // Continue from onboarding page
    await page.goto(`/invitations/accept/${invitationToken}`)
    await page.click('[data-testid="accept-invitation-button"]')
    await page.click('[data-testid="start-onboarding-button"]')

    // Complete step 1: View team members
    await page.click('[data-testid="view-members-button"]')
    await expect(page).toHaveURL(/\/organizations\/\d+\/members/)

    // Go back to onboarding
    await page.goBack()

    // Verify step 1 is marked as completed
    await expect(page.locator('[data-testid="onboarding-step-1"]')).toHaveClass(/completed/)
    await expect(page.locator('[data-testid="progress-text"]')).toContainText('1 of 4 steps completed')

    // Complete step 2: View repositories
    await page.click('[data-testid="view-repositories-button"]')
    await expect(page).toHaveURL(/\/organizations\/\d+\/repositories/)

    // Go back to onboarding
    await page.goBack()

    // Verify step 2 is marked as completed
    await expect(page.locator('[data-testid="onboarding-step-2"]')).toHaveClass(/completed/)
    await expect(page.locator('[data-testid="progress-text"]')).toContainText('2 of 4 steps completed')

    // Complete step 3: Update profile
    await page.click('[data-testid="update-profile-button"]')
    await expect(page).toHaveURL('/profile?tab=settings')

    // Go back to onboarding
    await page.goBack()

    // Verify step 3 is marked as completed
    await expect(page.locator('[data-testid="onboarding-step-3"]')).toHaveClass(/completed/)
    await expect(page.locator('[data-testid="progress-text"]')).toContainText('3 of 4 steps completed')

    // Complete onboarding
    await page.click('[data-testid="complete-onboarding-button"]')

    // Verify redirect to organization dashboard
    await expect(page).toHaveURL(/\/organizations\/\d+/)
  })

  test('should handle expired invitation', async ({ page, request }) => {
    // Create an invitation that's already expired (mock this by setting expires_at in the past)
    // This would require backend support for testing expired invitations

    // For now, test with an invalid token
    await page.goto('/invitations/accept/invalid-token-123')

    // Verify error message is displayed
    await expect(page.locator('[data-testid="error-message"]')).toContainText('Invitation not found')

    // Verify error actions are available
    await expect(page.locator('[data-testid="go-to-login-button"]')).toBeVisible()
    await expect(page.locator('[data-testid="go-home-button"]')).toBeVisible()
  })

  test('should handle already accepted invitation', async ({ page }) => {
    // Try to accept the same invitation again
    await page.goto(`/invitations/accept/${invitationToken}`)

    // Should show error or redirect appropriately
    // The exact behavior depends on backend implementation
    await expect(page.locator('[data-testid="error-message"], [data-testid="already-member-message"]')).toBeVisible()
  })

  test('should manage invitations from organization dashboard', async ({ page }) => {
    // Login as organization admin
    await page.goto('/login')
    await page.fill('[data-testid="username"]', 'admin')
    await page.fill('[data-testid="password"]', 'admin123')
    await page.click('[data-testid="login-button"]')

    // Navigate to organization members
    await page.goto(`/organizations/${organizationId}/members`)

    // Verify pending invitations section
    await expect(page.locator('[data-testid="pending-invitations-section"]')).toBeVisible()

    // Test resend invitation
    await page.click('[data-testid="resend-invitation-button"]')
    await expect(page.locator('[data-testid="toast-message"]')).toContainText('Invitation resent')

    // Test cancel invitation
    await page.click('[data-testid="cancel-invitation-button"]')
    await expect(page.locator('[data-testid="confirm-cancel-modal"]')).toBeVisible()

    await page.click('[data-testid="confirm-cancel-button"]')
    await expect(page.locator('[data-testid="toast-message"]')).toContainText('Invitation cancelled')

    // Verify invitation is removed from pending list
    await expect(page.locator('[data-testid="pending-invitation"]')).not.toBeVisible()
  })

  test('should show invitation status tracking', async ({ page }) => {
    // Login as organization admin
    await page.goto('/login')
    await page.fill('[data-testid="username"]', 'admin')
    await page.fill('[data-testid="password"]', 'admin123')
    await page.click('[data-testid="login-button"]')

    // Navigate to organization dashboard
    await page.goto(`/organizations/${organizationId}`)

    // Verify organization statistics include invitation data
    await expect(page.locator('[data-testid="pending-invitations-count"]')).toBeVisible()
    await expect(page.locator('[data-testid="recent-joins-count"]')).toBeVisible()

    // Navigate to members section
    await page.click('[data-testid="organization-members-tab"]')

    // Verify invitation tracking information
    const invitationItems = page.locator('[data-testid="pending-invitation"]')
    await expect(invitationItems.first()).toContainText('Invited')
    await expect(invitationItems.first()).toContainText('Expires')

    // Verify invitation actions are available
    await expect(page.locator('[data-testid="resend-invitation-button"]')).toBeVisible()
    await expect(page.locator('[data-testid="cancel-invitation-button"]')).toBeVisible()
  })

  test('should handle invitation workflow for different roles', async ({ page, request }) => {
    const roles = ['guest', 'developer', 'maintainer', 'admin']

    for (const role of roles) {
      // Create invitation for each role
      const response = await request.post(`/api/organizations/${organizationId}/invitations`, {
        data: {
          email: `${role}user@example.com`,
          role: role
        },
        headers: {
          'Authorization': `Bearer ${await page.evaluate(() => localStorage.getItem('token'))}`
        }
      })

      const invitationData = await response.json()
      const token = invitationData.invitation.token

      // Logout and login as different user
      await page.goto('/logout')
      await page.goto('/login')
      await page.fill('[data-testid="username"]', `${role}user`)
      await page.fill('[data-testid="password"]', 'password123')
      await page.click('[data-testid="login-button"]')

      // Accept invitation
      await page.goto(`/invitations/accept/${token}`)

      // Verify role is displayed correctly
      await expect(page.locator('[data-testid="invitation-role"]')).toContainText(role)

      // Accept invitation
      await page.click('[data-testid="accept-invitation-button"]')

      // Verify success and role-specific onboarding
      await expect(page.locator('[data-testid="success-message"]')).toContainText('successfully joined')
      await expect(page.locator('[data-testid="user-role-badge"]')).toContainText(role)
    }
  })

  test.afterAll(async ({ request }) => {
    // Cleanup: Delete the test organization
    if (organizationId && authToken) {
      await request.delete(`/api/organizations/${organizationId}`, {
        headers: {
          'Authorization': `Bearer ${authToken}`
        }
      })
    }
  })
})
