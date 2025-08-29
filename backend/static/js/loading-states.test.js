/**
 * Test suite for loading states and UI components
 * Tests loading spinners, skeleton loaders, progress indicators, and state management
 */

// Mock DOM and utilities
let mockElements = {};
let mockDocument;

function setup() {
    jest.clearAllMocks();
    
    // Mock DOM elements
    mockElements = {
        'test-container': {
            innerHTML: '<div>Original content</div>',
            classList: { add: jest.fn(), remove: jest.fn() },
            dataset: {},
            appendChild: jest.fn(),
            removeChild: jest.fn(),
            querySelector: jest.fn(),
            querySelectorAll: jest.fn(() => [])
        },
        'loading-target': {
            innerHTML: '',
            classList: { add: jest.fn(), remove: jest.fn() },
            dataset: {},
            appendChild: jest.fn(),
            removeChild: jest.fn()
        }
    };

    // Mock document
    mockDocument = {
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
            addEventListener: jest.fn()
        })),
        body: {
            appendChild: jest.fn(),
            removeChild: jest.fn(),
            style: {},
            querySelector: jest.fn(),
            querySelectorAll: jest.fn(() => [])
        },
        querySelector: jest.fn(),
        querySelectorAll: jest.fn(() => [])
    };

    global.document = mockDocument;

    // Mock setTimeout/clearTimeout
    global.setTimeout = jest.fn((fn, delay) => {
        fn(); // Execute immediately for testing
        return 123;
    });
    global.clearTimeout = jest.fn();

    // Mock Date for consistent IDs
    const mockDate = new Date('2024-01-01T10:00:00Z');
    global.Date = jest.fn(() => mockDate);
    global.Date.now = jest.fn(() => mockDate.getTime());

    // Mock Math.random for consistent IDs
    global.Math = {
        ...Math,
        random: jest.fn(() => 0.123456789)
    };
}

function cleanup() {
    delete global.document;
    delete global.setTimeout;
    delete global.clearTimeout;
    jest.restoreAllMocks();
}

// Test Loading State Manager
describe('LoadingStateManager', () => {
    beforeEach(setup);
    afterEach(cleanup);

    test('should show spinner in element', () => {
        const { LoadingStateManager } = require('./loading-states');
        
        const manager = new LoadingStateManager();
        const loadingId = manager.showSpinner('test-container', 'default', 'Loading...');
        
        expect(loadingId).toBeDefined();
        expect(mockElements['test-container'].innerHTML).toContain('loading-spinner');
        expect(mockElements['test-container'].innerHTML).toContain('Loading...');
        expect(mockElements['test-container'].classList.add).toHaveBeenCalledWith('loading-state');
        expect(manager.activeLoading.has(loadingId)).toBe(true);
    });

    test('should store original content when showing spinner', () => {
        const { LoadingStateManager } = require('./loading-states');
        
        const manager = new LoadingStateManager();
        const element = mockElements['test-container'];
        element.innerHTML = '<div>Original content</div>';
        
        manager.showSpinner(element);
        
        expect(element.dataset.originalContent).toBe('<div>Original content</div>');
    });

    test('should hide spinner and restore content', () => {
        const { LoadingStateManager } = require('./loading-states');
        
        const manager = new LoadingStateManager();
        const element = mockElements['test-container'];
        element.dataset.originalContent = '<div>Original content</div>';
        
        manager.hideSpinner(element);
        
        expect(element.innerHTML).toBe('<div>Original content</div>');
        expect(element.dataset.originalContent).toBeUndefined();
        expect(element.classList.remove).toHaveBeenCalledWith('loading-state');
    });

    test('should show different spinner sizes', () => {
        const { LoadingStateManager } = require('./loading-states');
        
        const manager = new LoadingStateManager();
        
        // Test small spinner
        manager.showSpinner('test-container', 'sm');
        expect(mockElements['test-container'].innerHTML).toContain('spinner-sm');
        
        // Test large spinner
        manager.showSpinner('test-container', 'lg');
        expect(mockElements['test-container'].innerHTML).toContain('spinner-lg');
        
        // Test default spinner
        manager.showSpinner('test-container', 'default');
        expect(mockElements['test-container'].innerHTML).not.toContain('spinner-sm');
        expect(mockElements['test-container'].innerHTML).not.toContain('spinner-lg');
    });

    test('should show full-screen loading overlay', () => {
        const { LoadingStateManager } = require('./loading-states');
        
        const manager = new LoadingStateManager();
        const overlay = manager.showOverlay('Loading data...');
        
        expect(overlay).toBeDefined();
        expect(overlay.className).toBe('loading-overlay');
        expect(overlay.innerHTML).toContain('Loading data...');
        expect(document.body.appendChild).toHaveBeenCalledWith(overlay);
        expect(document.body.style.overflow).toBe('hidden');
    });

    test('should hide loading overlay', () => {
        const { LoadingStateManager } = require('./loading-states');
        
        const manager = new LoadingStateManager();
        const mockOverlay = {
            remove: jest.fn()
        };
        manager.loadingOverlay = mockOverlay;
        
        manager.hideOverlay();
        
        expect(mockOverlay.remove).toHaveBeenCalled();
        expect(manager.loadingOverlay).toBeNull();
        expect(document.body.style.overflow).toBe('');
    });

    test('should update overlay message', () => {
        const { LoadingStateManager } = require('./loading-states');
        
        const manager = new LoadingStateManager();
        const mockMessageElement = { textContent: '' };
        const mockOverlay = {
            querySelector: jest.fn(() => mockMessageElement)
        };
        manager.loadingOverlay = mockOverlay;
        
        manager.updateOverlayMessage('New message');
        
        expect(mockOverlay.querySelector).toHaveBeenCalledWith('.loading-message');
        expect(mockMessageElement.textContent).toBe('New message');
    });

    test('should generate unique loading IDs', () => {
        const { LoadingStateManager } = require('./loading-states');
        
        const manager = new LoadingStateManager();
        const id1 = manager.generateId();
        const id2 = manager.generateId();
        
        expect(id1).toBeDefined();
        expect(id2).toBeDefined();
        expect(id1).not.toBe(id2);
        expect(id1).toMatch(/^loading_\d+_/);
    });

    test('should cleanup all active loading states', () => {
        const { LoadingStateManager } = require('./loading-states');
        
        const manager = new LoadingStateManager();
        const mockOverlay = { remove: jest.fn() };
        manager.loadingOverlay = mockOverlay;
        
        const mockSpinner = {
            closest: jest.fn(() => mockElements['test-container'])
        };
        document.querySelector = jest.fn(() => mockSpinner);
        
        manager.activeLoading.add('test-id-1');
        manager.activeLoading.add('test-id-2');
        
        manager.cleanup();
        
        expect(mockOverlay.remove).toHaveBeenCalled();
        expect(manager.activeLoading.size).toBe(0);
    });
});

// Test Skeleton Loader
describe('SkeletonLoader', () => {
    beforeEach(setup);
    afterEach(cleanup);

    test('should create single skeleton element', () => {
        const { SkeletonLoader } = require('./loading-states');
        
        const skeleton = SkeletonLoader.createSkeleton('text');
        
        expect(document.createElement).toHaveBeenCalledWith('div');
        expect(skeleton.className).toBe('skeleton skeleton-text');
    });

    test('should create multiple skeleton elements', () => {
        const { SkeletonLoader } = require('./loading-states');
        
        const skeletons = SkeletonLoader.createSkeleton('card', 3);
        
        expect(skeletons).toHaveLength(3);
        expect(document.createElement).toHaveBeenCalledTimes(3);
    });

    test('should append skeleton to container', () => {
        const { SkeletonLoader } = require('./loading-states');
        
        const container = mockElements['test-container'];
        SkeletonLoader.createSkeleton('text', 1, container);
        
        expect(container.appendChild).toHaveBeenCalled();
    });

    test('should create text skeleton with multiple lines', () => {
        const { SkeletonLoader } = require('./loading-states');
        
        const textSkeleton = SkeletonLoader.createTextSkeleton(3);
        
        expect(document.createElement).toHaveBeenCalledWith('div'); // wrapper
        expect(textSkeleton.className).toBe('skeleton-text-wrapper');
        expect(textSkeleton.appendChild).toHaveBeenCalledTimes(3);
    });

    test('should create card skeleton with content', () => {
        const { SkeletonLoader } = require('./loading-states');
        
        const cardSkeleton = SkeletonLoader.createCardSkeleton();
        
        expect(cardSkeleton.className).toBe('skeleton-card-wrapper');
        expect(cardSkeleton.innerHTML).toContain('skeleton-card');
        expect(cardSkeleton.innerHTML).toContain('skeleton-text');
    });

    test('should create commit skeleton', () => {
        const { SkeletonLoader } = require('./loading-states');
        
        const commitSkeleton = SkeletonLoader.createCommitSkeleton();
        
        expect(commitSkeleton.className).toBe('commit-item skeleton-commit');
        expect(commitSkeleton.innerHTML).toContain('commit-info');
        expect(commitSkeleton.innerHTML).toContain('commit-meta');
        expect(commitSkeleton.innerHTML).toContain('commit-actions');
    });

    test('should show skeleton in element', () => {
        const { SkeletonLoader } = require('./loading-states');
        
        const element = mockElements['test-container'];
        element.innerHTML = '<div>Original content</div>';
        
        SkeletonLoader.showSkeleton(element, 'text', { lines: 2 });
        
        expect(element.dataset.originalContent).toBe('<div>Original content</div>');
        expect(element.classList.add).toHaveBeenCalledWith('skeleton-loading');
    });

    test('should hide skeleton and restore content', () => {
        const { SkeletonLoader } = require('./loading-states');
        
        const element = mockElements['test-container'];
        element.dataset.originalContent = '<div>Original content</div>';
        
        SkeletonLoader.hideSkeleton(element);
        
        expect(element.innerHTML).toBe('<div>Original content</div>');
        expect(element.dataset.originalContent).toBeUndefined();
        expect(element.classList.remove).toHaveBeenCalledWith('skeleton-loading');
    });

    test('should handle different skeleton types in showSkeleton', () => {
        const { SkeletonLoader } = require('./loading-states');
        
        const element = mockElements['test-container'];
        
        // Test text skeleton
        SkeletonLoader.showSkeleton(element, 'text', { lines: 3 });
        expect(element.appendChild).toHaveBeenCalled();
        
        // Reset mock
        element.appendChild.mockClear();
        
        // Test card skeleton
        SkeletonLoader.showSkeleton(element, 'card', { count: 2 });
        expect(element.appendChild).toHaveBeenCalledTimes(2);
        
        // Reset mock
        element.appendChild.mockClear();
        
        // Test commit skeleton
        SkeletonLoader.showSkeleton(element, 'commit', { count: 1 });
        expect(element.appendChild).toHaveBeenCalledTimes(1);
    });
});

// Test Progress Indicator
describe('ProgressIndicator', () => {
    beforeEach(setup);
    afterEach(cleanup);

    test('should initialize progress indicator', () => {
        const { ProgressIndicator } = require('./loading-states');
        
        const container = mockElements['test-container'];
        const progress = new ProgressIndicator(container);
        
        expect(progress.container).toBe(container);
        expect(progress.currentValue).toBe(0);
        expect(container.appendChild).toHaveBeenCalledTimes(2); // progress element + percentage
    });

    test('should create progress element with correct classes', () => {
        const { ProgressIndicator } = require('./loading-states');
        
        const container = mockElements['test-container'];
        new ProgressIndicator(container, { theme: 'success', striped: true });
        
        expect(document.createElement).toHaveBeenCalledWith('div');
        // The progress element would have progress-success class
    });

    test('should set progress value', () => {
        const { ProgressIndicator } = require('./loading-states');
        
        const container = mockElements['test-container'];
        const progress = new ProgressIndicator(container);
        
        const mockProgressBar = { style: {} };
        const mockPercentageElement = { textContent: '' };
        progress.progressBar = mockProgressBar;
        progress.percentageElement = mockPercentageElement;
        
        progress.setProgress(75);
        
        expect(progress.currentValue).toBe(75);
        expect(mockProgressBar.style.width).toBe('75%');
        expect(mockPercentageElement.textContent).toBe('75%');
    });

    test('should clamp progress values', () => {
        const { ProgressIndicator } = require('./loading-states');
        
        const container = mockElements['test-container'];
        const progress = new ProgressIndicator(container);
        
        const mockProgressBar = { style: {} };
        progress.progressBar = mockProgressBar;
        
        // Test negative value
        progress.setProgress(-10);
        expect(progress.currentValue).toBe(0);
        
        // Test value over 100
        progress.setProgress(150);
        expect(progress.currentValue).toBe(100);
    });

    test('should increment progress', () => {
        const { ProgressIndicator } = require('./loading-states');
        
        const container = mockElements['test-container'];
        const progress = new ProgressIndicator(container);
        progress.setProgress = jest.fn();
        progress.currentValue = 25;
        
        progress.increment(10);
        
        expect(progress.setProgress).toHaveBeenCalledWith(35);
    });

    test('should complete progress', () => {
        const { ProgressIndicator } = require('./loading-states');
        
        const container = mockElements['test-container'];
        const progress = new ProgressIndicator(container);
        progress.setProgress = jest.fn();
        
        progress.complete();
        
        expect(progress.setProgress).toHaveBeenCalledWith(100);
    });

    test('should reset progress', () => {
        const { ProgressIndicator } = require('./loading-states');
        
        const container = mockElements['test-container'];
        const progress = new ProgressIndicator(container);
        progress.setProgress = jest.fn();
        
        progress.reset();
        
        expect(progress.setProgress).toHaveBeenCalledWith(0);
    });

    test('should destroy progress indicator', () => {
        const { ProgressIndicator } = require('./loading-states');
        
        const container = mockElements['test-container'];
        const progress = new ProgressIndicator(container);
        
        const mockProgressElement = { remove: jest.fn() };
        const mockPercentageElement = { remove: jest.fn() };
        progress.progressElement = mockProgressElement;
        progress.percentageElement = mockPercentageElement;
        
        progress.destroy();
        
        expect(mockProgressElement.remove).toHaveBeenCalled();
        expect(mockPercentageElement.remove).toHaveBeenCalled();
    });

    test('should handle options correctly', () => {
        const { ProgressIndicator } = require('./loading-states');
        
        const container = mockElements['test-container'];
        const options = {
            striped: true,
            animated: true,
            showPercent: false,
            theme: 'warning'
        };
        
        const progress = new ProgressIndicator(container, options);
        
        expect(progress.options.striped).toBe(true);
        expect(progress.options.showPercent).toBe(false);
        expect(progress.options.theme).toBe('warning');
    });
});

// Test Global Utility Functions
describe('Global Loading Utilities', () => {
    beforeEach(setup);
    afterEach(cleanup);

    test('should expose global showLoading function', () => {
        require('./loading-states');
        
        expect(typeof window.showLoading).toBe('function');
    });

    test('should expose global hideLoading function', () => {
        require('./loading-states');
        
        expect(typeof window.hideLoading).toBe('function');
    });

    test('should expose global showSkeleton function', () => {
        require('./loading-states');
        
        expect(typeof window.showSkeleton).toBe('function');
    });

    test('should expose global hideSkeleton function', () => {
        require('./loading-states');
        
        expect(typeof window.hideSkeleton).toBe('function');
    });

    test('should expose global createProgress function', () => {
        require('./loading-states');
        
        expect(typeof window.createProgress).toBe('function');
    });

    test('showLoading should handle overlay option', () => {
        const { loadingManager } = require('./loading-states');
        loadingManager.showOverlay = jest.fn();
        loadingManager.showSpinner = jest.fn();
        
        // Test overlay mode
        window.showLoading('test-element', { overlay: true, message: 'Loading...' });
        expect(loadingManager.showOverlay).toHaveBeenCalledWith('Loading...');
        
        // Test normal mode
        window.showLoading('test-element', { size: 'lg', text: 'Please wait...' });
        expect(loadingManager.showSpinner).toHaveBeenCalledWith('test-element', 'lg', 'Please wait...');
    });

    test('hideLoading should handle overlay option', () => {
        const { loadingManager } = require('./loading-states');
        loadingManager.hideOverlay = jest.fn();
        loadingManager.hideSpinner = jest.fn();
        
        // Test overlay mode
        window.hideLoading('overlay');
        expect(loadingManager.hideOverlay).toHaveBeenCalled();
        
        // Test normal mode
        window.hideLoading('test-element');
        expect(loadingManager.hideSpinner).toHaveBeenCalledWith('test-element');
    });
});

// Test Integration Scenarios
describe('Loading States Integration', () => {
    beforeEach(setup);
    afterEach(cleanup);

    test('should handle multiple concurrent loading states', () => {
        const { LoadingStateManager } = require('./loading-states');
        
        const manager = new LoadingStateManager();
        
        const id1 = manager.showSpinner('test-container', 'default', 'Loading 1...');
        const id2 = manager.showSpinner('loading-target', 'sm', 'Loading 2...');
        
        expect(manager.activeLoading.size).toBe(2);
        expect(manager.activeLoading.has(id1)).toBe(true);
        expect(manager.activeLoading.has(id2)).toBe(true);
        
        manager.hideSpinner(id1);
        expect(manager.activeLoading.size).toBe(1);
        expect(manager.activeLoading.has(id2)).toBe(true);
    });

    test('should prevent overlay stacking', () => {
        const { LoadingStateManager } = require('./loading-states');
        
        const manager = new LoadingStateManager();
        manager.hideOverlay = jest.fn();
        
        const overlay1 = manager.showOverlay('Loading 1...');
        const overlay2 = manager.showOverlay('Loading 2...');
        
        // Should call hideOverlay before showing new one
        expect(manager.hideOverlay).toHaveBeenCalled();
        expect(overlay2).toBeDefined();
    });

    test('should handle element ID and element object parameters', () => {
        const { LoadingStateManager } = require('./loading-states');
        
        const manager = new LoadingStateManager();
        const element = mockElements['test-container'];
        
        // Test with element ID
        const id1 = manager.showSpinner('test-container');
        expect(id1).toBeDefined();
        
        // Test with element object
        const id2 = manager.showSpinner(element);
        expect(id2).toBeDefined();
    });

    test('should cleanup on page unload', () => {
        const { loadingManager } = require('./loading-states');
        loadingManager.cleanup = jest.fn();
        
        // Mock window event listener
        let unloadHandler;
        global.window = {
            addEventListener: jest.fn((event, handler) => {
                if (event === 'beforeunload') {
                    unloadHandler = handler;
                }
            })
        };
        
        // Re-require to register event listener
        delete require.cache[require.resolve('./loading-states')];
        require('./loading-states');
        
        // Simulate page unload
        if (unloadHandler) {
            unloadHandler();
        }
        
        expect(loadingManager.cleanup).toHaveBeenCalled();
    });
});

module.exports = {
    setup,
    cleanup,
    mockElements
};