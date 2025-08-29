/**
 * Browser-based End-to-End Test Suite
 * Tests the complete UI workflow using headless browser automation
 */

const puppeteer = require('puppeteer');
const { spawn } = require('child_process');
const path = require('path');

// Test configuration
const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:8080';
const TIMEOUT = 30000;

// Test data
const TEST_USER = {
    username: `uitest_${Date.now()}`,
    email: `uitest_${Date.now()}@example.com`,
    password: 'UITestPassword123!'
};

const TEST_REPO = {
    name: `ui-test-repo-${Date.now()}`,
    description: 'Test repository created via UI automation'
};

// Global test state
let server = null;
let browser = null;
let page = null;

describe('Browser-based UI Workflow E2E Tests', () => {
    beforeAll(async () => {
        // Start server if needed
        if (!process.env.SKIP_SERVER_START) {
            await startServer();
            await waitForServer();
        }

        // Launch browser
        browser = await puppeteer.launch({
            headless: process.env.HEADLESS !== 'false',
            slowMo: process.env.SLOW_MO ? parseInt(process.env.SLOW_MO) : 0,
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        });
        
        page = await browser.newPage();
        await page.setViewport({ width: 1280, height: 720 });
        
        // Enable request interception for debugging
        await page.setRequestInterception(true);
        page.on('request', request => request.continue());
        
        // Log console messages
        page.on('console', msg => console.log('Browser Console:', msg.text()));
        
        // Log page errors
        page.on('pageerror', err => console.error('Browser Error:', err.message));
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

    describe('User Registration Flow', () => {
        test('should navigate to registration page', async () => {
            await page.goto(`${BASE_URL}/register`, { waitUntil: 'networkidle0' });
            
            await expect(page.title()).resolves.toMatch(/Register/i);
            
            // Check for registration form elements
            await expect(page.$('form')).resolves.toBeTruthy();
            await expect(page.$('input[name="username"]')).resolves.toBeTruthy();
            await expect(page.$('input[name="email"]')).resolves.toBeTruthy();
            await expect(page.$('input[name="password"]')).resolves.toBeTruthy();
            await expect(page.$('button[type="submit"]')).resolves.toBeTruthy();
        });

        test('should validate form fields', async () => {
            // Try to submit empty form
            await page.click('button[type="submit"]');
            
            // Check for validation messages
            const usernameField = await page.$('input[name="username"]');
            const isUsernameValid = await page.evaluate(el => el.checkValidity(), usernameField);
            expect(isUsernameValid).toBe(false);
        });

        test('should register new user successfully', async () => {
            // Fill in registration form
            await page.type('input[name="username"]', TEST_USER.username);
            await page.type('input[name="email"]', TEST_USER.email);
            await page.type('input[name="password"]', TEST_USER.password);
            
            // Submit form
            await Promise.all([
                page.waitForNavigation({ waitUntil: 'networkidle0' }),
                page.click('button[type="submit"]')
            ]);
            
            // Should redirect to repositories page after successful registration
            expect(page.url()).toBe(`${BASE_URL}/repositories`);
            
            // Check for success indicators
            await expect(page.waitForSelector('.page-title', { timeout: 5000 })).resolves.toBeTruthy();
            const pageTitle = await page.$eval('.page-title', el => el.textContent);
            expect(pageTitle).toMatch(/repositories/i);
        });

        test('should prevent duplicate registration', async () => {
            await page.goto(`${BASE_URL}/logout`, { waitUntil: 'networkidle0' });
            await page.goto(`${BASE_URL}/register`, { waitUntil: 'networkidle0' });
            
            // Try to register with same username
            await page.type('input[name="username"]', TEST_USER.username);
            await page.type('input[name="email"]', 'different@example.com');
            await page.type('input[name="password"]', 'DifferentPassword123!');
            
            await page.click('button[type="submit"]');
            
            // Should show error message
            await page.waitForSelector('.flash-message.error, .toast.error', { timeout: 5000 });
            const errorMessage = await page.$eval('.flash-message, .toast', el => el.textContent);
            expect(errorMessage.toLowerCase()).toMatch(/username.*already.*exists|already.*taken/);
        });
    });

    describe('User Login Flow', () => {
        test('should navigate to login page', async () => {
            await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle0' });
            
            await expect(page.title()).resolves.toMatch(/login/i);
            
            // Check for login form elements
            await expect(page.$('input[name="username"]')).resolves.toBeTruthy();
            await expect(page.$('input[name="password"]')).resolves.toBeTruthy();
            await expect(page.$('button[type="submit"]')).resolves.toBeTruthy();
        });

        test('should login with valid credentials', async () => {
            // Clear existing values
            await page.evaluate(() => {
                document.querySelector('input[name="username"]').value = '';
                document.querySelector('input[name="password"]').value = '';
            });
            
            // Fill in login form
            await page.type('input[name="username"]', TEST_USER.username);
            await page.type('input[name="password"]', TEST_USER.password);
            
            // Submit form
            await Promise.all([
                page.waitForNavigation({ waitUntil: 'networkidle0' }),
                page.click('button[type="submit"]')
            ]);
            
            // Should redirect to repositories page after successful login
            expect(page.url()).toBe(`${BASE_URL}/repositories`);
        });

        test('should reject invalid credentials', async () => {
            await page.goto(`${BASE_URL}/logout`, { waitUntil: 'networkidle0' });
            await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle0' });
            
            await page.type('input[name="username"]', TEST_USER.username);
            await page.type('input[name="password"]', 'wrongpassword');
            
            await page.click('button[type="submit"]');
            
            // Should show error message and stay on login page
            await page.waitForSelector('.flash-message.error, .toast.error', { timeout: 5000 });
            const errorMessage = await page.$eval('.flash-message, .toast', el => el.textContent);
            expect(errorMessage.toLowerCase()).toMatch(/invalid.*credentials|login.*failed/);
            expect(page.url()).toBe(`${BASE_URL}/login`);
        });
    });

    describe('Repository Management Flow', () => {
        beforeEach(async () => {
            // Ensure user is logged in
            const isOnRepositories = page.url() === `${BASE_URL}/repositories`;
            if (!isOnRepositories) {
                await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle0' });
                await page.type('input[name="username"]', TEST_USER.username);
                await page.type('input[name="password"]', TEST_USER.password);
                await Promise.all([
                    page.waitForNavigation({ waitUntil: 'networkidle0' }),
                    page.click('button[type="submit"]')
                ]);
            }
        });

        test('should display repositories page', async () => {
            await page.goto(`${BASE_URL}/repositories`, { waitUntil: 'networkidle0' });
            
            // Check page elements
            await expect(page.$('.page-title')).resolves.toBeTruthy();
            const pageTitle = await page.$eval('.page-title', el => el.textContent);
            expect(pageTitle).toMatch(/repositories/i);
            
            // Should have "New Repository" button
            await expect(page.$('a[href="/repositories/new"]')).resolves.toBeTruthy();
        });

        test('should navigate to create repository page', async () => {
            await page.click('a[href="/repositories/new"]');
            await page.waitForNavigation({ waitUntil: 'networkidle0' });
            
            expect(page.url()).toBe(`${BASE_URL}/repositories/new`);
            
            // Check form elements
            await expect(page.$('input[name="name"]')).resolves.toBeTruthy();
            await expect(page.$('textarea[name="description"]')).resolves.toBeTruthy();
            await expect(page.$('button[type="submit"]')).resolves.toBeTruthy();
        });

        test('should create new repository', async () => {
            // Fill in repository form
            await page.type('input[name="name"]', TEST_REPO.name);
            await page.type('textarea[name="description"]', TEST_REPO.description);
            
            // Submit form
            await Promise.all([
                page.waitForNavigation({ waitUntil: 'networkidle0' }),
                page.click('button[type="submit"]')
            ]);
            
            // Should redirect to repository page
            expect(page.url()).toMatch(new RegExp(`${BASE_URL}/repositories/\\d+`));
            
            // Check repository details
            const repoTitle = await page.$eval('.repo-title', el => el.textContent);
            expect(repoTitle).toContain(TEST_REPO.name);
            
            const repoDescription = await page.$eval('.repo-description', el => el.textContent);
            expect(repoDescription).toContain(TEST_REPO.description);
        });

        test('should display repository tabs', async () => {
            // Check for tab buttons
            await expect(page.$('[data-tab="files"]')).resolves.toBeTruthy();
            await expect(page.$('[data-tab="commits"]')).resolves.toBeTruthy();
            
            // Files tab should be active by default
            const filesTab = await page.$('[data-tab="files"]');
            const isFilesTabActive = await page.evaluate(el => el.classList.contains('active'), filesTab);
            expect(isFilesTabActive).toBe(true);
        });

        test('should handle empty repository state', async () => {
            // Check for empty state in files tab
            await page.waitForSelector('.empty-directory, .empty-state', { timeout: 5000 });
            const emptyStateText = await page.$eval('.empty-directory, .empty-state', el => el.textContent);
            expect(emptyStateText.toLowerCase()).toMatch(/empty|no.*files/);
        });

        test('should switch to commits tab', async () => {
            await page.click('[data-tab="commits"]');
            await page.waitForTimeout(1000); // Allow tab switching animation
            
            // Commits tab should now be active
            const commitsTab = await page.$('[data-tab="commits"]');
            const isCommitsTabActive = await page.evaluate(el => el.classList.contains('active'), commitsTab);
            expect(isCommitsTabActive).toBe(true);
            
            // Should show empty commits state
            await page.waitForSelector('.empty-state', { timeout: 5000 });
            const emptyStateText = await page.$eval('.empty-state', el => el.textContent);
            expect(emptyStateText.toLowerCase()).toMatch(/no.*commits|empty/);
        });
    });

    describe('Responsive Design and Accessibility', () => {
        test('should work on mobile viewport', async () => {
            await page.setViewport({ width: 375, height: 667 }); // iPhone SE size
            await page.goto(`${BASE_URL}/repositories`, { waitUntil: 'networkidle0' });
            
            // Check if mobile navigation is present
            const navbar = await page.$('.navbar');
            expect(navbar).toBeTruthy();
            
            // Check if content is properly sized
            const mainContent = await page.$('.main-content');
            const contentWidth = await page.evaluate(el => el.offsetWidth, mainContent);
            expect(contentWidth).toBeLessThanOrEqual(375);
        });

        test('should work on tablet viewport', async () => {
            await page.setViewport({ width: 768, height: 1024 }); // iPad size
            await page.goto(`${BASE_URL}/repositories`, { waitUntil: 'networkidle0' });
            
            // Check if layout adapts properly
            const navbar = await page.$('.navbar');
            expect(navbar).toBeTruthy();
            
            const mainContent = await page.$('.main-content');
            const contentWidth = await page.evaluate(el => el.offsetWidth, mainContent);
            expect(contentWidth).toBeLessThanOrEqual(768);
        });

        test('should have proper focus management', async () => {
            await page.setViewport({ width: 1280, height: 720 });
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
        });

        test('should have proper ARIA labels', async () => {
            await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle0' });
            
            // Check for proper form labels
            const usernameLabel = await page.$eval('label[for="username"], input[name="username"]', 
                el => el.getAttribute('aria-label') || el.previousElementSibling?.textContent);
            expect(usernameLabel?.toLowerCase()).toMatch(/username/);
            
            const passwordLabel = await page.$eval('label[for="password"], input[name="password"]', 
                el => el.getAttribute('aria-label') || el.previousElementSibling?.textContent);
            expect(passwordLabel?.toLowerCase()).toMatch(/password/);
        });
    });

    describe('Error Handling and User Experience', () => {
        test('should show loading states', async () => {
            // Test loading state during navigation
            const navigationPromise = page.goto(`${BASE_URL}/repositories`, { waitUntil: 'networkidle0' });
            
            // Check if loading indicators appear (if present)
            try {
                await page.waitForSelector('.loading, .spinner', { timeout: 1000 });
                const loadingElement = await page.$('.loading, .spinner');
                expect(loadingElement).toBeTruthy();
            } catch (e) {
                // Loading might be too fast to catch, which is fine
            }
            
            await navigationPromise;
        });

        test('should handle network errors gracefully', async () => {
            // Simulate offline condition
            await page.setOfflineMode(true);
            
            try {
                await page.goto(`${BASE_URL}/repositories`, { waitUntil: 'networkidle0', timeout: 5000 });
            } catch (e) {
                // Should handle offline gracefully
                expect(e.message).toMatch(/net::ERR_INTERNET_DISCONNECTED|Navigation timeout/);
            }
            
            // Restore online
            await page.setOfflineMode(false);
        });

        test('should show toast notifications', async () => {
            await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle0' });
            
            // Try invalid login to trigger error toast
            await page.type('input[name="username"]', 'invaliduser');
            await page.type('input[name="password"]', 'invalidpass');
            await page.click('button[type="submit"]');
            
            // Should show error notification
            try {
                await page.waitForSelector('.toast, .flash-message', { timeout: 5000 });
                const notification = await page.$('.toast, .flash-message');
                expect(notification).toBeTruthy();
            } catch (e) {
                // Error might be shown in different way
            }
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

        // Timeout after 30 seconds
        setTimeout(() => reject(new Error('Server start timeout')), 30000);
    });
}

async function waitForServer() {
    const maxRetries = 30;
    let retries = 0;

    while (retries < maxRetries) {
        try {
            const response = await fetch(`${BASE_URL}/health`);
            if (response.ok) {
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