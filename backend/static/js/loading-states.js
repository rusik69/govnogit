/**
 * Loading States and UI Components
 * Provides utilities for managing loading states, spinners, skeletons, and progress indicators
 */

// Loading State Manager
class LoadingStateManager {
    constructor() {
        this.activeLoading = new Set();
        this.loadingOverlay = null;
    }

    // Show loading spinner inline
    showSpinner(element, size = 'default', text = '') {
        if (typeof element === 'string') {
            element = document.getElementById(element);
        }
        
        if (!element) return null;

        const loadingId = this.generateId();
        const sizeClass = size === 'sm' ? 'spinner-sm' : size === 'lg' ? 'spinner-lg' : '';
        
        const spinnerHtml = `
            <div class="loading-spinner" data-loading-id="${loadingId}">
                <div class="spinner ${sizeClass}"></div>
                ${text ? `<span>${text}</span>` : ''}
            </div>
        `;

        // Store original content
        if (!element.dataset.originalContent) {
            element.dataset.originalContent = element.innerHTML;
        }

        element.innerHTML = spinnerHtml;
        element.classList.add('loading-state');
        this.activeLoading.add(loadingId);

        return loadingId;
    }

    // Hide loading spinner and restore content
    hideSpinner(elementOrId) {
        let element, loadingId;

        if (typeof elementOrId === 'string') {
            // Could be element ID or loading ID
            element = document.getElementById(elementOrId);
            if (!element) {
                // Try to find by loading ID
                const spinnerElement = document.querySelector(`[data-loading-id="${elementOrId}"]`);
                if (spinnerElement) {
                    element = spinnerElement.closest('[data-original-content]');
                    loadingId = elementOrId;
                }
            }
        } else {
            element = elementOrId;
        }

        if (!element) return;

        if (!loadingId) {
            const spinner = element.querySelector('[data-loading-id]');
            loadingId = spinner?.dataset.loadingId;
        }

        if (element.dataset.originalContent) {
            element.innerHTML = element.dataset.originalContent;
            delete element.dataset.originalContent;
        }

        element.classList.remove('loading-state');
        
        if (loadingId) {
            this.activeLoading.delete(loadingId);
        }
    }

    // Show full-screen loading overlay
    showOverlay(message = 'Loading...') {
        this.hideOverlay(); // Remove existing overlay

        this.loadingOverlay = document.createElement('div');
        this.loadingOverlay.className = 'loading-overlay';
        this.loadingOverlay.innerHTML = `
            <div class="loading-overlay-content">
                <div class="spinner spinner-lg"></div>
                <div class="loading-message">${message}</div>
            </div>
        `;

        document.body.appendChild(this.loadingOverlay);
        document.body.style.overflow = 'hidden';

        return this.loadingOverlay;
    }

    // Hide full-screen loading overlay
    hideOverlay() {
        if (this.loadingOverlay) {
            this.loadingOverlay.remove();
            this.loadingOverlay = null;
            document.body.style.overflow = '';
        }
    }

    // Update overlay message
    updateOverlayMessage(message) {
        if (this.loadingOverlay) {
            const messageElement = this.loadingOverlay.querySelector('.loading-message');
            if (messageElement) {
                messageElement.textContent = message;
            }
        }
    }

    // Generate unique ID for loading states
    generateId() {
        return 'loading_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    // Clean up all active loading states
    cleanup() {
        this.hideOverlay();
        
        this.activeLoading.forEach(loadingId => {
            const element = document.querySelector(`[data-loading-id="${loadingId}"]`);
            if (element) {
                const parent = element.closest('[data-original-content]');
                if (parent) {
                    this.hideSpinner(parent);
                }
            }
        });

        this.activeLoading.clear();
    }
}

// Skeleton Loading Utilities
class SkeletonLoader {
    static createSkeleton(type, count = 1, container = null) {
        const skeletons = [];

        for (let i = 0; i < count; i++) {
            const skeleton = document.createElement('div');
            skeleton.className = `skeleton skeleton-${type}`;
            skeletons.push(skeleton);

            if (container) {
                if (typeof container === 'string') {
                    container = document.getElementById(container);
                }
                container.appendChild(skeleton);
            }
        }

        return count === 1 ? skeletons[0] : skeletons;
    }

    static createTextSkeleton(lines = 3, container = null) {
        const wrapper = document.createElement('div');
        wrapper.className = 'skeleton-text-wrapper';

        for (let i = 0; i < lines; i++) {
            const line = document.createElement('div');
            line.className = 'skeleton skeleton-text';
            
            // Vary the width of the last line
            if (i === lines - 1 && lines > 1) {
                line.style.width = Math.random() * 40 + 40 + '%';
            }
            
            wrapper.appendChild(line);
        }

        if (container) {
            if (typeof container === 'string') {
                container = document.getElementById(container);
            }
            container.appendChild(wrapper);
        }

        return wrapper;
    }

    static createCardSkeleton(container = null) {
        const card = document.createElement('div');
        card.className = 'skeleton-card-wrapper';
        card.innerHTML = `
            <div class="skeleton skeleton-card"></div>
            <div style="padding: 1rem;">
                <div class="skeleton skeleton-text" style="width: 80%; margin-bottom: 0.5rem;"></div>
                <div class="skeleton skeleton-text" style="width: 60%; margin-bottom: 0.5rem;"></div>
                <div class="skeleton skeleton-text" style="width: 40%;"></div>
            </div>
        `;

        if (container) {
            if (typeof container === 'string') {
                container = document.getElementById(container);
            }
            container.appendChild(card);
        }

        return card;
    }

    static createCommitSkeleton(container = null) {
        const commit = document.createElement('div');
        commit.className = 'commit-item skeleton-commit';
        commit.innerHTML = `
            <div class="commit-info">
                <div class="skeleton skeleton-text" style="width: 70%; margin-bottom: 0.5rem;"></div>
                <div class="commit-meta">
                    <div class="skeleton skeleton-text" style="width: 100px; height: 0.75rem;"></div>
                    <div class="skeleton skeleton-text" style="width: 120px; height: 0.75rem;"></div>
                    <div class="skeleton skeleton-text" style="width: 80px; height: 0.75rem;"></div>
                </div>
            </div>
            <div class="commit-actions">
                <div class="skeleton skeleton-button"></div>
                <div class="skeleton skeleton-button"></div>
            </div>
        `;

        if (container) {
            if (typeof container === 'string') {
                container = document.getElementById(container);
            }
            container.appendChild(commit);
        }

        return commit;
    }

    static showSkeleton(element, type, options = {}) {
        if (typeof element === 'string') {
            element = document.getElementById(element);
        }

        if (!element) return;

        // Store original content
        if (!element.dataset.originalContent) {
            element.dataset.originalContent = element.innerHTML;
        }

        element.classList.add('skeleton-loading');

        const { count = 1, lines = 3 } = options;

        switch (type) {
            case 'text':
                this.createTextSkeleton(lines, element);
                break;
            case 'card':
                for (let i = 0; i < count; i++) {
                    this.createCardSkeleton(element);
                }
                break;
            case 'commit':
                for (let i = 0; i < count; i++) {
                    this.createCommitSkeleton(element);
                }
                break;
            default:
                this.createSkeleton(type, count, element);
        }
    }

    static hideSkeleton(element) {
        if (typeof element === 'string') {
            element = document.getElementById(element);
        }

        if (!element) return;

        if (element.dataset.originalContent) {
            element.innerHTML = element.dataset.originalContent;
            delete element.dataset.originalContent;
        }

        element.classList.remove('skeleton-loading');
    }
}

// Progress Indicator Utilities
class ProgressIndicator {
    constructor(container, options = {}) {
        this.container = typeof container === 'string' ? document.getElementById(container) : container;
        this.options = {
            striped: false,
            animated: false,
            showPercent: true,
            theme: 'primary',
            ...options
        };
        
        this.progressElement = null;
        this.progressBar = null;
        this.percentageElement = null;
        this.currentValue = 0;
        
        this.init();
    }

    init() {
        if (!this.container) return;

        const classes = ['progress'];
        if (this.options.theme !== 'primary') {
            classes.push(`progress-${this.options.theme}`);
        }

        this.progressElement = document.createElement('div');
        this.progressElement.className = classes.join(' ');

        const barClasses = ['progress-bar'];
        if (this.options.striped) barClasses.push('progress-bar-striped');

        this.progressBar = document.createElement('div');
        this.progressBar.className = barClasses.join(' ');
        this.progressBar.style.width = '0%';

        if (this.options.showPercent) {
            this.percentageElement = document.createElement('span');
            this.percentageElement.className = 'progress-percentage';
            this.percentageElement.textContent = '0%';
            this.percentageElement.style.marginLeft = '0.5rem';
        }

        this.progressElement.appendChild(this.progressBar);
        this.container.appendChild(this.progressElement);
        
        if (this.percentageElement) {
            this.container.appendChild(this.percentageElement);
        }
    }

    setProgress(value) {
        this.currentValue = Math.max(0, Math.min(100, value));
        
        if (this.progressBar) {
            this.progressBar.style.width = `${this.currentValue}%`;
        }
        
        if (this.percentageElement) {
            this.percentageElement.textContent = `${Math.round(this.currentValue)}%`;
        }
    }

    increment(amount = 1) {
        this.setProgress(this.currentValue + amount);
    }

    complete() {
        this.setProgress(100);
    }

    reset() {
        this.setProgress(0);
    }

    destroy() {
        if (this.progressElement) {
            this.progressElement.remove();
        }
        if (this.percentageElement) {
            this.percentageElement.remove();
        }
    }
}

// Global loading state manager instance
const loadingManager = new LoadingStateManager();

// Utility functions for easier access
window.showLoading = (element, options = {}) => {
    const { size = 'default', text = '', overlay = false, message = 'Loading...' } = options;
    
    if (overlay) {
        return loadingManager.showOverlay(message);
    } else {
        return loadingManager.showSpinner(element, size, text);
    }
};

window.hideLoading = (elementOrId) => {
    if (elementOrId === true || elementOrId === 'overlay') {
        loadingManager.hideOverlay();
    } else {
        loadingManager.hideSpinner(elementOrId);
    }
};

window.showSkeleton = (element, type, options) => {
    SkeletonLoader.showSkeleton(element, type, options);
};

window.hideSkeleton = (element) => {
    SkeletonLoader.hideSkeleton(element);
};

window.createProgress = (container, options) => {
    return new ProgressIndicator(container, options);
};

// Clean up loading states when page unloads
window.addEventListener('beforeunload', () => {
    loadingManager.cleanup();
});

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        LoadingStateManager,
        SkeletonLoader,
        ProgressIndicator,
        loadingManager
    };
}