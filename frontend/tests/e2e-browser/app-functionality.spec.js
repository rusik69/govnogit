const { test, expect } = require('@playwright/test');

test.describe('Frontend Application Functionality', () => {
  test.beforeEach(async ({ page }) => {
    // Set up any common test data or state
    await page.goto('/');
  });

  test('should load the homepage without errors', async ({ page }) => {
    // Check that the page loads
    await expect(page).toHaveTitle(/Govnogit/);
    
    // Check for no JavaScript errors
    const errors = [];
    page.on('pageerror', error => errors.push(error));
    
    await page.waitForLoadState('networkidle');
    expect(errors).toHaveLength(0);
  });

  test('should display navigation elements', async ({ page }) => {
    // Wait for the page to load
    await page.waitForLoadState('networkidle');
    
    // Check for main navigation elements
    const navigation = page.locator('nav, .navigation, .navbar, .header-nav');
    if (await navigation.count() > 0) {
      await expect(navigation.first()).toBeVisible();
    }
    
    // Check for common navigation links
    const possibleNavLinks = [
      'Dashboard',
      'Repositories', 
      'Profile',
      'Login',
      'Home'
    ];
    
    let foundNavLinks = 0;
    for (const linkText of possibleNavLinks) {
      const link = page.getByRole('link', { name: linkText });
      if (await link.count() > 0) {
        foundNavLinks++;
      }
    }
    
    // Expect at least one navigation link to be present
    expect(foundNavLinks).toBeGreaterThan(0);
  });

  test('should handle routing correctly', async ({ page }) => {
    await page.waitForLoadState('networkidle');
    
    // Test navigation to different routes
    const routes = ['/dashboard', '/repositories', '/profile'];
    
    for (const route of routes) {
      await page.goto(route);
      
      // Check that we don't get a 404 or error page
      const errorIndicators = [
        'Page not found',
        '404',
        'Error',
        'Something went wrong'
      ];
      
      let hasError = false;
      for (const indicator of errorIndicators) {
        const errorElement = page.getByText(indicator, { exact: false });
        if (await errorElement.count() > 0) {
          hasError = true;
          break;
        }
      }
      
      // If we get an error, it might be due to authentication
      // Check if we're redirected to login instead
      if (hasError) {
        const currentUrl = page.url();
        const isLoginPage = currentUrl.includes('/login') || 
                           currentUrl.includes('/auth') ||
                           await page.getByText('Login', { exact: false }).count() > 0;
        
        // Either no error or redirected to login (which is acceptable)
        expect(hasError && !isLoginPage).toBeFalsy();
      }
    }
  });

  test('should load CSS and styling correctly', async ({ page }) => {
    await page.waitForLoadState('networkidle');
    
    // Check that CSS is loaded by verifying styled elements
    const body = page.locator('body');
    await expect(body).toBeVisible();
    
    // Check for basic styling (fonts, colors, etc.)
    const computedStyle = await body.evaluate(el => {
      const style = window.getComputedStyle(el);
      return {
        fontFamily: style.fontFamily,
        backgroundColor: style.backgroundColor,
        color: style.color
      };
    });
    
    // Verify that styles are applied (not default browser styles)
    expect(computedStyle.fontFamily).not.toBe('');
    expect(computedStyle.fontFamily).not.toBe('Times'); // Default serif
  });

  test('should handle JavaScript interactions', async ({ page }) => {
    await page.waitForLoadState('networkidle');
    
    // Look for interactive elements
    const buttons = page.locator('button');
    const buttonCount = await buttons.count();
    
    if (buttonCount > 0) {
      // Test clicking the first button
      const firstButton = buttons.first();
      await expect(firstButton).toBeVisible();
      
      // Check if button is clickable
      await expect(firstButton).toBeEnabled();
      
      // Click and verify no JavaScript errors
      const errors = [];
      page.on('pageerror', error => errors.push(error));
      
      await firstButton.click();
      
      // Wait a moment for any async operations
      await page.waitForTimeout(1000);
      
      expect(errors).toHaveLength(0);
    }
  });

  test('should be responsive on mobile devices', async ({ page }) => {
    // Test mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    // Check that content is visible and not cut off
    const body = page.locator('body');
    const bodyBox = await body.boundingBox();
    
    expect(bodyBox.width).toBeLessThanOrEqual(375);
    
    // Check for mobile-friendly navigation (hamburger menu, etc.)
    const mobileNavIndicators = [
      '.hamburger',
      '.menu-toggle',
      '.mobile-menu',
      '[aria-label*="menu"]'
    ];
    
    let hasMobileNav = false;
    for (const selector of mobileNavIndicators) {
      if (await page.locator(selector).count() > 0) {
        hasMobileNav = true;
        break;
      }
    }
    
    // Either has mobile nav or content adapts well to mobile
    const hasOverflow = await page.evaluate(() => {
      return document.body.scrollWidth > window.innerWidth;
    });
    
    // Acceptable if either has mobile nav or no horizontal overflow
    expect(hasMobileNav || !hasOverflow).toBeTruthy();
  });

  test('should handle form interactions', async ({ page }) => {
    await page.waitForLoadState('networkidle');
    
    // Look for forms on the page
    const forms = page.locator('form');
    const formCount = await forms.count();
    
    if (formCount > 0) {
      const firstForm = forms.first();
      
      // Look for input fields
      const inputs = firstForm.locator('input[type="text"], input[type="email"], input[type="password"], textarea');
      const inputCount = await inputs.count();
      
      if (inputCount > 0) {
        const firstInput = inputs.first();
        
        // Test typing in the input
        await firstInput.click();
        await firstInput.fill('test input');
        
        const value = await firstInput.inputValue();
        expect(value).toBe('test input');
      }
    }
  });

  test('should load without console errors', async ({ page }) => {
    const consoleErrors = [];
    const jsErrors = [];
    
    // Capture console errors
    page.on('console', msg => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    
    // Capture JavaScript errors
    page.on('pageerror', error => {
      jsErrors.push(error.message);
    });
    
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    // Filter out known acceptable errors
    const acceptableErrors = [
      'favicon.ico',
      'manifest.json',
      'service-worker',
      'sw.js'
    ];
    
    const filteredConsoleErrors = consoleErrors.filter(error => 
      !acceptableErrors.some(acceptable => error.includes(acceptable))
    );
    
    const filteredJsErrors = jsErrors.filter(error => 
      !acceptableErrors.some(acceptable => error.includes(acceptable))
    );
    
    // Report errors for debugging
    if (filteredConsoleErrors.length > 0) {
      console.log('Console errors found:', filteredConsoleErrors);
    }
    if (filteredJsErrors.length > 0) {
      console.log('JavaScript errors found:', filteredJsErrors);
    }
    
    expect(filteredConsoleErrors).toHaveLength(0);
    expect(filteredJsErrors).toHaveLength(0);
  });

  test('should handle network requests properly', async ({ page }) => {
    const failedRequests = [];
    
    // Monitor network requests
    page.on('response', response => {
      if (response.status() >= 400 && response.status() < 600) {
        // Only track actual API failures, not expected 404s for assets
        const url = response.url();
        if (!url.includes('favicon') && !url.includes('manifest') && !url.includes('.map')) {
          failedRequests.push({
            url: response.url(),
            status: response.status()
          });
        }
      }
    });
    
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    // Navigate to a few pages to test API calls
    const testRoutes = ['/dashboard', '/repositories'];
    
    for (const route of testRoutes) {
      try {
        await page.goto(route);
        await page.waitForLoadState('networkidle');
      } catch (error) {
        // Route might require authentication, which is acceptable
        console.log(`Route ${route} might require authentication:`, error.message);
      }
    }
    
    // Report failed requests for debugging
    if (failedRequests.length > 0) {
      console.log('Failed network requests:', failedRequests);
    }
    
    // Allow some failed requests (like auth-protected endpoints)
    // but ensure we don't have too many failures
    expect(failedRequests.length).toBeLessThan(10);
  });

  test('should have proper accessibility features', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    // Check for basic accessibility features
    const hasMainLandmark = await page.locator('main, [role="main"]').count() > 0;
    const hasHeadings = await page.locator('h1, h2, h3, h4, h5, h6').count() > 0;
    const hasSkipLink = await page.locator('a[href="#main"], a[href="#content"]').count() > 0;
    
    // At least one of these should be present for basic accessibility
    expect(hasMainLandmark || hasHeadings).toBeTruthy();
    
    // Check that interactive elements have proper labels
    const buttons = page.locator('button');
    const buttonCount = await buttons.count();
    
    if (buttonCount > 0) {
      for (let i = 0; i < Math.min(buttonCount, 5); i++) {
        const button = buttons.nth(i);
        const hasText = await button.textContent();
        const hasAriaLabel = await button.getAttribute('aria-label');
        const hasTitle = await button.getAttribute('title');
        
        // Button should have some form of accessible label
        expect(hasText || hasAriaLabel || hasTitle).toBeTruthy();
      }
    }
  });
});