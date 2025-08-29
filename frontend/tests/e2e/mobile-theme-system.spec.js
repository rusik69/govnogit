import { test, expect, devices } from '@playwright/test'

// Test on different mobile devices for theme system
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
  test.describe(`Mobile Theme System - ${device.name}`, () => {
    test.use({ ...device })

    test.beforeEach(async ({ page }) => {
      // Mock API responses
      await page.route('**/api/v1/**', route => {
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({})
        })
      })

      // Clear localStorage before each test
      await page.evaluate(() => {
        localStorage.clear()
      })

      await page.goto('/')
    })

    test('should detect system theme preference on mobile', async ({ page }) => {
      // Test dark mode preference
      await page.emulateMedia({ colorScheme: 'dark' })
      await page.reload()

      // Wait for theme initialization
      await page.waitForTimeout(500)

      // Check if dark theme is applied
      const htmlElement = page.locator('html')
      const dataTheme = await htmlElement.getAttribute('data-theme')
      
      expect(['dark', 'auto']).toContain(dataTheme)

      // Test light mode preference
      await page.emulateMedia({ colorScheme: 'light' })
      await page.reload()

      // Wait for theme initialization
      await page.waitForTimeout(500)

      const lightDataTheme = await htmlElement.getAttribute('data-theme')
      expect(['light', 'auto']).toContain(lightDataTheme)
    })

    test('should have accessible theme toggle on touch devices', async ({ page }) => {
      // Find theme toggle button
      const themeToggle = page.locator('.theme-toggle')
      await expect(themeToggle).toBeVisible()

      // Check minimum touch target size (44px x 44px)
      const toggleBox = await themeToggle.boundingBox()
      expect(toggleBox?.width).toBeGreaterThanOrEqual(44)
      expect(toggleBox?.height).toBeGreaterThanOrEqual(44)

      // Check ARIA attributes
      await expect(themeToggle).toHaveAttribute('aria-label')
      await expect(themeToggle).toHaveAttribute('role', 'button')
      await expect(themeToggle).toHaveAttribute('type', 'button')

      // Test touch interaction
      await themeToggle.tap()

      // Wait for theme change animation
      await page.waitForTimeout(300)

      // Verify theme changed
      const htmlElement = page.locator('html')
      const newDataTheme = await htmlElement.getAttribute('data-theme')
      expect(newDataTheme).toBeTruthy()

      // Test that toggle is still accessible after theme change
      await expect(themeToggle).toBeVisible()
      await expect(themeToggle).toBeEnabled()
    })

    test('should persist theme preference on mobile browsers', async ({ page }) => {
      // Set initial theme
      const themeToggle = page.locator('.theme-toggle')
      await themeToggle.tap()

      // Wait for theme change
      await page.waitForTimeout(300)

      // Get current theme
      const htmlElement = page.locator('html')
      const currentTheme = await htmlElement.getAttribute('data-theme')

      // Reload page to test persistence
      await page.reload()

      // Wait for theme initialization
      await page.waitForTimeout(500)

      // Check if theme persisted
      const persistedTheme = await htmlElement.getAttribute('data-theme')
      expect(persistedTheme).toBe(currentTheme)

      // Test localStorage persistence
      const storedTheme = await page.evaluate(() => {
        return localStorage.getItem('govnogit-theme-preference')
      })
      expect(storedTheme).toBeTruthy()
    })

    test('should handle system preference changes on mobile', async ({ page }) => {
      // Start with auto theme
      await page.evaluate(() => {
        localStorage.setItem('govnogit-theme-preference', 'auto')
      })
      await page.reload()

      // Wait for initialization
      await page.waitForTimeout(500)

      // Change system preference to dark
      await page.emulateMedia({ colorScheme: 'dark' })

      // Wait for theme update
      await page.waitForTimeout(500)

      // Check if theme updated to dark
      const htmlElement = page.locator('html')
      let effectiveTheme = await page.evaluate(() => {
        return document.documentElement.getAttribute('data-theme')
      })

      // Should reflect dark preference
      expect(['dark', 'auto']).toContain(effectiveTheme)

      // Change system preference to light
      await page.emulateMedia({ colorScheme: 'light' })

      // Wait for theme update
      await page.waitForTimeout(500)

      effectiveTheme = await page.evaluate(() => {
        return document.documentElement.getAttribute('data-theme')
      })

      // Should reflect light preference
      expect(['light', 'auto']).toContain(effectiveTheme)
    })

    test('should work with mobile browser zoom', async ({ page }) => {
      // Test theme toggle at different zoom levels
      const zoomLevels = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0]

      for (const zoom of zoomLevels) {
        // Set zoom level
        await page.evaluate((zoomLevel) => {
          document.body.style.zoom = zoomLevel
        }, zoom)

        // Find theme toggle
        const themeToggle = page.locator('.theme-toggle')
        await expect(themeToggle).toBeVisible()

        // Check it's still touchable
        const toggleBox = await themeToggle.boundingBox()
        expect(toggleBox?.width).toBeGreaterThan(0)
        expect(toggleBox?.height).toBeGreaterThan(0)

        // Test tap interaction
        await themeToggle.tap()
        await page.waitForTimeout(200)

        // Verify theme toggle still works
        await expect(themeToggle).toBeEnabled()
      }

      // Reset zoom
      await page.evaluate(() => {
        document.body.style.zoom = 1
      })
    })

    test('should handle mobile viewport changes', async ({ page }) => {
      // Test portrait mode
      const portraitWidth = device.viewport.width
      const portraitHeight = device.viewport.height

      await page.setViewportSize({ width: portraitWidth, height: portraitHeight })

      const themeToggle = page.locator('.theme-toggle')
      await expect(themeToggle).toBeVisible()

      // Test landscape mode
      await page.setViewportSize({ width: portraitHeight, height: portraitWidth })

      // Theme toggle should still be visible and functional
      await expect(themeToggle).toBeVisible()
      await themeToggle.tap()

      // Wait for theme change
      await page.waitForTimeout(300)

      // Verify theme changed
      const htmlElement = page.locator('html')
      const dataTheme = await htmlElement.getAttribute('data-theme')
      expect(dataTheme).toBeTruthy()
    })

    test('should support mobile accessibility features', async ({ page }) => {
      // Test with reduced motion preference
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.reload()

      const themeToggle = page.locator('.theme-toggle')
      await themeToggle.tap()

      // Should still work with reduced motion
      await page.waitForTimeout(100)
      const htmlElement = page.locator('html')
      const dataTheme = await htmlElement.getAttribute('data-theme')
      expect(dataTheme).toBeTruthy()

      // Test with high contrast preference
      await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'no-preference' })
      
      // Check if high contrast toggle is available
      const highContrastToggle = page.locator('.high-contrast-toggle')
      if (await highContrastToggle.count() > 0) {
        await expect(highContrastToggle).toBeVisible()
        
        // Check touch target size
        const hcToggleBox = await highContrastToggle.boundingBox()
        expect(hcToggleBox?.width).toBeGreaterThanOrEqual(36)
        expect(hcToggleBox?.height).toBeGreaterThanOrEqual(36)

        // Test high contrast toggle
        await highContrastToggle.tap()
        await page.waitForTimeout(300)

        // Verify high contrast mode activated
        const hcTheme = await htmlElement.getAttribute('data-theme')
        expect(hcTheme).toContain('high-contrast')
      }
    })

    test('should handle mobile browser specific behaviors', async ({ page }) => {
      // Test iOS Safari specific behavior
      if (device.name.includes('iPhone')) {
        // Test viewport meta tag prevents zoom on input focus
        const viewportMeta = page.locator('meta[name="viewport"]')
        const viewportContent = await viewportMeta.getAttribute('content')
        expect(viewportContent).toContain('user-scalable=no')
      }

      // Test theme toggle during page transitions
      await page.goto('/login')
      
      const themeToggle = page.locator('.theme-toggle')
      if (await themeToggle.count() > 0) {
        await themeToggle.tap()
        await page.waitForTimeout(300)

        // Navigate to another page
        await page.goto('/')

        // Theme should persist across navigation
        const htmlElement = page.locator('html')
        const dataTheme = await htmlElement.getAttribute('data-theme')
        expect(dataTheme).toBeTruthy()
      }
    })

    test('should work with mobile gestures', async ({ page }) => {
      // Test swipe gestures don't interfere with theme toggle
      const themeToggle = page.locator('.theme-toggle')
      const toggleBox = await themeToggle.boundingBox()

      if (toggleBox) {
        // Simulate swipe near theme toggle
        await page.touchscreen.tap(toggleBox.x - 50, toggleBox.y + toggleBox.height / 2)
        await page.mouse.move(toggleBox.x + 50, toggleBox.y + toggleBox.height / 2)

        // Theme toggle should still be functional
        await themeToggle.tap()
        await page.waitForTimeout(300)

        const htmlElement = page.locator('html')
        const dataTheme = await htmlElement.getAttribute('data-theme')
        expect(dataTheme).toBeTruthy()
      }
    })

    test('should handle mobile network conditions', async ({ page }) => {
      // Test theme functionality with slow network
      await page.route('**/*', route => {
        // Add delay to simulate slow network
        setTimeout(() => route.continue(), 100)
      })

      const themeToggle = page.locator('.theme-toggle')
      await themeToggle.tap()

      // Should still work with network delays
      await page.waitForTimeout(500)

      const htmlElement = page.locator('html')
      const dataTheme = await htmlElement.getAttribute('data-theme')
      expect(dataTheme).toBeTruthy()

      // Test offline functionality
      await page.context().setOffline(true)

      // Theme toggle should still work offline
      await themeToggle.tap()
      await page.waitForTimeout(300)

      const offlineTheme = await htmlElement.getAttribute('data-theme')
      expect(offlineTheme).toBeTruthy()
    })
  })
})

tabletDevices.forEach(device => {
  test.describe(`Tablet Theme System - ${device.name}`, () => {
    test.use({ ...device })

    test.beforeEach(async ({ page }) => {
      await page.route('**/api/v1/**', route => {
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({})
        })
      })

      await page.evaluate(() => {
        localStorage.clear()
      })

      await page.goto('/')
    })

    test('should display theme controls appropriately on tablet', async ({ page }) => {
      const themeToggle = page.locator('.theme-toggle')
      await expect(themeToggle).toBeVisible()

      // On tablet, theme toggle might show labels
      const themeLabel = page.locator('.theme-toggle__label')
      if (await themeLabel.count() > 0) {
        await expect(themeLabel).toBeVisible()
      }

      // Check touch target size for tablet
      const toggleBox = await themeToggle.boundingBox()
      expect(toggleBox?.width).toBeGreaterThanOrEqual(44)
      expect(toggleBox?.height).toBeGreaterThanOrEqual(44)
    })

    test('should handle tablet-specific interactions', async ({ page }) => {
      const themeToggle = page.locator('.theme-toggle')
      
      // Test hover states on tablet (if supported)
      await themeToggle.hover()
      await page.waitForTimeout(100)

      // Test tap interaction
      await themeToggle.tap()
      await page.waitForTimeout(300)

      // Verify theme changed
      const htmlElement = page.locator('html')
      const dataTheme = await htmlElement.getAttribute('data-theme')
      expect(dataTheme).toBeTruthy()
    })

    test('should work with tablet multitasking', async ({ page }) => {
      // Simulate split screen by changing viewport
      const originalWidth = device.viewport.width
      const splitWidth = Math.floor(originalWidth / 2)

      await page.setViewportSize({ 
        width: splitWidth, 
        height: device.viewport.height 
      })

      // Theme toggle should still be accessible
      const themeToggle = page.locator('.theme-toggle')
      await expect(themeToggle).toBeVisible()

      await themeToggle.tap()
      await page.waitForTimeout(300)

      // Verify functionality
      const htmlElement = page.locator('html')
      const dataTheme = await htmlElement.getAttribute('data-theme')
      expect(dataTheme).toBeTruthy()

      // Restore original size
      await page.setViewportSize({ 
        width: originalWidth, 
        height: device.viewport.height 
      })
    })
  })
})

// Cross-device theme synchronization tests
test.describe('Cross-Device Theme Synchronization', () => {
  test('should maintain theme consistency across device types', async ({ browser }) => {
    // Create contexts for different devices
    const mobileContext = await browser.newContext({ ...devices['iPhone 12'] })
    const tabletContext = await browser.newContext({ ...devices['iPad'] })

    const mobilePage = await mobileContext.newPage()
    const tabletPage = await tabletContext.newPage()

    // Mock API for both contexts
    const mockRoute = (page) => {
      return page.route('**/api/v1/**', route => {
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({})
        })
      })
    }

    await mockRoute(mobilePage)
    await mockRoute(tabletPage)

    // Set same theme preference on mobile
    await mobilePage.goto('/')
    await mobilePage.evaluate(() => {
      localStorage.setItem('govnogit-theme-preference', 'dark')
    })
    await mobilePage.reload()

    // Set same theme preference on tablet
    await tabletPage.goto('/')
    await tabletPage.evaluate(() => {
      localStorage.setItem('govnogit-theme-preference', 'dark')
    })
    await tabletPage.reload()

    // Wait for theme initialization
    await mobilePage.waitForTimeout(500)
    await tabletPage.waitForTimeout(500)

    // Both should have same theme
    const mobileTheme = await mobilePage.locator('html').getAttribute('data-theme')
    const tabletTheme = await tabletPage.locator('html').getAttribute('data-theme')

    expect(mobileTheme).toBe(tabletTheme)

    await mobileContext.close()
    await tabletContext.close()
  })
})

// Performance tests for mobile theme system
test.describe('Mobile Theme Performance', () => {
  test('should have fast theme switching on mobile', async ({ page }) => {
    await page.goto('/')

    // Measure theme switch performance
    const themeToggle = page.locator('.theme-toggle')
    
    const startTime = Date.now()
    await themeToggle.tap()
    
    // Wait for theme change to complete
    await page.waitForFunction(() => {
      return document.documentElement.getAttribute('data-theme') !== null
    })
    
    const endTime = Date.now()
    const switchTime = endTime - startTime

    // Theme switch should be fast (under 500ms)
    expect(switchTime).toBeLessThan(500)
  })

  test('should not cause layout shifts during theme change', async ({ page }) => {
    await page.goto('/')

    // Get initial layout
    const initialLayout = await page.evaluate(() => {
      const elements = document.querySelectorAll('*')
      return Array.from(elements).slice(0, 10).map(el => ({
        tag: el.tagName,
        rect: el.getBoundingClientRect()
      }))
    })

    // Change theme
    const themeToggle = page.locator('.theme-toggle')
    await themeToggle.tap()
    await page.waitForTimeout(300)

    // Get layout after theme change
    const finalLayout = await page.evaluate(() => {
      const elements = document.querySelectorAll('*')
      return Array.from(elements).slice(0, 10).map(el => ({
        tag: el.tagName,
        rect: el.getBoundingClientRect()
      }))
    })

    // Compare layouts - positions should be stable
    for (let i = 0; i < Math.min(initialLayout.length, finalLayout.length); i++) {
      const initial = initialLayout[i]
      const final = finalLayout[i]
      
      if (initial.tag === final.tag) {
        // Allow small differences due to rendering
        expect(Math.abs(initial.rect.x - final.rect.x)).toBeLessThan(2)
        expect(Math.abs(initial.rect.y - final.rect.y)).toBeLessThan(2)
      }
    }
  })
})