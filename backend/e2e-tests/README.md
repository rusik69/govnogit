# End-to-End Test Suite

This directory contains comprehensive end-to-end tests for the Govnogit application, covering complete user workflows from registration to repository management.

## Test Types

### 1. API Workflow Tests (`user-workflow.test.js`)
Tests the complete backend API workflow including:
- User registration and authentication
- Profile management
- Repository CRUD operations
- Error handling and validation
- Security and concurrent request handling

### 2. Browser UI Tests (`browser-workflow.test.js`)
Tests the complete frontend user interface using headless browser automation:
- User registration and login flows
- Repository management UI
- Responsive design testing
- Basic accessibility validation
- Error handling and user experience

### 3. Accessibility Tests (`accessibility.test.js`)
Comprehensive accessibility testing for WCAG compliance:
- ARIA labels and semantic HTML validation
- Keyboard navigation testing
- Screen reader compatibility
- Color contrast and visual accessibility
- Responsive design accessibility

## Prerequisites

1. **Go Environment**: Ensure Go is installed and the Govnogit backend can be built
2. **Node.js**: Node.js 16+ and npm for running the test suite
3. **Chrome/Chromium**: For browser-based tests (Puppeteer will download Chromium automatically)

## Installation

```bash
cd e2e-tests
npm install
```

## Running Tests

### Run All Tests
```bash
npm test
```

### Run Specific Test Suite
```bash
# API tests only
npm test user-workflow.test.js

# Browser tests only
npm test browser-workflow.test.js

# Accessibility tests only
npm run test:a11y
```

### Run Tests with Coverage
```bash
npm run test:coverage
```

### Run Tests in Watch Mode
```bash
npm run test:watch
```

### Run Tests with Verbose Output
```bash
npm run test:verbose
```

## Environment Variables

### Server Configuration
- `TEST_BASE_URL`: Base URL for the application (default: `http://localhost:8080`)
- `SKIP_SERVER_START`: Set to `true` to skip starting the test server (use existing instance)
- `SKIP_SERVER_STOP`: Set to `true` to skip stopping the test server after tests

### Browser Test Configuration
- `HEADLESS`: Set to `false` to run browser tests in non-headless mode (default: `true`)
- `SLOW_MO`: Add delay between browser actions in milliseconds (default: `0`)

### Example Usage
```bash
# Run browser tests in visible mode with slow motion
HEADLESS=false SLOW_MO=250 npm test browser-workflow.test.js

# Run tests against existing server instance
SKIP_SERVER_START=true SKIP_SERVER_STOP=true npm test

# Run tests with custom server URL
TEST_BASE_URL=http://localhost:3000 npm test
```

## Test Structure

### API Tests
1. **User Registration and Authentication**
   - Valid registration
   - Duplicate user prevention
   - Input validation
   - Login/logout flows
   - Token-based authentication

2. **Repository Management**
   - Repository creation
   - Repository listing and retrieval
   - Input validation
   - Authorization checks

3. **Error Handling and Security**
   - Malformed requests
   - Authentication failures
   - Rate limiting
   - Concurrent request handling

### Browser Tests
1. **User Registration Flow**
   - Form validation
   - Successful registration
   - Error handling

2. **User Login Flow**
   - Authentication
   - Invalid credentials handling
   - Navigation flow

3. **Repository Management**
   - Repository creation UI
   - Empty state handling
   - Tab navigation
   - Repository browsing

4. **Responsive Design and Accessibility**
   - Mobile viewport testing
   - Tablet viewport testing
   - Keyboard navigation
   - ARIA label validation

5. **User Experience**
   - Loading states
   - Error notifications
   - Network failure handling

## Test Data

Tests use dynamically generated test data to avoid conflicts:
- Usernames: `testuser_${timestamp}` or `uitest_${timestamp}`
- Emails: `test_${timestamp}@example.com` or `uitest_${timestamp}@example.com`
- Repository names: `test-repo-${timestamp}` or `ui-test-repo-${timestamp}`

This ensures tests can run concurrently and repeatedly without data conflicts.

## Debugging

### API Tests
- Check server logs for backend errors
- Use `console.log` for debugging test flow
- Check network requests in test output

### Browser Tests
- Set `HEADLESS=false` to see browser actions
- Set `SLOW_MO=500` to slow down actions for observation
- Check browser console logs in test output
- Take screenshots on failure (can be added to tests)

### Common Issues
1. **Server startup timeout**: Increase timeout in test configuration
2. **Browser tests failing**: Ensure Chrome/Chromium is available
3. **Network errors**: Check firewall and port availability
4. **Database conflicts**: Tests use in-memory database to avoid conflicts

## Continuous Integration

For CI/CD pipelines:

```yaml
- name: Install Node.js dependencies
  run: cd e2e-tests && npm install

- name: Run E2E tests
  run: cd e2e-tests && npm test
  env:
    HEADLESS: true
    CI: true
```

## Test Maintenance

- Tests are designed to be independent and can run in any order
- Each test cleans up its own data
- Database is reset between test runs using in-memory SQLite
- Test data uses timestamps to ensure uniqueness

## Coverage

The test suite covers:
- ✅ User registration and authentication flows
- ✅ Repository management operations
- ✅ Error handling and validation
- ✅ Security and authorization
- ✅ Responsive design
- ✅ Accessibility features
- ✅ User experience and interactions

This comprehensive test suite ensures the reliability and quality of the Govnogit application across all user workflows and device types.