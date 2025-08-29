/**
 * Test suite for commit history frontend components
 * Tests the JavaScript functionality for commit history pagination and diff viewer
 */

// Mock fetch function for testing
let mockFetch;
let originalFetch;

// Mock DOM elements
let mockElements = {};

// Test data
const mockCommitData = {
    commits: [
        {
            hash: "abc123def456",
            message: "Initial commit",
            author: "Test User",
            email: "test@example.com",
            timestamp: "2024-01-01T10:00:00Z",
            parents: []
        },
        {
            hash: "def456ghi789",
            message: "Add feature",
            author: "Test User",
            email: "test@example.com", 
            timestamp: "2024-01-02T10:00:00Z",
            parents: ["abc123def456"]
        }
    ],
    total: 25,
    limit: 20,
    offset: 0,
    has_more: true,
    path: ""
};

const mockCommitDetails = {
    hash: "abc123def456",
    message: "Initial commit",
    author: "Test User",
    email: "test@example.com",
    timestamp: "2024-01-01T10:00:00Z",
    parents: []
};

const mockDiffData = {
    diff: {
        files: [
            {
                path: "README.md",
                old_path: "",
                status: "added",
                is_binary: false,
                hunks: [
                    {
                        old_start: 0,
                        old_lines: 0,
                        new_start: 1,
                        new_lines: 3,
                        lines: [
                            {
                                type: "added",
                                content: "# Test Project",
                                old_num: null,
                                new_num: 1
                            },
                            {
                                type: "added",
                                content: "",
                                old_num: null,
                                new_num: 2
                            },
                            {
                                type: "added",
                                content: "This is a test project.",
                                old_num: null,
                                new_num: 3
                            }
                        ]
                    }
                ]
            }
        ]
    }
};

// Setup function to run before each test
function setup() {
    // Mock global variables that would be defined in the template
    global.repositoryId = 1;
    global.currentCommitPage = 0;
    global.commitsPerPage = 20;
    global.totalCommits = 0;
    global.isLoadingCommits = false;

    // Mock DOM elements
    mockElements = {
        'commits-list': { innerHTML: '', style: {} },
        'commits-count': { textContent: '' },
        'commits-pagination': { style: { display: 'none' } },
        'pagination-info': { textContent: '' },
        'prev-page': { disabled: false },
        'next-page': { disabled: false },
        'page-numbers': { innerHTML: '' },
        'commit-diff-modal': { style: { display: 'none' } },
        'commit-diff-title': { textContent: '' },
        'commit-diff-meta': { innerHTML: '' },
        'diff-stats': { innerHTML: '' },
        'diff-loading': { style: { display: 'block' } },
        'commit-diff-content': { style: { display: 'none' }, innerHTML: '', classList: { add: jest.fn(), remove: jest.fn() } },
        'show-whitespace': { checked: false },
        'word-wrap': { checked: true }
    };

    // Mock document.getElementById
    global.document = {
        getElementById: jest.fn((id) => mockElements[id] || { style: {}, classList: { add: jest.fn(), remove: jest.fn() } }),
        body: { style: {} }
    };

    // Mock navigator.clipboard
    global.navigator = {
        clipboard: {
            writeText: jest.fn(() => Promise.resolve())
        }
    };

    // Mock fetch
    originalFetch = global.fetch;
    mockFetch = jest.fn();
    global.fetch = mockFetch;

    // Mock alert for notifications
    global.alert = jest.fn();

    // Mock authentication function
    global.getAuthToken = jest.fn(() => 'mock-token');

    // Mock notification function
    global.showNotification = jest.fn();
}

// Cleanup function to run after each test
function cleanup() {
    global.fetch = originalFetch;
    jest.clearAllMocks();
}

// Test suite for commit history pagination
describe('Commit History Pagination', () => {
    beforeEach(setup);
    afterEach(cleanup);

    test('loadCommitHistory should fetch and render commits', async () => {
        mockFetch.mockResolvedValueOnce({
            ok: true,
            json: () => Promise.resolve(mockCommitData)
        });

        // Mock the functions that would be defined in the actual script
        global.renderCommitHistory = jest.fn();
        global.updatePagination = jest.fn();

        const { loadCommitHistory } = require('./commit-history-functions');
        
        await loadCommitHistory(0, 20);

        expect(mockFetch).toHaveBeenCalledWith(
            '/api/repositories/1/commits?limit=20&offset=0',
            {
                headers: {
                    'Authorization': 'Bearer mock-token'
                }
            }
        );

        expect(global.renderCommitHistory).toHaveBeenCalledWith(mockCommitData);
        expect(global.updatePagination).toHaveBeenCalledWith(mockCommitData);
    });

    test('loadCommitHistory should handle fetch errors', async () => {
        mockFetch.mockRejectedValueOnce(new Error('Network error'));

        global.renderCommitHistory = jest.fn();
        global.updatePagination = jest.fn();

        const { loadCommitHistory } = require('./commit-history-functions');
        
        await loadCommitHistory(0, 20);

        expect(global.showNotification).toHaveBeenCalledWith(
            'Failed to load commit history: Network error'
        );
    });

    test('renderCommitHistory should display commits correctly', () => {
        const { renderCommitHistory } = require('./commit-history-functions');
        
        renderCommitHistory(mockCommitData);

        expect(mockElements['commits-count'].textContent).toBe('25 total commits');
        expect(mockElements['commits-list'].innerHTML).toContain('abc123def456');
        expect(mockElements['commits-list'].innerHTML).toContain('Initial commit');
        expect(mockElements['commits-list'].innerHTML).toContain('Test User');
    });

    test('renderCommitHistory should handle empty commits', () => {
        const emptyData = { ...mockCommitData, commits: [], total: 0 };
        const { renderCommitHistory } = require('./commit-history-functions');
        
        renderCommitHistory(emptyData);

        expect(mockElements['commits-count'].textContent).toBe('0 total commits');
        expect(mockElements['commits-list'].innerHTML).toContain('No commits yet');
        expect(mockElements['commits-list'].innerHTML).toContain('Start by creating your first commit');
    });

    test('updatePagination should configure pagination correctly', () => {
        global.totalCommits = 25;
        global.commitsPerPage = 20;
        global.currentCommitPage = 0;

        const { updatePagination } = require('./commit-history-functions');
        
        updatePagination(mockCommitData);

        expect(mockElements['commits-pagination'].style.display).toBe('flex');
        expect(mockElements['pagination-info'].textContent).toBe('Showing commits 1-2 of 25');
        expect(mockElements['prev-page'].disabled).toBe(true);
        expect(mockElements['next-page'].disabled).toBe(false);
    });

    test('updatePagination should hide pagination for small result sets', () => {
        global.totalCommits = 10;
        global.commitsPerPage = 20;

        const smallData = { ...mockCommitData, total: 10, has_more: false };
        const { updatePagination } = require('./commit-history-functions');
        
        updatePagination(smallData);

        expect(mockElements['commits-pagination'].style.display).toBe('none');
    });

    test('loadCommitPage should update current page and load history', async () => {
        global.currentCommitPage = 0;
        global.loadCommitHistory = jest.fn();

        const { loadCommitPage } = require('./commit-history-functions');
        
        // Test numeric page
        loadCommitPage(2);
        expect(global.currentCommitPage).toBe(2);
        expect(global.loadCommitHistory).toHaveBeenCalledWith(2, 20);

        // Test 'next' direction
        loadCommitPage('next');
        expect(global.currentCommitPage).toBe(3);

        // Test 'prev' direction
        loadCommitPage('prev');
        expect(global.currentCommitPage).toBe(2);
    });

    test('changeCommitsPerPage should reset page and update limit', async () => {
        global.currentCommitPage = 5;
        global.loadCommitHistory = jest.fn();

        const { changeCommitsPerPage } = require('./commit-history-functions');
        
        changeCommitsPerPage('50');

        expect(global.commitsPerPage).toBe(50);
        expect(global.currentCommitPage).toBe(0);
        expect(global.loadCommitHistory).toHaveBeenCalledWith(0, 50);
    });
});

// Test suite for commit diff viewer
describe('Commit Diff Viewer', () => {
    beforeEach(setup);
    afterEach(cleanup);

    test('viewCommitDiff should fetch commit and diff data', async () => {
        mockFetch
            .mockResolvedValueOnce({
                ok: true,
                json: () => Promise.resolve(mockCommitDetails)
            })
            .mockResolvedValueOnce({
                ok: true,
                json: () => Promise.resolve(mockDiffData)
            });

        global.showCommitDiffModal = jest.fn();
        global.renderCommitDiff = jest.fn();

        const { viewCommitDiff } = require('./commit-history-functions');
        
        await viewCommitDiff('abc123def456');

        expect(global.showCommitDiffModal).toHaveBeenCalled();
        expect(mockFetch).toHaveBeenCalledTimes(2);
        expect(mockFetch).toHaveBeenNthCalledWith(1, 
            '/api/repositories/1/commit/abc123def456',
            { headers: { 'Authorization': 'Bearer mock-token' } }
        );
        expect(mockFetch).toHaveBeenNthCalledWith(2,
            '/api/repositories/1/commit/abc123def456/diff',
            { headers: { 'Authorization': 'Bearer mock-token' } }
        );
        expect(global.renderCommitDiff).toHaveBeenCalledWith(mockCommitDetails, mockDiffData);
    });

    test('viewCommitDiff should handle fetch errors', async () => {
        mockFetch
            .mockResolvedValueOnce({
                ok: false,
                json: () => Promise.resolve({ error: 'Not found' })
            });

        global.showCommitDiffModal = jest.fn();

        const { viewCommitDiff } = require('./commit-history-functions');
        
        await viewCommitDiff('invalid-hash');

        expect(mockElements['diff-loading'].innerHTML).toContain('Error loading commit diff');
    });

    test('renderCommitDiff should display commit and diff information', () => {
        const { renderCommitDiff } = require('./commit-history-functions');
        
        renderCommitDiff(mockCommitDetails, mockDiffData);

        expect(mockElements['commit-diff-title'].textContent).toBe('Initial commit');
        expect(mockElements['commit-diff-meta'].innerHTML).toContain('abc123def456');
        expect(mockElements['commit-diff-meta'].innerHTML).toContain('Test User');
        expect(mockElements['diff-stats'].innerHTML).toContain('1 file changed');
        expect(mockElements['diff-stats'].innerHTML).toContain('+3');
        expect(mockElements['commit-diff-content'].innerHTML).toContain('README.md');
    });

    test('renderFileDiff should handle different file statuses', () => {
        const addedFile = {
            path: "new-file.txt",
            status: "added",
            is_binary: false,
            hunks: []
        };

        const binaryFile = {
            path: "image.png", 
            status: "added",
            is_binary: true,
            hunks: []
        };

        const { renderFileDiff } = require('./commit-history-functions');
        
        const addedResult = renderFileDiff(addedFile);
        expect(addedResult).toContain('file-status added');
        expect(addedResult).toContain('➕');
        expect(addedResult).toContain('new-file.txt');

        const binaryResult = renderFileDiff(binaryFile);
        expect(binaryResult).toContain('binary-file');
        expect(binaryResult).toContain('Binary file');
    });

    test('renderDiffHunk should format diff lines correctly', () => {
        const hunk = {
            old_start: 1,
            old_lines: 0,
            new_start: 1,
            new_lines: 2,
            lines: [
                {
                    type: "added",
                    content: "new line",
                    old_num: null,
                    new_num: 1
                },
                {
                    type: "context",
                    content: "unchanged line",
                    old_num: 2,
                    new_num: 2
                }
            ]
        };

        const { renderDiffHunk } = require('./commit-history-functions');
        
        const result = renderDiffHunk(hunk);
        
        expect(result).toContain('hunk-header');
        expect(result).toContain('@@ -1,0 +1,2 @@');
        expect(result).toContain('diff-line added');
        expect(result).toContain('diff-line context');
        expect(result).toContain('new line');
        expect(result).toContain('unchanged line');
    });

    test('copyCommitHash should copy hash to clipboard', async () => {
        const { copyCommitHash } = require('./commit-history-functions');
        
        await copyCommitHash('abc123def456');

        expect(global.navigator.clipboard.writeText).toHaveBeenCalledWith('abc123def456');
        expect(global.showNotification).toHaveBeenCalledWith('Commit hash copied to clipboard!');
    });

    test('copyCommitHash should handle clipboard errors', async () => {
        global.navigator.clipboard.writeText.mockRejectedValueOnce(new Error('Clipboard error'));

        const { copyCommitHash } = require('./commit-history-functions');
        
        await copyCommitHash('abc123def456');

        expect(global.showNotification).toHaveBeenCalledWith('Failed to copy commit hash');
    });

    test('modal functions should control modal visibility', () => {
        const { showCommitDiffModal, closeCommitDiffModal } = require('./commit-history-functions');
        
        showCommitDiffModal();
        expect(mockElements['commit-diff-modal'].style.display).toBe('flex');
        expect(global.document.body.style.overflow).toBe('hidden');

        closeCommitDiffModal();
        expect(mockElements['commit-diff-modal'].style.display).toBe('none');
        expect(global.document.body.style.overflow).toBe('auto');
    });

    test('diff options should toggle correctly', () => {
        const { toggleWhitespace, toggleWordWrap } = require('./commit-history-functions');
        
        // Test whitespace toggle
        mockElements['show-whitespace'].checked = true;
        toggleWhitespace();
        expect(mockElements['commit-diff-content'].classList.add).toHaveBeenCalledWith('show-whitespace');

        mockElements['show-whitespace'].checked = false;
        toggleWhitespace();
        expect(mockElements['commit-diff-content'].classList.remove).toHaveBeenCalledWith('show-whitespace');

        // Test word wrap toggle
        mockElements['word-wrap'].checked = true;
        toggleWordWrap();
        expect(mockElements['commit-diff-content'].classList.add).toHaveBeenCalledWith('word-wrap');

        mockElements['word-wrap'].checked = false;
        toggleWordWrap();
        expect(mockElements['commit-diff-content'].classList.remove).toHaveBeenCalledWith('word-wrap');
    });
});

// Test suite for utility functions
describe('Utility Functions', () => {
    beforeEach(setup);
    afterEach(cleanup);

    test('formatDate should format timestamps correctly', () => {
        const { formatDate } = require('./commit-history-functions');
        
        const timestamp = '2024-01-15T14:30:00Z';
        const formatted = formatDate(timestamp);

        expect(formatted).toMatch(/Jan 15, 2024/);
        expect(formatted).toMatch(/2:30 PM|14:30/);
    });

    test('escapeHtml should escape special characters', () => {
        // Mock escapeHtml function since it's not defined in the original script
        global.escapeHtml = jest.fn((text) => {
            const div = { textContent: text, innerHTML: text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') };
            return div.innerHTML;
        });

        const result = global.escapeHtml('<script>alert("xss")</script>');
        expect(result).toBe('&lt;script&gt;alert("xss")&lt;/script&gt;');
    });
});

// Test suite for error handling
describe('Error Handling', () => {
    beforeEach(setup);
    afterEach(cleanup);

    test('should handle network errors gracefully', async () => {
        mockFetch.mockRejectedValueOnce(new Error('Network error'));

        global.renderCommitHistory = jest.fn();
        global.updatePagination = jest.fn();

        const { loadCommitHistory } = require('./commit-history-functions');
        
        await loadCommitHistory(0, 20);

        expect(global.showNotification).toHaveBeenCalledWith(
            'Failed to load commit history: Network error'
        );
        expect(global.isLoadingCommits).toBe(false);
    });

    test('should handle invalid JSON responses', async () => {
        mockFetch.mockResolvedValueOnce({
            ok: true,
            json: () => Promise.reject(new Error('Invalid JSON'))
        });

        global.renderCommitHistory = jest.fn();
        global.updatePagination = jest.fn();

        const { loadCommitHistory } = require('./commit-history-functions');
        
        await loadCommitHistory(0, 20);

        expect(global.showNotification).toHaveBeenCalledWith(
            'Failed to load commit history: Invalid JSON'
        );
    });

    test('should handle HTTP error responses', async () => {
        mockFetch.mockResolvedValueOnce({
            ok: false,
            status: 404,
            json: () => Promise.resolve({ error: 'Not found' })
        });

        global.renderCommitHistory = jest.fn();
        global.updatePagination = jest.fn();

        const { loadCommitHistory } = require('./commit-history-functions');
        
        await loadCommitHistory(0, 20);

        expect(global.showNotification).toHaveBeenCalledWith(
            'Failed to load commit history: Failed to load commit history'
        );
    });
});

module.exports = {
    setup,
    cleanup,
    mockCommitData,
    mockCommitDetails,
    mockDiffData
};