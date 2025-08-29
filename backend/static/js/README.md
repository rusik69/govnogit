# Frontend Testing for Commit History Components

This directory contains JavaScript tests for the commit history and diff viewer frontend components.

## Overview

The tests cover:
- Commit history pagination functionality
- Commit diff viewer with syntax highlighting
- Error handling and edge cases
- UI interaction and state management

## Test Structure

- `commit-history.test.js` - Main test suite
- `commit-history-functions.js` - Extracted functions for testing
- `package.json` - Jest configuration and dependencies
- `test-setup.js` - Test environment setup and global mocks
- `README.md` - This documentation

## Running Tests

### Prerequisites

Make sure you have Node.js installed, then install dependencies:

```bash
cd backend/static/js
npm install
```

### Test Commands

```bash
# Run all tests
npm test

# Run tests in watch mode (reruns on file changes)
npm run test:watch

# Run tests with coverage report
npm run test:coverage
```

## Test Coverage

The tests cover the following functionality:

### Commit History Pagination
- ✅ Loading commit history from API
- ✅ Rendering commit list with metadata
- ✅ Pagination controls and navigation
- ✅ Commits per page selection
- ✅ Empty state handling
- ✅ Error handling for API failures

### Commit Diff Viewer
- ✅ Loading commit details and diff data
- ✅ Rendering diff with syntax highlighting
- ✅ File status indicators (added, modified, deleted)
- ✅ Binary file handling
- ✅ Diff statistics calculation
- ✅ Modal controls (show/hide)
- ✅ Diff options (whitespace, word wrap)

### Utility Functions
- ✅ Date formatting
- ✅ HTML escaping for security
- ✅ Clipboard operations
- ✅ Error message display

### Error Handling
- ✅ Network errors
- ✅ Invalid JSON responses
- ✅ HTTP error codes
- ✅ Missing data scenarios

## Test Structure

Each test follows this pattern:

1. **Setup** - Mock DOM elements and global state
2. **Execute** - Call the function being tested
3. **Assert** - Verify expected behavior
4. **Cleanup** - Reset mocks and state

## Mocking Strategy

The tests use comprehensive mocking for:

- **DOM Elements** - All DOM queries return mock elements
- **Fetch API** - Network requests are mocked with controlled responses
- **Browser APIs** - Clipboard, localStorage, etc.
- **Global Functions** - Authentication, notifications, etc.

## Integration with Backend

While these are frontend unit tests, they verify:
- Correct API endpoint calls
- Proper request headers and authentication
- Expected response data format handling
- Error response processing

## Adding New Tests

When adding new commit history features:

1. Add the function to `commit-history-functions.js`
2. Create tests in `commit-history.test.js`
3. Update mocks in `test-setup.js` if needed
4. Run tests to ensure coverage

## Example Test

```javascript
test('should load commit history with pagination', async () => {
    // Setup
    mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockCommitData)
    });

    // Execute
    await loadCommitHistory(0, 20);

    // Assert
    expect(mockFetch).toHaveBeenCalledWith(
        '/api/repositories/1/commits?limit=20&offset=0',
        expect.objectContaining({
            headers: expect.objectContaining({
                'Authorization': 'Bearer mock-token'
            })
        })
    );
});
```

## Coverage Reports

After running `npm run test:coverage`, coverage reports are available in:
- `coverage/lcov-report/index.html` - Interactive HTML report
- `coverage/lcov.info` - LCOV format for CI integration
- Terminal output - Summary coverage metrics

## CI Integration

The test suite is designed to run in CI environments:
- No external dependencies
- Fast execution (< 1 second)
- Clear pass/fail status
- Coverage reporting for quality gates

## Troubleshooting

### Common Issues

1. **Tests failing after backend changes**
   - Check API endpoint URLs in tests
   - Verify request/response data formats
   - Update mock data if schema changed

2. **DOM-related errors**
   - Ensure all DOM elements are mocked
   - Check `test-setup.js` for missing globals
   - Verify element IDs match template

3. **Async test issues**
   - Use `await` for all async operations
   - Mock all fetch calls
   - Check Promise resolution/rejection

### Debug Mode

To debug tests:

```bash
# Run specific test file
npx jest commit-history.test.js

# Run specific test case
npx jest -t "should load commit history"

# Verbose output
npx jest --verbose
```