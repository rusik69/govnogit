const { test, expect } = require('@playwright/test');

test.describe('Repositories Page Functionality', () => {
  test.beforeEach(async ({ page }) => {
    // Set up error tracking
    page.on('pageerror', error => {
      console.error('Page error:', error);
    });
    
    page.on('console', msg => {
      if (msg.type() === 'error') {
        console.error('Console error:', msg.text());
      }
    });
  });

  test('should load repositories page without component errors', async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error));
    
    // Navigate to repositories page
    await page.goto('/repositories');
    
    // Wait for the page to load completely
    await page.waitForLoadState('networkidle');
    
    // Check that we don't get the "Component load failed" error
    const componentError = page.getByText('Component load failed');
    await expect(componentError).not.toBeVisible();
    
    // Check that we don't get generic error messages
    const genericErrors = [
      'Something went wrong',
      'An error occurred',
      'Failed to load',
      'Page not found'
    ];
    
    for (const errorText of genericErrors) {
      const errorElement = page.getByText(errorText, { exact: false });
      if (await errorElement.count() > 0) {
        // If we find an error, check if it's an authentication redirect
        const isAuthRedirect = page.url().includes('/login') || 
                              await page.getByText('Login', { exact: false }).count() > 0;
        
        if (!isAuthRedirect) {
          throw new Error(`Found error message: ${errorText}`);
        }
      }
    }
    
    // Verify no JavaScript errors occurred
    expect(errors).toHaveLength(0);
  });

  test('should display repositories page content or redirect to login', async ({ page }) => {
    await page.goto('/repositories');
    await page.waitForLoadState('networkidle');
    
    const currentUrl = page.url();
    
    if (currentUrl.includes('/login') || currentUrl.includes('/auth')) {
      // Redirected to login - this is acceptable
      const loginElements = [
        page.getByText('Login', { exact: false }),
        page.getByText('Sign in', { exact: false }),
        page.locator('input[type="email"], input[type="username"]'),
        page.locator('input[type="password"]')
      ];
      
      let hasLoginElement = false;
      for (const element of loginElements) {
        if (await element.count() > 0) {
          hasLoginElement = true;
          break;
        }
      }
      
      expect(hasLoginElement).toBeTruthy();
    } else {
      // Should show repositories content
      const repositoriesElements = [
        page.getByText('Repositories', { exact: false }),
        page.getByText('New Repository', { exact: false }),
        page.getByText('Create Repository', { exact: false }),
        page.locator('.repositories, .repository-list, .repo-list')
      ];
      
      let hasRepositoriesElement = false;
      for (const element of repositoriesElements) {
        if (await element.count() > 0) {
          hasRepositoriesElement = true;
          break;
        }
      }
      
      expect(hasRepositoriesElement).toBeTruthy();
    }
  });

  test('should handle create repository button interaction', async ({ page }) => {
    await page.goto('/repositories');
    await page.waitForLoadState('networkidle');
    
    // Look for create repository button
    const createButtons = [
      page.getByRole('button', { name: /new repository/i }),
      page.getByRole('button', { name: /create repository/i }),
      page.getByText('New Repository'),
      page.getByText('Create Repository'),
      page.locator('button:has-text("New Repository")'),
      page.locator('button:has-text("Create Repository")')
    ];
    
    let createButton = null;
    for (const button of createButtons) {
      if (await button.count() > 0 && await button.isVisible()) {
        createButton = button.first();
        break;
      }
    }
    
    if (createButton) {
      // Test that the button is clickable
      await expect(createButton).toBeEnabled();
      
      // Click the button
      const errors = [];
      page.on('pageerror', error => errors.push(error));
      
      await createButton.click();
      
      // Wait for any modal or form to appear
      await page.waitForTimeout(1000);
      
      // Check for modal or form
      const modalElements = [
        page.locator('.modal'),
        page.locator('[role="dialog"]'),
        page.locator('.repository-form'),
        page.getByText('Create New Repository'),
        page.getByText('Repository Name')
      ];
      
      let hasModal = false;
      for (const element of modalElements) {
        if (await element.count() > 0 && await element.isVisible()) {
          hasModal = true;
          break;
        }
      }
      
      // Either modal appears or no JavaScript errors
      expect(hasModal || errors.length === 0).toBeTruthy();
      
      if (errors.length > 0) {
        console.log('Errors after clicking create button:', errors.map(e => e.message));
      }
    } else {
      // If no create button found, might be due to authentication
      const isAuthPage = page.url().includes('/login') || 
                        await page.getByText('Login', { exact: false }).count() > 0;
      
      if (!isAuthPage) {
        console.log('No create repository button found on repositories page');
      }
    }
  });

  test('should load repository service and handle API calls', async ({ page }) => {
    const apiCalls = [];
    const apiErrors = [];
    
    // Monitor API calls
    page.on('response', response => {
      const url = response.url();
      if (url.includes('/api/') || url.includes('/repositories')) {
        apiCalls.push({
          url: response.url(),
          status: response.status(),
          method: response.request().method()
        });
        
        if (response.status() >= 400) {
          apiErrors.push({
            url: response.url(),
            status: response.status()
          });
        }
      }
    });
    
    await page.goto('/repositories');
    await page.waitForLoadState('networkidle');
    
    // Wait for potential API calls
    await page.waitForTimeout(2000);
    
    console.log('API calls made:', apiCalls);
    
    if (apiErrors.length > 0) {
      console.log('API errors:', apiErrors);
      
      // Check if errors are authentication-related (which is acceptable)
      const authErrors = apiErrors.filter(error => 
        error.status === 401 || error.status === 403
      );
      
      const otherErrors = apiErrors.filter(error => 
        error.status !== 401 && error.status !== 403
      );
      
      // Only fail if there are non-auth errors
      expect(otherErrors).toHaveLength(0);
    }
  });

  test('should handle repository list display', async ({ page }) => {
    await page.goto('/repositories');
    await page.waitForLoadState('networkidle');
    
    // Wait for content to load
    await page.waitForTimeout(2000);
    
    // Check for repository list or empty state
    const contentElements = [
      page.locator('.repository-list'),
      page.locator('.repo-list'),
      page.locator('.repository-card'),
      page.getByText('No repositories'),
      page.getByText('Create your first repository'),
      page.getByText('Loading repositories'),
      page.locator('.loading-state'),
      page.locator('.empty-state')
    ];
    
    let hasContent = false;
    for (const element of contentElements) {
      if (await element.count() > 0) {
        hasContent = true;
        break;
      }
    }
    
    // Should have some content (list, empty state, or loading)
    // unless redirected to login
    const isAuthPage = page.url().includes('/login');
    
    if (!isAuthPage) {
      expect(hasContent).toBeTruthy();
    }
  });

  test('should handle search and filter functionality', async ({ page }) => {
    await page.goto('/repositories');
    await page.waitForLoadState('networkidle');
    
    // Look for search input
    const searchInputs = [
      page.locator('input[placeholder*="search" i]'),
      page.locator('input[placeholder*="repository" i]'),
      page.locator('.search-input input'),
      page.locator('input[type="search"]')
    ];
    
    let searchInput = null;
    for (const input of searchInputs) {
      if (await input.count() > 0 && await input.isVisible()) {
        searchInput = input.first();
        break;
      }
    }
    
    if (searchInput) {
      // Test search functionality
      await searchInput.fill('test');
      
      // Wait for search to process
      await page.waitForTimeout(1000);
      
      const value = await searchInput.inputValue();
      expect(value).toBe('test');
    }
    
    // Look for filter dropdowns
    const filterSelects = page.locator('select');
    const selectCount = await filterSelects.count();
    
    if (selectCount > 0) {
      // Test first filter
      const firstSelect = filterSelects.first();
      if (await firstSelect.isVisible()) {
        const options = await firstSelect.locator('option').count();
        expect(options).toBeGreaterThan(0);
      }
    }
  });

  test('should be accessible with keyboard navigation', async ({ page }) => {
    await page.goto('/repositories');
    await page.waitForLoadState('networkidle');
    
    // Test tab navigation
    await page.keyboard.press('Tab');
    
    // Check that focus is visible
    const focusedElement = await page.evaluate(() => document.activeElement.tagName);
    expect(focusedElement).toBeTruthy();
    
    // Test that we can navigate through interactive elements
    let tabCount = 0;
    const maxTabs = 10;
    
    while (tabCount < maxTabs) {
      await page.keyboard.press('Tab');
      tabCount++;
      
      const activeElement = await page.evaluate(() => {
        const el = document.activeElement;
        return {
          tagName: el.tagName,
          type: el.type,
          role: el.getAttribute('role')
        };
      });
      
      // Should be able to focus on interactive elements
      const interactiveElements = ['BUTTON', 'INPUT', 'SELECT', 'A', 'TEXTAREA'];
      if (interactiveElements.includes(activeElement.tagName)) {
        // Found focusable element
        break;
      }
    }
    
    // Should have found at least one focusable element
    expect(tabCount).toBeLessThan(maxTabs);
  });
});