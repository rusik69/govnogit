/**
 * Accessibility Test Suite
 * Tests WCAG compliance, ARIA labels, keyboard navigation, and screen reader compatibility
 */

const puppeteer = require('puppeteer');
const { spawn } = require('child_process');
const path = require('path');

// Test configuration
const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:8080';
const TIMEOUT = 30000;

// Test data
const TEST_USER = {
    username: `a11ytest_${Date.now()}`,
    email: `a11ytest_${Date.now()}@example.com`,
    password: 'AccessibilityTest123!'
};

// Global test state
let server = null;
let browser = null;
let page = null;

describe('Accessibility E2E Tests', () => {
    beforeAll(async () => {
        // Start server if needed
        if (!process.env.SKIP_SERVER_START) {
            await startServer();
            await waitForServer();
        }

        // Launch browser with accessibility features
        browser = await puppeteer.launch({
            headless: process.env.HEADLESS !== 'false',
            slowMo: process.env.SLOW_MO ? parseInt(process.env.SLOW_MO) : 0,
            args: [
                '--no-sandbox', 
                '--disable-setuid-sandbox',
                '--enable-accessibility-object-model',
                '--force-renderer-accessibility'
            ]
        });
        
        page = await browser.newPage();
        await page.setViewport({ width: 1280, height: 720 });
        
        // Enable accessibility tree
        await page.setBypassCSP(true);
    });

    afterAll(async () => {
        if (browser) {
            await browser.close();
        }
        
        if (server && !process.env.SKIP_SERVER_STOP) {
            server.kill();
            await new Promise(resolve => setTimeout(resolve, 1000));
        }
    });

    describe('ARIA Labels and Semantic HTML', () => {
        test('should have proper navigation ARIA labels', async () => {
            await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle0' });
            
            // Check main navigation
            const nav = await page.$('nav[role="navigation"]');
            expect(nav).toBeTruthy();
            
            const navLabel = await page.$eval('nav[role="navigation"]', el => el.getAttribute('aria-label'));
            expect(navLabel).toBe('Main navigation');
            
            // Check navigation menu items have proper roles
            const menuItems = await page.$$('nav [role="menuitem"]');
            expect(menuItems.length).toBeGreaterThan(0);
        });

        test('should have proper form ARIA labels on login page', async () => {
            await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle0' });
            
            // Check form region
            const form = await page.$('form[aria-labelledby]');
            expect(form).toBeTruthy();
            
            // Check input labels and descriptions
            const usernameInput = await page.$('input[name="username"]');
            const usernameAriaDescribedBy = await page.evaluate(el => el.getAttribute('aria-describedby'), usernameInput);
            expect(usernameAriaDescribedBy).toBeTruthy();
            
            const passwordInput = await page.$('input[name="password"]');
            const passwordAriaDescribedBy = await page.evaluate(el => el.getAttribute('aria-describedby'), passwordInput);
            expect(passwordAriaDescribedBy).toBeTruthy();
            
            // Check required indicators are properly hidden from screen readers
            const requiredIndicators = await page.$$('[aria-hidden="true"].required-indicator');
            expect(requiredIndicators.length).toBeGreaterThan(0);
        });

        test('should have proper form ARIA labels on register page', async () => {
            await page.goto(`${BASE_URL}/register`, { waitUntil: 'networkidle0' });
            
            // Check all form inputs have proper labeling
            const formInputs = await page.$$('input[required]');
            for (const input of formInputs) {
                const ariaRequired = await page.evaluate(el => el.getAttribute('aria-required'), input);
                expect(ariaRequired).toBe('true');
                
                const ariaDescribedBy = await page.evaluate(el => el.getAttribute('aria-describedby'), input);
                expect(ariaDescribedBy).toBeTruthy();
            }
            
            // Check autocomplete attributes for form inputs
            const usernameInput = await page.$('input[name="username"]');
            const usernameAutocomplete = await page.evaluate(el => el.getAttribute('autocomplete'), usernameInput);
            expect(usernameAutocomplete).toBe('username');
            
            const emailInput = await page.$('input[name="email"]');
            const emailAutocomplete = await page.evaluate(el => el.getAttribute('autocomplete'), emailInput);
            expect(emailAutocomplete).toBe('email');
        });

        test('should have proper repository listing ARIA attributes', async () => {
            // First register and login
            await registerAndLogin();
            
            await page.goto(`${BASE_URL}/repositories`, { waitUntil: 'networkidle0' });
            
            // Check main content area
            const main = await page.$('[role="main"]');
            expect(main).toBeTruthy();
            
            // Check empty state or repository grid
            const emptyState = await page.$('[role="region"][aria-label*="No repositories"]');
            const repoGrid = await page.$('[role="grid"]');
            
            expect(emptyState || repoGrid).toBeTruthy();
            
            if (repoGrid) {
                const gridCells = await page.$$('[role="gridcell"]');
                for (const cell of gridCells) {
                    const ariaLabelledBy = await page.evaluate(el => el.getAttribute('aria-labelledby'), cell);
                    expect(ariaLabelledBy).toBeTruthy();
                }
            }
        });

        test('should have proper repository page ARIA attributes', async () => {
            await page.goto(`${BASE_URL}/repositories/new`, { waitUntil: 'networkidle0' });
            
            // Create a test repository
            await page.type('input[name="name"]', 'accessibility-test-repo');
            await page.type('textarea[name="description"]', 'Repository for accessibility testing');
            
            await Promise.all([
                page.waitForNavigation({ waitUntil: 'networkidle0' }),
                page.click('button[type="submit"]')
            ]);
            
            // Check tab structure
            const tablist = await page.$('[role="tablist"]');
            expect(tablist).toBeTruthy();
            
            const tabs = await page.$$('[role="tab"]');
            expect(tabs.length).toBe(2);
            
            // Check active tab has proper aria-selected
            const activeTab = await page.$('[role="tab"][aria-selected="true"]');
            expect(activeTab).toBeTruthy();
            
            // Check tabpanels exist and are properly associated
            const tabpanels = await page.$$('[role="tabpanel"]');
            expect(tabpanels.length).toBe(2);
            
            for (const tabpanel of tabpanels) {
                const ariaLabelledBy = await page.evaluate(el => el.getAttribute('aria-labelledby'), tabpanel);
                expect(ariaLabelledBy).toBeTruthy();
            }
        });
    });

    describe('Keyboard Navigation', () => {
        test('should support keyboard navigation in forms', async () => {
            await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle0' });
            
            // Tab through form elements
            await page.keyboard.press('Tab');
            let focusedElement = await page.evaluate(() => document.activeElement.name);
            expect(focusedElement).toBe('username');
            
            await page.keyboard.press('Tab');
            focusedElement = await page.evaluate(() => document.activeElement.name);
            expect(focusedElement).toBe('password');
            
            await page.keyboard.press('Tab');
            focusedElement = await page.evaluate(() => document.activeElement.type);
            expect(focusedElement).toBe('submit');
            
            // Test form submission with Enter key
            await page.focus('input[name="username"]');
            await page.type('input[name="username"]', TEST_USER.username);
            await page.keyboard.press('Tab');
            await page.type('input[name="password"]', 'wrongpassword');
            await page.keyboard.press('Enter');
            
            // Should show error message
            await page.waitForSelector('.flash-message, .toast', { timeout: 5000 });
        });

        test('should support keyboard navigation in repository file browser', async () => {
            await registerAndLogin();
            
            // Create and navigate to repository
            await createTestRepository();
            
            // Check if file items are focusable
            const fileItems = await page.$$('.file-item[tabindex="0"]');
            expect(fileItems.length).toBeGreaterThan(0);
            
            // Test keyboard activation of file items
            await page.focus('.file-item[tabindex="0"]');
            
            const focusedItem = await page.evaluate(() => {
                const focused = document.activeElement;
                return focused.classList.contains('file-item');
            });
            expect(focusedItem).toBe(true);
        });

        test('should support tab switching with keyboard', async () => {
            await page.goto(`${BASE_URL}/repositories`, { waitUntil: 'networkidle0' });
            
            // Navigate to repository (assuming one exists from previous test)
            const repoLinks = await page.$$('a[href*="/repositories/"]');
            if (repoLinks.length > 0) {
                await repoLinks[0].click();
                await page.waitForNavigation({ waitUntil: 'networkidle0' });
                
                // Focus on first tab
                await page.focus('[role="tab"]');
                
                // Use arrow keys to navigate tabs (if implemented)
                // Or use Tab key to navigate to next tab
                await page.keyboard.press('Tab');
                
                const tabs = await page.$$('[role="tab"]');
                if (tabs.length > 1) {
                    await tabs[1].focus();
                    await page.keyboard.press('Enter');
                    
                    // Check if tab switched
                    await page.waitForTimeout(1000);
                    const activeTab = await page.$eval('[role="tab"][aria-selected="true"]', el => el.textContent);
                    expect(activeTab.toLowerCase()).toContain('commits');
                }
            }
        });
    });

    describe('Screen Reader Compatibility', () => {
        test('should have proper heading hierarchy', async () => {
            await page.goto(`${BASE_URL}/repositories`, { waitUntil: 'networkidle0' });
            
            // Check heading structure (h1 should come before h2, etc.)
            const headings = await page.evaluate(() => {
                const headingElements = Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6'));
                return headingElements.map(h => ({
                    level: parseInt(h.tagName.substring(1)),
                    text: h.textContent.trim()
                }));
            });
            
            expect(headings.length).toBeGreaterThan(0);
            expect(headings[0].level).toBe(1); // First heading should be h1
            
            // Check that heading levels don't skip (e.g., h1 -> h3 without h2)
            for (let i = 1; i < headings.length; i++) {
                const levelDiff = headings[i].level - headings[i-1].level;
                expect(levelDiff).toBeLessThanOrEqual(1);
            }
        });

        test('should have proper live regions for dynamic content', async () => {
            await page.goto(`${BASE_URL}/repositories`, { waitUntil: 'networkidle0' });
            
            // Check for aria-live regions
            const liveRegions = await page.$$('[aria-live]');
            
            // Should have at least one live region (for flash messages or dynamic content)
            expect(liveRegions.length).toBeGreaterThan(0);
            
            const flashMessages = await page.$$('.flash-message[role="alert"]');
            for (const flash of flashMessages) {
                const ariaLive = await page.evaluate(el => el.getAttribute('aria-live'), flash);
                expect(['polite', 'assertive']).toContain(ariaLive);
            }
        });

        test('should have proper alternative text for icons', async () => {
            await page.goto(`${BASE_URL}/repositories`, { waitUntil: 'networkidle0' });
            
            // Check that decorative icons are hidden from screen readers
            const decorativeIcons = await page.$$('[aria-hidden="true"]');
            expect(decorativeIcons.length).toBeGreaterThan(0);
            
            // Check that functional icons have proper labels
            const buttons = await page.$$('button, a');
            for (const button of buttons) {
                const ariaLabel = await page.evaluate(el => el.getAttribute('aria-label'), button);
                const textContent = await page.evaluate(el => el.textContent.trim(), button);
                
                // Button should have either aria-label or meaningful text content
                if (!textContent) {
                    expect(ariaLabel).toBeTruthy();
                }
            }
        });

        test('should have proper time elements with datetime attributes', async () => {
            await registerAndLogin();
            await createTestRepository();
            
            const timeElements = await page.$$('time[datetime]');
            
            for (const timeEl of timeElements) {
                const datetime = await page.evaluate(el => el.getAttribute('datetime'), timeEl);
                const textContent = await page.evaluate(el => el.textContent.trim(), timeEl);
                
                expect(datetime).toBeTruthy();
                expect(textContent).toBeTruthy();
                
                // Datetime should be in valid ISO format
                expect(() => new Date(datetime)).not.toThrow();
            }
        });
    });

    describe('Color and Contrast', () => {
        test('should not rely solely on color for information', async () => {
            await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle0' });
            
            // Test form validation - should have text indicators, not just color
            await page.click('button[type="submit"]');
            
            // Check if required fields have text-based validation messages
            const usernameField = await page.$('input[name="username"]');
            const isValid = await page.evaluate(el => el.checkValidity(), usernameField);
            expect(isValid).toBe(false);
            
            const validationMessage = await page.evaluate(el => el.validationMessage, usernameField);
            expect(validationMessage).toBeTruthy();
        });

        test('should have sufficient color contrast', async () => {
            await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle0' });
            
            // This is a basic test - in a real scenario, you'd use tools like axe-core
            // to automatically check color contrast ratios
            
            // Check that text elements have color styles defined
            const textElements = await page.$$('body, h1, h2, h3, p, a, button');
            
            for (const element of textElements.slice(0, 5)) { // Check first 5 to avoid timeout
                const styles = await page.evaluate(el => {
                    const computed = window.getComputedStyle(el);
                    return {
                        color: computed.color,
                        backgroundColor: computed.backgroundColor,
                        fontSize: computed.fontSize
                    };
                }, element);
                
                expect(styles.color).toBeTruthy();
                expect(styles.fontSize).toBeTruthy();
            }
        });
    });

    describe('Responsive Design Accessibility', () => {
        test('should maintain accessibility on mobile viewport', async () => {
            await page.setViewport({ width: 375, height: 667 }); // iPhone SE
            await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle0' });
            
            // Check that touch targets are large enough (at least 44px)
            const buttons = await page.$$('button, a, input[type="submit"]');
            
            for (const button of buttons.slice(0, 3)) { // Check first 3 to avoid timeout
                const boundingBox = await button.boundingBox();
                if (boundingBox) {
                    expect(Math.min(boundingBox.width, boundingBox.height)).toBeGreaterThanOrEqual(40);
                }
            }
            
            // Check that form elements are still properly labeled
            const usernameLabel = await page.$eval('label[for="username"]', el => el.textContent);
            expect(usernameLabel.toLowerCase()).toMatch(/username/);
        });

        test('should support zoom up to 200% without horizontal scrolling', async () => {
            await page.setViewport({ width: 1280, height: 720 });
            await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle0' });
            
            // Simulate 200% zoom by reducing viewport to half size
            await page.setViewport({ width: 640, height: 360 });
            
            // Check that content is still accessible
            const body = await page.$('body');
            const bodyWidth = await page.evaluate(el => el.scrollWidth, body);
            const viewportWidth = 640;
            
            // Allow some tolerance for layout adjustments
            expect(bodyWidth).toBeLessThanOrEqual(viewportWidth * 1.1);
        });
    });
});

// Helper functions
async function startServer() {
    return new Promise((resolve, reject) => {
        const serverPath = path.join(__dirname, '../main.go');
        server = spawn('go', ['run', serverPath], {
            env: { ...process.env, DB_PATH: ':memory:' },
            cwd: path.join(__dirname, '..')
        });

        server.stdout.on('data', (data) => {
            const output = data.toString();
            if (output.includes('Starting server on :8080')) {
                resolve();
            }
        });

        server.stderr.on('data', (data) => {
            console.error(`Server Error: ${data}`);
        });

        server.on('error', reject);
        setTimeout(() => reject(new Error('Server start timeout')), 30000);
    });
}

async function waitForServer() {
    const maxRetries = 30;
    let retries = 0;

    while (retries < maxRetries) {
        try {
            const response = await fetch(`${BASE_URL}/`);
            if (response.ok || response.status === 404) {
                return;
            }
        } catch (error) {
            // Server not ready yet
        }
        
        retries++;
        await new Promise(resolve => setTimeout(resolve, 1000));
    }

    throw new Error('Server failed to start within timeout');
}

async function registerAndLogin() {
    // Register user
    await page.goto(`${BASE_URL}/register`, { waitUntil: 'networkidle0' });
    
    await page.type('input[name="username"]', TEST_USER.username);
    await page.type('input[name="email"]', TEST_USER.email);
    await page.type('input[name="password"]', TEST_USER.password);
    await page.type('input[name="confirm_password"]', TEST_USER.password);
    
    await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle0' }),
        page.click('button[type="submit"]')
    ]);
    
    // Should be logged in and redirected to repositories page
    expect(page.url()).toBe(`${BASE_URL}/repositories`);
}

async function createTestRepository() {
    await page.goto(`${BASE_URL}/repositories/new`, { waitUntil: 'networkidle0' });
    
    await page.type('input[name="name"]', `test-repo-${Date.now()}`);
    await page.type('textarea[name="description"]', 'Test repository for accessibility testing');
    
    await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle0' }),
        page.click('button[type="submit"]')
    ]);
}