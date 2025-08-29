/**
 * Test suite for error handling and loading states
 * Tests global error handlers, toast notifications, error boundaries, and loading components
 */

// Mock DOM and global functions
let mockElements = {};
let mockEventListeners = {};

// Test data and mocks
const mockToastContainer = {
    appendChild: jest.fn(),
    removeChild: jest.fn(),
    children: []
};

const mockErrorInfo = {
    message: 'Test error message',
    stack: 'Error: Test error\n    at test (test.js:1:1)',
    filename: 'test.js',
    line: 1,
    column: 1
};

function setup() {
    // Reset mocks
    jest.clearAllMocks();
    
    // Mock DOM elements
    mockElements = {
        'test-container': {
            innerHTML: '<div>Original content</div>',
            classList: { add: jest.fn(), remove: jest.fn(), contains: jest.fn() },
            dataset: {},
            appendChild: jest.fn(),
            removeChild: jest.fn(),
            parentNode: { insertBefore: jest.fn() },
            querySelector: jest.fn(),
            querySelectorAll: jest.fn(() => [])
        },
        'toast-container': mockToastContainer
    };

    // Mock document
    global.document = {
        getElementById: jest.fn((id) => mockElements[id]),
        createElement: jest.fn((tag) => ({
            tagName: tag.toUpperCase(),
            className: '',
            innerHTML: '',
            textContent: '',
            style: {},
            dataset: {},
            classList: { add: jest.fn(), remove: jest.fn() },
            appendChild: jest.fn(),
            remove: jest.fn(),
            addEventListener: jest.fn(),
            querySelector: jest.fn(),
            querySelectorAll: jest.fn(() => [])
        })),
        body: {
            appendChild: jest.fn(),
            style: {},
            querySelector: jest.fn(),
            querySelectorAll: jest.fn(() => [])
        },
        querySelectorAll: jest.fn(() => []),
        addEventListener: jest.fn((event, handler) => {
            mockEventListeners[event] = handler;
        })
    };

    // Mock window
    global.window = {
        addEventListener: jest.fn((event, handler) => {
            mockEventListeners[event] = handler;
        }),
        location: {
            hostname: 'localhost',
            href: 'http://localhost:8080/test',
            reload: jest.fn()
        },
        navigator: {
            onLine: true,
            userAgent: 'Test Browser'
        }
    };

    // Mock console
    global.console = {
        error: jest.fn(),
        log: jest.fn(),
        warn: jest.fn()
    };

    // Mock setTimeout/clearTimeout
    global.setTimeout = jest.fn((fn, delay) => {
        fn(); // Execute immediately for testing
        return 123;
    });
    global.clearTimeout = jest.fn();

    // Mock escapeHtml function
    global.escapeHtml = jest.fn((text) => text.replace(/[<>&"]/g, (c) => ({
        '<': '&lt;',
        '>': '&gt;',
        '&': '&amp;',
        '"': '&quot;'
    }[c])));
}

function cleanup() {
    delete global.document;
    delete global.window;
    delete global.console;
    delete global.setTimeout;
    delete global.clearTimeout;
    delete global.escapeHtml;
    mockEventListeners = {};
}

// Test Toast Notification System
describe('Toast Notification System', () => {
    beforeEach(setup);
    afterEach(cleanup);

    test('should create toast container on initialization', () => {
        const { ToastNotificationSystem } = require('./toast-system');
        
        const toastSystem = new ToastNotificationSystem();
        
        expect(document.createElement).toHaveBeenCalledWith('div');
        expect(document.body.appendChild).toHaveBeenCalled();
    });

    test('should show success toast with correct styling', () => {
        const { ToastNotificationSystem } = require('./toast-system');
        
        const toastSystem = new ToastNotificationSystem();
        toastSystem.container = mockToastContainer;
        
        const toastId = toastSystem.success('Operation completed successfully');
        
        expect(mockToastContainer.appendChild).toHaveBeenCalled();
        expect(toastId).toBeDefined();
    });

    test('should show error toast with longer duration', () => {
        const { ToastNotificationSystem } = require('./toast-system');
        
        const toastSystem = new ToastNotificationSystem();
        toastSystem.container = mockToastContainer;
        
        const toastId = toastSystem.error('Something went wrong');
        
        expect(mockToastContainer.appendChild).toHaveBeenCalled();
        expect(setTimeout).toHaveBeenCalledWith(expect.any(Function), 8000);
    });

    test('should remove toast by ID', () => {
        const { ToastNotificationSystem } = require('./toast-system');
        
        const toastSystem = new ToastNotificationSystem();
        toastSystem.container = mockToastContainer;
        
        const mockToast = {
            classList: { add: jest.fn() },
            remove: jest.fn(),
            parentElement: mockToastContainer
        };
        
        toastSystem.container.querySelector = jest.fn(() => mockToast);
        
        toastSystem.remove('test-id');
        
        expect(mockToast.classList.add).toHaveBeenCalledWith('toast-hide');
    });

    test('should limit number of toasts', () => {
        const { ToastNotificationSystem } = require('./toast-system');
        
        const toastSystem = new ToastNotificationSystem();
        toastSystem.container = mockToastContainer;
        toastSystem.maxToasts = 2;
        
        // Mock container children
        mockToastContainer.children = [{ remove: jest.fn() }, { remove: jest.fn() }];
        
        toastSystem.show('Test message 1');
        toastSystem.show('Test message 2');
        toastSystem.show('Test message 3'); // Should remove first toast
        
        expect(mockToastContainer.removeChild).toHaveBeenCalled();
    });

    test('should handle persistent toasts', () => {
        const { ToastNotificationSystem } = require('./toast-system');
        
        const toastSystem = new ToastNotificationSystem();
        toastSystem.container = mockToastContainer;
        
        toastSystem.loading('Loading data...', { persistent: true });
        
        // Should not set timeout for persistent toasts
        expect(setTimeout).not.toHaveBeenCalledWith(expect.any(Function), expect.any(Number));
    });

    test('should escape HTML in messages', () => {
        const { ToastNotificationSystem } = require('./toast-system');
        
        const toastSystem = new ToastNotificationSystem();
        toastSystem.container = mockToastContainer;
        
        toastSystem.show('<script>alert("xss")</script>');
        
        expect(global.escapeHtml).toHaveBeenCalledWith('<script>alert("xss")</script>');
    });
});

// Test Global Error Handler
describe('Global Error Handler', () => {
    beforeEach(setup);
    afterEach(cleanup);

    test('should setup global error event listeners', () => {
        const { GlobalErrorHandler } = require('./error-handler');
        
        new GlobalErrorHandler();
        
        expect(window.addEventListener).toHaveBeenCalledWith('error', expect.any(Function));
        expect(window.addEventListener).toHaveBeenCalledWith('unhandledrejection', expect.any(Function));
        expect(window.addEventListener).toHaveBeenCalledWith('offline', expect.any(Function));
        expect(window.addEventListener).toHaveBeenCalledWith('online', expect.any(Function));
    });

    test('should handle JavaScript errors', () => {
        const { GlobalErrorHandler } = require('./error-handler');
        
        const handler = new GlobalErrorHandler();
        const mockEvent = {
            message: 'Test error',
            filename: 'test.js',
            lineno: 1,
            colno: 1,
            error: new Error('Test error')
        };
        
        handler.handleError({
            type: 'javascript',
            message: mockEvent.message,
            filename: mockEvent.filename,
            line: mockEvent.lineno,
            column: mockEvent.colno,
            error: mockEvent.error
        });
        
        expect(console.error).toHaveBeenCalledWith('Global error caught:', expect.any(Object));
    });

    test('should handle promise rejections', () => {
        const { GlobalErrorHandler } = require('./error-handler');
        
        const handler = new GlobalErrorHandler();
        const mockEvent = {
            reason: new Error('Unhandled promise rejection'),
            preventDefault: jest.fn()
        };
        
        // Simulate unhandled rejection event
        if (mockEventListeners.unhandledrejection) {
            mockEventListeners.unhandledrejection(mockEvent);
        }
        
        expect(mockEvent.preventDefault).toHaveBeenCalled();
    });

    test('should retry failed operations', async () => {
        const { GlobalErrorHandler } = require('./error-handler');
        
        const handler = new GlobalErrorHandler();
        let attempts = 0;
        
        const mockOperation = jest.fn(() => {
            attempts++;
            if (attempts < 3) {
                throw new Error('Temporary failure');
            }
            return 'success';
        });
        
        const result = await handler.retry(mockOperation, 'test-operation');
        
        expect(result).toBe('success');
        expect(mockOperation).toHaveBeenCalledTimes(3);
    });

    test('should detect retryable errors', () => {
        const { GlobalErrorHandler } = require('./error-handler');
        
        const handler = new GlobalErrorHandler();
        
        // Network error
        const networkError = new TypeError('Network request failed');
        expect(handler.isRetryableError(networkError)).toBe(true);
        
        // Server error
        const serverError = new Error('Server error');
        serverError.status = 500;
        expect(handler.isRetryableError(serverError)).toBe(true);
        
        // Rate limiting
        const rateLimitError = new Error('Too many requests');
        rateLimitError.status = 429;
        expect(handler.isRetryableError(rateLimitError)).toBe(true);
        
        // Client error (not retryable)
        const clientError = new Error('Bad request');
        clientError.status = 400;
        expect(handler.isRetryableError(clientError)).toBe(false);
    });

    test('should handle offline/online events', () => {
        const { GlobalErrorHandler } = require('./error-handler');
        
        new GlobalErrorHandler();
        
        // Mock toast system
        global.toastSystem = {
            warning: jest.fn(),
            success: jest.fn(),
            remove: jest.fn()
        };
        
        // Simulate offline event
        if (mockEventListeners.offline) {
            mockEventListeners.offline();
        }
        
        expect(global.toastSystem.warning).toHaveBeenCalledWith(
            'You are now offline. Some features may not work.',
            expect.objectContaining({ persistent: true })
        );
        
        // Simulate online event
        if (mockEventListeners.online) {
            mockEventListeners.online();
        }
        
        expect(global.toastSystem.remove).toHaveBeenCalledWith('offline-warning');
        expect(global.toastSystem.success).toHaveBeenCalledWith('You are back online!');
    });
});

// Test Error Boundary
describe('Error Boundary', () => {
    beforeEach(setup);
    afterEach(cleanup);

    test('should create error boundary with container', () => {
        const { ErrorBoundary } = require('./error-boundary');
        
        const boundary = new ErrorBoundary('test-container');
        
        expect(boundary.container).toBe(mockElements['test-container']);
        expect(boundary.hasError).toBe(false);
    });

    test('should wrap function with error handling', async () => {
        const { ErrorBoundary } = require('./error-boundary');
        
        const boundary = new ErrorBoundary('test-container');
        const mockFn = jest.fn(() => 'success');
        
        const wrappedFn = boundary.wrap(mockFn);
        const result = await wrappedFn('arg1', 'arg2');
        
        expect(result).toBe('success');
        expect(mockFn).toHaveBeenCalledWith('arg1', 'arg2');
    });

    test('should handle errors in wrapped functions', async () => {
        const { ErrorBoundary } = require('./error-boundary');
        
        const boundary = new ErrorBoundary('test-container');
        boundary.showErrorUI = jest.fn();
        boundary.reportError = jest.fn();
        
        const mockFn = jest.fn(() => {
            throw new Error('Test error');
        });
        
        const wrappedFn = boundary.wrap(mockFn);
        
        await expect(wrappedFn()).rejects.toThrow('Test error');
        expect(boundary.hasError).toBe(true);
        expect(boundary.showErrorUI).toHaveBeenCalled();
    });

    test('should show error UI when error occurs', () => {
        const { ErrorBoundary } = require('./error-boundary');
        
        const boundary = new ErrorBoundary('test-container', {
            title: 'Custom Error Title',
            message: 'Custom error message'
        });
        
        boundary.handleError(new Error('Test error'));
        
        expect(boundary.hasError).toBe(true);
        expect(boundary.container.innerHTML).toContain('Custom Error Title');
        expect(boundary.container.innerHTML).toContain('Custom error message');
    });

    test('should recover from error state', () => {
        const { ErrorBoundary } = require('./error-boundary');
        
        const boundary = new ErrorBoundary('test-container');
        boundary.originalContent = '<div>Original content</div>';
        boundary.hasError = true;
        boundary.options.onRecover = jest.fn();
        
        boundary.recover();
        
        expect(boundary.hasError).toBe(false);
        expect(boundary.container.innerHTML).toBe('<div>Original content</div>');
        expect(boundary.options.onRecover).toHaveBeenCalled();
    });

    test('should format error details', () => {
        const { ErrorBoundary } = require('./error-boundary');
        
        const boundary = new ErrorBoundary('test-container');
        const error = new Error('Test error');
        error.stack = 'Error: Test error\n    at test (test.js:1:1)';
        
        boundary.errorInfo = {
            error,
            timestamp: new Date('2024-01-01T10:00:00Z'),
            url: 'http://localhost:8080/test',
            userAgent: 'Test Browser'
        };
        
        const details = boundary.formatErrorDetails();
        
        expect(details).toContain('Error: Test error');
        expect(details).toContain('2024-01-01T10:00:00.000Z');
        expect(details).toContain('http://localhost:8080/test');
        expect(details).toContain('Test Browser');
    });
});

// Test Network Error Handler
describe('Network Error Handler', () => {
    beforeEach(setup);
    afterEach(cleanup);

    test('should handle network errors with retry', async () => {
        const { NetworkErrorHandler } = require('./error-boundary');
        
        const handler = new NetworkErrorHandler();
        let attempts = 0;
        
        const mockOperation = jest.fn(() => {
            attempts++;
            if (attempts < 2) {
                throw new TypeError('Network error');
            }
            return 'success';
        });
        
        // Mock toast system
        global.toastSystem = {
            warning: jest.fn(),
            error: jest.fn()
        };
        
        const result = await handler.handleNetworkError(
            new TypeError('Network error'),
            mockOperation,
            { key: 'test-op', maxRetries: 3, delay: 100 }
        );
        
        expect(result).toBe('success');
        expect(global.toastSystem.warning).toHaveBeenCalled();
    });

    test('should queue operations when offline', () => {
        const { NetworkErrorHandler } = require('./error-boundary');
        
        const handler = new NetworkErrorHandler();
        handler.isOnline = false;
        
        const mockOperation = jest.fn();
        
        // Mock toast system
        global.toastSystem = {
            warning: jest.fn()
        };
        
        const promise = handler.queueForRetry(mockOperation, { key: 'test' });
        
        expect(handler.offlineQueue).toHaveLength(1);
        expect(global.toastSystem.warning).toHaveBeenCalledWith(
            'You are offline. Operation will retry when connection is restored.',
            expect.objectContaining({ persistent: true })
        );
        expect(promise).rejects.toThrow('Offline - queued for retry');
    });

    test('should process offline queue when back online', async () => {
        const { NetworkErrorHandler } = require('./error-boundary');
        
        const handler = new NetworkErrorHandler();
        const mockOperation1 = jest.fn(() => Promise.resolve('result1'));
        const mockOperation2 = jest.fn(() => Promise.resolve('result2'));
        
        handler.offlineQueue = [
            { operation: mockOperation1, context: {} },
            { operation: mockOperation2, context: {} }
        ];
        
        // Mock toast system
        global.toastSystem = {
            remove: jest.fn(),
            info: jest.fn(),
            success: jest.fn()
        };
        
        await handler.processOfflineQueue();
        
        expect(mockOperation1).toHaveBeenCalled();
        expect(mockOperation2).toHaveBeenCalled();
        expect(handler.offlineQueue).toHaveLength(0);
        expect(global.toastSystem.success).toHaveBeenCalledWith(
            'All queued operations processed successfully!'
        );
    });
});

// Test Form Error Handler
describe('Form Error Handler', () => {
    beforeEach(setup);
    afterEach(cleanup);

    test('should setup form validation', () => {
        const { FormErrorHandler } = require('./error-boundary');
        
        const mockForm = {
            addEventListener: jest.fn(),
            querySelectorAll: jest.fn(() => [])
        };
        
        new FormErrorHandler(mockForm);
        
        expect(mockForm.addEventListener).toHaveBeenCalledWith('submit', expect.any(Function));
        expect(mockForm.addEventListener).toHaveBeenCalledWith('input', expect.any(Function));
    });

    test('should validate required fields', () => {
        const { FormErrorHandler } = require('./error-boundary');
        
        const mockField = {
            name: 'email',
            value: '',
            required: true
        };
        
        const handler = new FormErrorHandler(null);
        const isValid = handler.validateField(mockField);
        
        expect(isValid).toBe(false);
        expect(handler.errors.get('email')).toBe('This field is required');
    });

    test('should validate email format', () => {
        const { FormErrorHandler } = require('./error-boundary');
        
        const mockField = {
            name: 'email',
            value: 'invalid-email',
            type: 'email'
        };
        
        const handler = new FormErrorHandler(null);
        const isValid = handler.validateField(mockField);
        
        expect(isValid).toBe(false);
        expect(handler.errors.get('email')).toBe('Please enter a valid email address');
    });

    test('should validate field length', () => {
        const { FormErrorHandler } = require('./error-boundary');
        
        const mockField = {
            name: 'password',
            value: '123',
            minLength: 8
        };
        
        const handler = new FormErrorHandler(null);
        const isValid = handler.validateField(mockField);
        
        expect(isValid).toBe(false);
        expect(handler.errors.get('password')).toBe('Must be at least 8 characters');
    });

    test('should show field errors', () => {
        const { FormErrorHandler } = require('./error-boundary');
        
        const mockField = {
            classList: { add: jest.fn() },
            parentNode: { insertBefore: jest.fn() },
            nextSibling: null
        };
        
        const mockForm = {
            querySelector: jest.fn((selector) => {
                if (selector.includes('name="email"')) return mockField;
                return null;
            }),
            querySelectorAll: jest.fn(() => [])
        };
        
        const handler = new FormErrorHandler(mockForm);
        handler.addError('email', 'Invalid email');
        handler.showErrors();
        
        expect(mockField.classList.add).toHaveBeenCalledWith('error');
        expect(document.createElement).toHaveBeenCalledWith('div');
    });

    test('should clear all errors', () => {
        const { FormErrorHandler } = require('./error-boundary');
        
        const mockForm = {
            querySelectorAll: jest.fn(() => [])
        };
        
        const handler = new FormErrorHandler(mockForm);
        handler.addError('email', 'Error 1');
        handler.addError('password', 'Error 2');
        
        expect(handler.errors.size).toBe(2);
        
        handler.clearErrors();
        
        expect(handler.errors.size).toBe(0);
    });
});

// Test API Error Handling
describe('API Error Handling', () => {
    beforeEach(setup);
    afterEach(cleanup);

    test('should handle different HTTP status codes', () => {
        const { handleApiError } = require('./main');
        
        // Mock toast system
        global.toastSystem = {
            error: jest.fn()
        };
        
        const testCases = [
            { status: 400, expectedMessage: 'Invalid request. Please check your input.' },
            { status: 401, expectedMessage: 'Session expired. Please log in again.' },
            { status: 403, expectedMessage: 'You do not have permission to perform this action.' },
            { status: 404, expectedMessage: 'The requested resource was not found.' },
            { status: 500, expectedMessage: 'Internal server error. Please try again later.' }
        ];
        
        testCases.forEach(({ status, expectedMessage }) => {
            const error = new Error('Test error');
            error.status = status;
            error.data = {};
            
            handleApiError(error, '/test/url');
            
            expect(global.toastSystem.error).toHaveBeenCalledWith(
                expectedMessage,
                expect.any(Object)
            );
            
            jest.clearAllMocks();
        });
    });

    test('should handle timeout errors', () => {
        const { handleApiError } = require('./main');
        
        // Mock toast system
        global.toastSystem = {
            error: jest.fn()
        };
        
        const error = new Error('Request timeout');
        error.type = 'timeout';
        
        handleApiError(error, '/test/url');
        
        expect(global.toastSystem.error).toHaveBeenCalledWith(
            'Request timed out. Please try again.',
            expect.objectContaining({
                actionText: 'Retry'
            })
        );
    });

    test('should handle network errors', () => {
        const { handleApiError } = require('./main');
        
        // Mock toast system
        global.toastSystem = {
            error: jest.fn()
        };
        
        const error = new TypeError('Network request failed');
        
        handleApiError(error, '/test/url');
        
        expect(global.toastSystem.error).toHaveBeenCalledWith(
            'Network error. Please check your connection.',
            expect.objectContaining({
                actionText: 'Retry'
            })
        );
    });
});

module.exports = {
    setup,
    cleanup,
    mockElements,
    mockErrorInfo
};