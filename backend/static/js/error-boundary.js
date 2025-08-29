/**
 * Error Boundary Components
 * Provides graceful error handling and recovery for UI components
 */

// Error Boundary Class
class ErrorBoundary {
    constructor(container, options = {}) {
        this.container = typeof container === 'string' ? document.getElementById(container) : container;
        this.options = {
            title: 'Something went wrong',
            message: 'An unexpected error occurred. Please try again.',
            showDetails: false,
            showReload: true,
            showReport: false,
            fallback: null,
            onError: null,
            onRecover: null,
            ...options
        };
        
        this.hasError = false;
        this.errorInfo = null;
        this.originalContent = null;
    }

    // Wrap a function with error boundary
    wrap(fn) {
        return async (...args) => {
            try {
                const result = await fn(...args);
                if (this.hasError) {
                    this.recover();
                }
                return result;
            } catch (error) {
                this.handleError(error);
                throw error;
            }
        };
    }

    // Handle error and show error boundary UI
    handleError(error, errorInfo = {}) {
        this.hasError = true;
        this.errorInfo = {
            error,
            timestamp: new Date(),
            userAgent: navigator.userAgent,
            url: window.location.href,
            ...errorInfo
        };

        if (this.options.onError) {
            this.options.onError(this.errorInfo);
        }

        this.showErrorUI();
        this.reportError();
    }

    // Show error boundary UI
    showErrorUI() {
        if (!this.container) return;

        // Store original content if not already stored
        if (!this.originalContent) {
            this.originalContent = this.container.innerHTML;
        }

        const errorId = 'error_' + Date.now();
        const showDetailsId = 'details_' + Date.now();

        const errorUI = `
            <div class="error-boundary" role="alert">
                <div class="error-boundary-icon">⚠️</div>
                <div class="error-boundary-title">${this.options.title}</div>
                <div class="error-boundary-message">${this.options.message}</div>
                
                ${this.options.showDetails ? `
                    <details class="error-details">
                        <summary>Technical Details</summary>
                        <pre class="error-details-content">${this.formatErrorDetails()}</pre>
                    </details>
                ` : ''}
                
                <div class="error-boundary-actions">
                    ${this.options.showReload ? `
                        <button class="btn btn-primary" onclick="window.location.reload()">
                            <span class="btn-icon">🔄</span>
                            Reload Page
                        </button>
                    ` : ''}
                    
                    <button class="btn btn-secondary" onclick="errorBoundaries.get('${errorId}')?.recover()">
                        <span class="btn-icon">↩️</span>
                        Try Again
                    </button>
                    
                    ${this.options.showReport ? `
                        <button class="btn btn-outline" onclick="errorBoundaries.get('${errorId}')?.showReportDialog()">
                            <span class="btn-icon">📝</span>
                            Report Issue
                        </button>
                    ` : ''}
                </div>
            </div>
        `;

        this.container.innerHTML = errorUI;
        this.container.classList.add('error-boundary-container');

        // Store reference for recovery
        window.errorBoundaries = window.errorBoundaries || new Map();
        window.errorBoundaries.set(errorId, this);
    }

    // Recover from error state
    recover() {
        if (!this.hasError || !this.container) return;

        this.hasError = false;
        this.errorInfo = null;

        if (this.originalContent) {
            this.container.innerHTML = this.originalContent;
            this.container.classList.remove('error-boundary-container');
        }

        if (this.options.onRecover) {
            this.options.onRecover();
        }
    }

    // Format error details for display
    formatErrorDetails() {
        if (!this.errorInfo) return '';

        const { error, timestamp, userAgent, url } = this.errorInfo;
        
        return `Error: ${error.message || error}
Time: ${timestamp.toISOString()}
URL: ${url}
User Agent: ${userAgent}
Stack: ${error.stack || 'Not available'}`;
    }

    // Report error to monitoring service
    reportError() {
        if (!this.errorInfo) return;

        // Send to console for development
        console.error('Error Boundary caught error:', this.errorInfo);

        // Send to monitoring service (if configured)
        if (typeof window.gtag === 'function') {
            window.gtag('event', 'exception', {
                description: this.errorInfo.error.message,
                fatal: false
            });
        }

        // You can add other error reporting services here
        // Example: Sentry, LogRocket, etc.
    }

    // Show error report dialog
    showReportDialog() {
        const reportData = {
            error: this.errorInfo.error.message,
            stack: this.errorInfo.error.stack,
            timestamp: this.errorInfo.timestamp.toISOString(),
            url: this.errorInfo.url,
            userAgent: this.errorInfo.userAgent
        };

        toastSystem.info('Error report prepared. Please contact support with the details shown in the console.', {
            action: () => console.log('Error Report:', reportData),
            actionText: 'Show Details'
        });
    }

    // Destroy error boundary
    destroy() {
        this.recover();
        this.originalContent = null;
    }
}

// Network Error Handler
class NetworkErrorHandler {
    constructor() {
        this.retryAttempts = new Map();
        this.offlineQueue = [];
        this.isOnline = navigator.onLine;
        
        this.setupEventListeners();
    }

    setupEventListeners() {
        window.addEventListener('online', () => {
            this.isOnline = true;
            this.processOfflineQueue();
        });

        window.addEventListener('offline', () => {
            this.isOnline = false;
        });
    }

    // Handle network errors with retry logic
    async handleNetworkError(error, operation, context = {}) {
        const operationKey = context.key || operation.name || 'unknown';
        const maxRetries = context.maxRetries || 3;
        const delay = context.delay || 1000;

        if (!this.isOnline) {
            return this.queueForRetry(operation, context);
        }

        const attempts = this.retryAttempts.get(operationKey) || 0;
        
        if (attempts < maxRetries) {
            this.retryAttempts.set(operationKey, attempts + 1);
            
            toastSystem.warning(`Network error. Retrying... (${attempts + 1}/${maxRetries})`, {
                duration: 3000
            });

            await this.delay(delay * Math.pow(2, attempts));
            
            try {
                const result = await operation();
                this.retryAttempts.delete(operationKey);
                return result;
            } catch (retryError) {
                return this.handleNetworkError(retryError, operation, context);
            }
        } else {
            this.retryAttempts.delete(operationKey);
            
            toastSystem.error('Network operation failed after multiple attempts. Please check your connection.', {
                action: () => this.handleNetworkError(error, operation, { ...context, maxRetries: maxRetries + 2 }),
                actionText: 'Retry Now'
            });
            
            throw error;
        }
    }

    // Queue operation for retry when back online
    queueForRetry(operation, context) {
        this.offlineQueue.push({ operation, context });
        
        toastSystem.warning('You are offline. Operation will retry when connection is restored.', {
            persistent: true,
            id: 'offline-queue-notice'
        });
        
        return Promise.reject(new Error('Offline - queued for retry'));
    }

    // Process queued operations when back online
    async processOfflineQueue() {
        toastSystem.remove('offline-queue-notice');
        
        if (this.offlineQueue.length === 0) return;

        toastSystem.info(`Processing ${this.offlineQueue.length} queued operations...`);

        const queue = [...this.offlineQueue];
        this.offlineQueue = [];

        for (const { operation, context } of queue) {
            try {
                await operation();
            } catch (error) {
                console.error('Failed to process queued operation:', error);
            }
        }

        toastSystem.success('All queued operations processed successfully!');
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Form Error Handler
class FormErrorHandler {
    constructor(form) {
        this.form = typeof form === 'string' ? document.getElementById(form) : form;
        this.errors = new Map();
        this.setupValidation();
    }

    setupValidation() {
        if (!this.form) return;

        this.form.addEventListener('submit', (e) => {
            this.clearErrors();
            if (!this.validateForm()) {
                e.preventDefault();
                this.showErrors();
            }
        });

        // Real-time validation
        this.form.addEventListener('input', (e) => {
            if (this.errors.has(e.target.name)) {
                this.validateField(e.target);
            }
        });
    }

    validateForm() {
        let isValid = true;
        const fields = this.form.querySelectorAll('input, select, textarea');
        
        fields.forEach(field => {
            if (!this.validateField(field)) {
                isValid = false;
            }
        });

        return isValid;
    }

    validateField(field) {
        const value = field.value.trim();
        const rules = this.getValidationRules(field);
        
        for (const rule of rules) {
            if (!rule.test(value, field)) {
                this.addError(field.name, rule.message);
                return false;
            }
        }

        this.removeError(field.name);
        return true;
    }

    getValidationRules(field) {
        const rules = [];
        
        if (field.required) {
            rules.push({
                test: (value) => value.length > 0,
                message: 'This field is required'
            });
        }

        if (field.type === 'email') {
            rules.push({
                test: (value) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
                message: 'Please enter a valid email address'
            });
        }

        if (field.minLength) {
            rules.push({
                test: (value) => !value || value.length >= field.minLength,
                message: `Must be at least ${field.minLength} characters`
            });
        }

        if (field.maxLength) {
            rules.push({
                test: (value) => !value || value.length <= field.maxLength,
                message: `Must be no more than ${field.maxLength} characters`
            });
        }

        return rules;
    }

    addError(fieldName, message) {
        this.errors.set(fieldName, message);
    }

    removeError(fieldName) {
        this.errors.delete(fieldName);
        const errorElement = this.form.querySelector(`[data-error-for="${fieldName}"]`);
        if (errorElement) {
            errorElement.remove();
        }
        
        const field = this.form.querySelector(`[name="${fieldName}"]`);
        if (field) {
            field.classList.remove('error');
        }
    }

    clearErrors() {
        this.errors.clear();
        this.form.querySelectorAll('[data-error-for]').forEach(el => el.remove());
        this.form.querySelectorAll('.error').forEach(el => el.classList.remove('error'));
    }

    showErrors() {
        this.errors.forEach((message, fieldName) => {
            const field = this.form.querySelector(`[name="${fieldName}"]`);
            if (field) {
                field.classList.add('error');
                
                const errorElement = document.createElement('div');
                errorElement.className = 'field-error';
                errorElement.dataset.errorFor = fieldName;
                errorElement.textContent = message;
                
                field.parentNode.insertBefore(errorElement, field.nextSibling);
            }
        });
    }
}

// Global instances
const networkErrorHandler = new NetworkErrorHandler();

// Utility functions
window.createErrorBoundary = (container, options) => {
    return new ErrorBoundary(container, options);
};

window.handleNetworkError = (error, operation, context) => {
    return networkErrorHandler.handleNetworkError(error, operation, context);
};

window.createFormErrorHandler = (form) => {
    return new FormErrorHandler(form);
};

// Auto-setup error boundaries for elements with data-error-boundary attribute
document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-error-boundary]').forEach(element => {
        const options = {};
        
        if (element.dataset.errorTitle) options.title = element.dataset.errorTitle;
        if (element.dataset.errorMessage) options.message = element.dataset.errorMessage;
        if (element.dataset.showDetails) options.showDetails = element.dataset.showDetails === 'true';
        if (element.dataset.showReload) options.showReload = element.dataset.showReload === 'true';
        if (element.dataset.showReport) options.showReport = element.dataset.showReport === 'true';
        
        new ErrorBoundary(element, options);
    });
});

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        ErrorBoundary,
        NetworkErrorHandler,
        FormErrorHandler,
        networkErrorHandler
    };
}