/**
 * Jest test setup file for commit history frontend tests
 * Configures global mocks and test environment
 */

// Mock console methods to reduce noise in test output
global.console = {
    ...console,
    // Uncomment to silence console.log during tests
    // log: jest.fn(),
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
};

// Global test helper functions
global.createMockElement = (id, properties = {}) => ({
    id,
    style: {},
    classList: {
        add: jest.fn(),
        remove: jest.fn(),
        contains: jest.fn(),
        toggle: jest.fn()
    },
    innerHTML: '',
    textContent: '',
    disabled: false,
    checked: false,
    value: '',
    ...properties
});

// Mock DOM methods that are commonly used
global.createElement = jest.fn((tag) => ({
    tagName: tag.toUpperCase(),
    style: {},
    classList: {
        add: jest.fn(),
        remove: jest.fn()
    },
    setAttribute: jest.fn(),
    getAttribute: jest.fn(),
    appendChild: jest.fn(),
    removeChild: jest.fn(),
    innerHTML: '',
    textContent: '',
    addEventListener: jest.fn(),
    removeEventListener: jest.fn()
}));

// Mock localStorage and sessionStorage
const createStorageMock = () => {
    let store = {};
    return {
        getItem: jest.fn((key) => store[key] || null),
        setItem: jest.fn((key, value) => {
            store[key] = value.toString();
        }),
        removeItem: jest.fn((key) => {
            delete store[key];
        }),
        clear: jest.fn(() => {
            store = {};
        }),
        get length() {
            return Object.keys(store).length;
        },
        key: jest.fn((index) => Object.keys(store)[index] || null)
    };
};

global.localStorage = createStorageMock();
global.sessionStorage = createStorageMock();

// Mock window.location
delete window.location;
window.location = {
    href: 'http://localhost:8080/repositories/1',
    origin: 'http://localhost:8080',
    protocol: 'http:',
    host: 'localhost:8080',
    hostname: 'localhost',
    port: '8080',
    pathname: '/repositories/1',
    search: '',
    hash: '',
    assign: jest.fn(),
    replace: jest.fn(),
    reload: jest.fn()
};

// Mock URL constructor
global.URL = jest.fn((url, base) => ({
    href: url,
    origin: base || 'http://localhost:8080',
    pathname: url.split('?')[0],
    search: url.includes('?') ? '?' + url.split('?')[1] : '',
    searchParams: {
        get: jest.fn(),
        set: jest.fn(),
        append: jest.fn(),
        delete: jest.fn()
    },
    toString: () => url
}));

// Reset all mocks before each test
beforeEach(() => {
    jest.clearAllMocks();
    
    // Reset global variables that might be modified during tests
    if (global.repositoryId) global.repositoryId = 1;
    if (global.currentCommitPage) global.currentCommitPage = 0;
    if (global.commitsPerPage) global.commitsPerPage = 20;
    if (global.totalCommits) global.totalCommits = 0;
    if (global.isLoadingCommits) global.isLoadingCommits = false;
});

// Cleanup after each test
afterEach(() => {
    // Clean up any global state that might leak between tests
    jest.restoreAllMocks();
});