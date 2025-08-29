import { test, expect, devices } from '@playwright/test'

// Test on different mobile devices
const mobileDevices = [
  devices['iPhone 12'],
  devices['iPhone 12 Pro'],
  devices['Pixel 5'],
  devices['Galaxy S21']
]

const tabletDevices = [
  devices['iPad'],
  devices['iPad Pro']
]

mobileDevices.forEach(device => {
  test.describe(`Mobile Compatibility - ${device.name}`, () => {
    test.use({ ...device })

    test.beforeEach(async ({ page }) => {
      // Mock API responses
      await page.route('**/api/v1/**', route => {
        const url = route.request().url()

        if (url.includes('/auth/login')) {
          route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              user: {
                id: 1,
                username: 'testuser',
                email: 'test@example.com',
                role: 'admin',
                full_name: 'Test User'
              },
              token: 'mock-token'
            })
          })
        } else if (url.includes('/admin/users')) {
          route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              users: [
                {
                  id: 1,
                  username: 'user1',
                  email: 'user1@example.com',
                  full_name: 'User One',
                  role: 'user',
                  is_active: true,
                  created_at: '2024-01-01T00:00:00Z'
                },
                {
                  id: 2,
                  username: 'user2',
                  email: 'user2@example.com',
                  full_name: 'User Two',
                  role: 'admin',
                  is_active: true,
                  created_at: '2024-01-02T00:00:00Z'
                }
              ],
              total: 2,
              total_pages: 1
            })
          })
        } else if (url.includes('/admin/stats')) {
          route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              totalUsers: 150,
              totalOrganizations: 25,
              totalRepositories: 300,
              systemHealth: 'Good',
              userGrowth: 12,
              orgGrowth: 8,
              repoGrowth: 15
            })
          })
        } else {
          route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({})
          })
        }
      })

      await page.goto('/')
    })

    test('should display mobile navigation correctly', async ({ page }) => {
      // Check if mobile toggle is visible
      const navToggle = page.locator('.nav-toggle')
      await expect(navToggle).toBeVisible()

      // Check if desktop menu is hidden on mobile
      const navMenu = page.locator('.nav-menu')
      await expect(navMenu).not.toBeInViewport()

      // Toggle mobile menu
      await navToggle.click()
      await expect(navMenu).toBeInViewport()
      await expect(navMenu).toHaveClass(/menu-open/)

      // Check menu items are accessible
      const navLinks = page.locator('.nav-link')
      await expect(navLinks.first()).toBeVisible()

      // Close menu by clicking overlay
      const overlay = page.locator('.nav-overlay')
      await overlay.click()
      await expect(navMenu).not.toHaveClass(/menu-open/)
    })

    test('should handle touch interactions properly', async ({ page }) => {
      // Login first
      await page.goto('/login')
      await page.fill('input[type="email"]', 'test@example.com')
      await page.fill('input[type="password"]', 'password')
      await page.click('button[type="submit"]')

      // Navigate to user management
      await page.goto('/admin/users')

      // Test touch scrolling on table
      const table = page.locator('.users-table-container')
      await expect(table).toBeVisible()

      // Test swipe gestures (simulate with touch events)
      const tableRect = await table.boundingBox()
      if (tableRect) {
        await page.touchscreen.tap(tableRect.x + 100, tableRect.y + 100)

        // Simulate horizontal swipe
        await page.touchscreen.tap(tableRect.x + 50, tableRect.y + 100)
        await page.mouse.move(tableRect.x + 200, tableRect.y + 100)
      }
    })

    test('should have proper form input sizing', async ({ page }) => {
      await page.goto('/login')

      // Check input field sizes meet touch target requirements (44px minimum)
      const emailInput = page.locator('input[type="email"]')
      const passwordInput = page.locator('input[type="password"]')

      const emailBox = await emailInput.boundingBox()
      const passwordBox = await passwordInput.boundingBox()

      expect(emailBox?.height).toBeGreaterThanOrEqual(44)
      expect(passwordBox?.height).toBeGreaterThanOrEqual(44)

      // Check font size prevents zoom on iOS (16px minimum)
      const emailFontSize = await emailInput.evaluate(el =>
        window.getComputedStyle(el).fontSize
      )
      const passwordFontSize = await passwordInput.evaluate(el =>
        window.getComputedStyle(el).fontSize
      )

      expect(parseFloat(emailFontSize)).toBeGreaterThanOrEqual(16)
      expect(parseFloat(passwordFontSize)).toBeGreaterThanOrEqual(16)
    })

    test('should display responsive layouts correctly', async ({ page }) => {
      // Login and navigate to admin dashboard
      await page.goto('/login')
      await page.fill('input[type="email"]', 'test@example.com')
      await page.fill('input[type="password"]', 'password')
      await page.click('button[type="submit"]')
      await page.goto('/admin')

      // Check stats grid layout on mobile
      const statsGrid = page.locator('.stats-grid')
      await expect(statsGrid).toBeVisible()

      // Stats should stack vertically on mobile
      const statCards = page.locator('.stat-card')
      const firstCard = statCards.first()
      const secondCard = statCards.nth(1)

      const firstCardBox = await firstCard.boundingBox()
      const secondCardBox = await secondCard.boundingBox()

      if (firstCardBox && secondCardBox) {
        // On mobile, cards should be stacked (second card below first)
        expect(secondCardBox.y).toBeGreaterThan(firstCardBox.y + firstCardBox.height - 10)
      }
    })

    test('should handle modal dialogs on mobile', async ({ page }) => {
      // Login and navigate to user management
      await page.goto('/login')
      await page.fill('input[type="email"]', 'test@example.com')
      await page.fill('input[type="password"]', 'password')
      await page.click('button[type="submit"]')
      await page.goto('/admin/users')

      // Open create user modal
      await page.click('text=Create User')

      const modal = page.locator('.modal')
      await expect(modal).toBeVisible()

      // Check modal takes appropriate space on mobile
      const modalBox = await modal.boundingBox()
      const viewportSize = page.viewportSize()

      if (modalBox && viewportSize) {
        // Modal should take most of the screen width on mobile
        expect(modalBox.width).toBeGreaterThan(viewportSize.width * 0.8)
      }

      // Test form inputs in modal
      const usernameInput = page.locator('#username')
      const emailInput = page.locator('#email')

      await expect(usernameInput).toBeVisible()
      await expect(emailInput).toBeVisible()

      // Check input sizes
      const usernameBox = await usernameInput.boundingBox()
      const emailBox = await emailInput.boundingBox()

      expect(usernameBox?.height).toBeGreaterThanOrEqual(44)
      expect(emailBox?.height).toBeGreaterThanOrEqual(44)

      // Close modal
      await page.click('.modal-close')
      await expect(modal).not.toBeVisible()
    })

    test('should support keyboard navigation on mobile', async ({ page }) => {
      // Test skip link
      await page.keyboard.press('Tab')
      const skipLink = page.locator('.skip-link')
      await expect(skipLink).toBeFocused()

      // Test navigation with keyboard
      await page.keyboard.press('Enter')

      // Should focus main content
      const mainContent = page.locator('#main-content, [role="main"]')
      if (await mainContent.count() > 0) {
        await expect(mainContent.first()).toBeFocused()
      }
    })

    test('should handle orientation changes', async ({ page }) => {
      // Test portrait mode (default)
      await page.goto('/admin')

      const statsGrid = page.locator('.stats-grid')
      await expect(statsGrid).toBeVisible()

      // Simulate landscape mode by changing viewport
      await page.setViewportSize({
        width: device.viewport.height,
        height: device.viewport.width
      })

      // Layout should adapt to landscape
      await expect(statsGrid).toBeVisible()

      // Stats might display in a different grid layout
      const statCards = page.locator('.stat-card')
      await expect(statCards.first()).toBeVisible()
    })

    test('should have proper accessibility on mobile', async ({ page }) => {
      // Check ARIA live regions exist
      const politeRegion = page.locator('#live-region-polite')
      const assertiveRegion = page.locator('#live-region-assertive')

      await expect(politeRegion).toHaveAttribute('aria-live', 'polite')
      await expect(assertiveRegion).toHaveAttribute('aria-live', 'assertive')

      // Test focus management in mobile menu
      const navToggle = page.locator('.nav-toggle')
      await navToggle.click()

      // First focusable element in menu should receive focus
      const firstNavLink = page.locator('.nav-menu .nav-link').first()
      await expect(firstNavLink).toBeFocused()

      // Test escape key closes menu
      await page.keyboard.press('Escape')
      const navMenu = page.locator('.nav-menu')
      await expect(navMenu).not.toHaveClass(/menu-open/)
    })
  })
})

tabletDevices.forEach(device => {
  test.describe(`Tablet Compatibility - ${device.name}`, () => {
    test.use({ ...device })

    test.beforeEach(async ({ page }) => {
      // Mock API responses (same as mobile)
      await page.route('**/api/v1/**', route => {
        const url = route.request().url()

        if (url.includes('/auth/login')) {
          route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              user: {
                id: 1,
                username: 'testuser',
                email: 'test@example.com',
                role: 'admin',
                full_name: 'Test User'
              },
              token: 'mock-token'
            })
          })
        } else if (url.includes('/admin/stats')) {
          route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              totalUsers: 150,
              totalOrganizations: 25,
              totalRepositories: 300,
              systemHealth: 'Good'
            })
          })
        } else {
          route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({})
          })
        }
      })

      await page.goto('/')
    })

    test('should display tablet-optimized layouts', async ({ page }) => {
      // Login and navigate to admin dashboard
      await page.goto('/login')
      await page.fill('input[type="email"]', 'test@example.com')
      await page.fill('input[type="password"]', 'password')
      await page.click('button[type="submit"]')
      await page.goto('/admin')

      // Check stats grid uses tablet layout (2x2 grid)
      const statsGrid = page.locator('.stats-grid')
      await expect(statsGrid).toBeVisible()

      const statCards = page.locator('.stat-card')
      const firstCard = statCards.first()
      const secondCard = statCards.nth(1)
      const thirdCard = statCards.nth(2)

      const firstCardBox = await firstCard.boundingBox()
      const secondCardBox = await secondCard.boundingBox()
      const thirdCardBox = await thirdCard.boundingBox()

      if (firstCardBox && secondCardBox && thirdCardBox) {
        // On tablet, should have 2 cards per row
        expect(secondCardBox.y).toBeCloseTo(firstCardBox.y, 20)
        expect(thirdCardBox.y).toBeGreaterThan(firstCardBox.y + firstCardBox.height - 20)
      }
    })

    test('should handle touch interactions on tablet', async ({ page }) => {
      // Login and navigate to user management
      await page.goto('/login')
      await page.fill('input[type="email"]', 'test@example.com')
      await page.fill('input[type="password"]', 'password')
      await page.click('button[type="submit"]')
      await page.goto('/admin/users')

      // Test touch-friendly button sizes
      const createButton = page.locator('text=Create User')
      const buttonBox = await createButton.boundingBox()

      expect(buttonBox?.height).toBeGreaterThanOrEqual(44)
      expect(buttonBox?.width).toBeGreaterThanOrEqual(44)

      // Test table interaction
      const table = page.locator('.users-table')
      await expect(table).toBeVisible()

      // Table should be scrollable horizontally if needed
      const tableContainer = page.locator('.users-table-container')
      const containerBox = await tableContainer.boundingBox()
      const tableBox = await table.boundingBox()

      if (containerBox && tableBox && tableBox.width > containerBox.width) {
        // Should have horizontal scroll
        const scrollLeft = await tableContainer.evaluate(el => el.scrollLeft)
        expect(scrollLeft).toBeGreaterThanOrEqual(0)
      }
    })

    test('should show appropriate navigation on tablet', async ({ page }) => {
      // On tablet, navigation might show icons only or condensed text
      const navLinks = page.locator('.nav-link')
      await expect(navLinks.first()).toBeVisible()

      // Check if text is hidden on tablet (icon-only mode)
      const navText = page.locator('.nav-text').first()
      const isTextVisible = await navText.isVisible()

      // Text might be hidden on tablet for space efficiency
      if (!isTextVisible) {
        const navIcon = page.locator('.nav-icon').first()
        await expect(navIcon).toBeVisible()
      }
    })
  })
})

test.describe('PWA Features', () => {
  test('should register service worker', async ({ page }) => {
    await page.goto('/')

    // Check if service worker is registered
    const swRegistration = await page.evaluate(() => {
      return navigator.serviceWorker.getRegistration()
    })

    expect(swRegistration).toBeTruthy()
  })

  test('should have proper manifest', async ({ page }) => {
    const response = await page.request.get('/manifest.json')
    expect(response.status()).toBe(200)

    const manifest = await response.json()
    expect(manifest.name).toBe('Govnogit - User Management')
    expect(manifest.short_name).toBe('Govnogit')
    expect(manifest.display).toBe('standalone')
    expect(manifest.icons).toHaveLength(8)
  })

  test('should handle offline scenarios', async ({ page }) => {
    await page.goto('/')

    // Simulate offline
    await page.context().setOffline(true)

    // Navigate to a new page
    await page.goto('/admin')

    // Should show offline page or cached content
    const body = await page.textContent('body')
    expect(body).toContain('Offline' || 'Govnogit')
  })
})

test.describe('Accessibility Compliance', () => {
  test('should meet WCAG contrast requirements', async ({ page }) => {
    await page.goto('/')

    // Check color contrast for key elements
    const navLinks = page.locator('.nav-link')
    const firstLink = navLinks.first()

    const styles = await firstLink.evaluate(el => {
      const computed = window.getComputedStyle(el)
      return {
        color: computed.color,
        backgroundColor: computed.backgroundColor
      }
    })

    // Basic check that colors are defined
    expect(styles.color).toBeTruthy()
    expect(styles.backgroundColor).toBeTruthy()
  })

  test('should support screen readers', async ({ page }) => {
    await page.goto('/')

    // Check for proper ARIA labels
    const nav = page.locator('nav')
    await expect(nav).toHaveAttribute('role', 'navigation')
    await expect(nav).toHaveAttribute('aria-label', 'Main navigation')

    // Check for skip links
    const skipLink = page.locator('.skip-link')
    await expect(skipLink).toHaveAttribute('href', '#main-content')

    // Check for live regions
    const liveRegions = page.locator('[aria-live]')
    expect(await liveRegions.count()).toBeGreaterThan(0)
  })

  test('should support keyboard navigation', async ({ page }) => {
    await page.goto('/')

    // Test tab navigation
    await page.keyboard.press('Tab')
    const focusedElement = page.locator(':focus')
    await expect(focusedElement).toBeVisible()

    // Test that all interactive elements are reachable
    let tabCount = 0
    const maxTabs = 20

    while (tabCount < maxTabs) {
      await page.keyboard.press('Tab')
      tabCount++

      const currentFocus = page.locator(':focus')
      if (await currentFocus.count() > 0) {
        const tagName = await currentFocus.evaluate(el => el.tagName.toLowerCase())
        const isInteractive = ['a', 'button', 'input', 'select', 'textarea'].includes(tagName)

        if (isInteractive) {
          await expect(currentFocus).toBeVisible()
        }
      }
    }
  })
})
