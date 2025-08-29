// Main JavaScript for Govnogit frontend

// Utility functions
function formatFileSize(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function getFileExtension(filePath) {
    const lastDot = filePath.lastIndexOf('.');
    return lastDot > -1 ? filePath.substring(lastDot + 1).toLowerCase() : '';
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Authentication token management
function getAuthToken() {
    return localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token') || '';
}

function setAuthToken(token, remember = false) {
    if (remember) {
        localStorage.setItem('auth_token', token);
    } else {
        sessionStorage.setItem('auth_token', token);
    }
}

function clearAuthToken() {
    localStorage.removeItem('auth_token');
    sessionStorage.removeItem('auth_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('token_expiry');
}

// Enhanced Toast Notification System
class ToastNotificationSystem {
    constructor() {
        this.container = null;
        this.maxToasts = 5;
        this.defaultDuration = 5000;
        this.init();
    }

    init() {
        // Create toast container if it doesn't exist
        if (!this.container) {
            this.container = document.createElement('div');
            this.container.className = 'toast-container';
            this.container.id = 'toast-container';
            document.body.appendChild(this.container);
        }
    }

    show(message, type = 'info', options = {}) {
        const {
            duration = this.defaultDuration,
            persistent = false,
            action = null,
            actionText = 'Action',
            id = null
        } = options;

        // Remove existing toast with same ID if provided
        if (id) {
            this.remove(id);
        }

        // Limit number of toasts
        while (this.container.children.length >= this.maxToasts) {
            this.container.removeChild(this.container.firstChild);
        }

        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.dataset.toastId = id || Date.now().toString();
        
        const icon = this.getIcon(type);
        
        toast.innerHTML = `
            <div class="toast-content">
                <div class="toast-icon">${icon}</div>
                <div class="toast-body">
                    <div class="toast-message">${escapeHtml(message)}</div>
                    ${action ? `<button class="toast-action" onclick="(${action.toString()})()">${escapeHtml(actionText)}</button>` : ''}
                </div>
                <button class="toast-close" onclick="toastSystem.remove('${toast.dataset.toastId}')">&times;</button>
            </div>
            ${!persistent ? `<div class="toast-progress"><div class="toast-progress-bar"></div></div>` : ''}
        `;

        this.container.appendChild(toast);

        // Trigger animation
        setTimeout(() => toast.classList.add('toast-show'), 10);

        // Auto-remove if not persistent
        if (!persistent && duration > 0) {
            const progressBar = toast.querySelector('.toast-progress-bar');
            if (progressBar) {
                progressBar.style.animationDuration = `${duration}ms`;
            }
            
            setTimeout(() => this.remove(toast.dataset.toastId), duration);
        }

        return toast.dataset.toastId;
    }

    remove(id) {
        const toast = this.container.querySelector(`[data-toast-id="${id}"]`);
        if (toast) {
            toast.classList.add('toast-hide');
            setTimeout(() => {
                if (toast.parentElement) {
                    toast.remove();
                }
            }, 300);
        }
    }

    clear() {
        Array.from(this.container.children).forEach(toast => {
            this.remove(toast.dataset.toastId);
        });
    }

    success(message, options = {}) {
        return this.show(message, 'success', options);
    }

    error(message, options = {}) {
        return this.show(message, 'error', { ...options, duration: 8000 });
    }

    warning(message, options = {}) {
        return this.show(message, 'warning', options);
    }

    info(message, options = {}) {
        return this.show(message, 'info', options);
    }

    loading(message, options = {}) {
        return this.show(message, 'loading', { ...options, persistent: true });
    }

    getIcon(type) {
        const icons = {
            success: '✅',
            error: '❌',
            warning: '⚠️',
            info: 'ℹ️',
            loading: '⏳'
        };
        return icons[type] || icons.info;
    }
}

// Create global toast system instance
const toastSystem = new ToastNotificationSystem();

// Backward compatibility function
function showNotification(message, type = 'info', options = {}) {
    return toastSystem.show(message, type, options);
}

// Copy to clipboard utility
async function copyToClipboard(text) {
    try {
        await navigator.clipboard.writeText(text);
        showNotification('Copied to clipboard!', 'success');
    } catch (err) {
        console.error('Failed to copy to clipboard:', err);
        showNotification('Failed to copy to clipboard', 'error');
    }
}

// Form validation utilities
function validateRepositoryName(name) {
    const pattern = /^[a-zA-Z0-9._-]+$/;
    return pattern.test(name) && name.length > 0 && name.length <= 100;
}

function validateEmail(email) {
    const pattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return pattern.test(email);
}

// Initialize page-specific functionality
document.addEventListener('DOMContentLoaded', function() {
    // Form validation
    const forms = document.querySelectorAll('form');
    forms.forEach(form => {
        form.addEventListener('submit', function(e) {
            const repositoryNameInput = form.querySelector('input[name="name"]');
            if (repositoryNameInput) {
                const name = repositoryNameInput.value.trim();
                if (!validateRepositoryName(name)) {
                    e.preventDefault();
                    showNotification('Repository name can only contain letters, numbers, dots, hyphens, and underscores', 'error');
                    return;
                }
            }
            
            const emailInput = form.querySelector('input[name="email"]');
            if (emailInput) {
                const email = emailInput.value.trim();
                if (email && !validateEmail(email)) {
                    e.preventDefault();
                    showNotification('Please enter a valid email address', 'error');
                    return;
                }
            }
            
            const passwordInput = form.querySelector('input[name="password"]');
            const confirmPasswordInput = form.querySelector('input[name="confirm_password"]');
            if (passwordInput && confirmPasswordInput) {
                if (passwordInput.value !== confirmPasswordInput.value) {
                    e.preventDefault();
                    showNotification('Passwords do not match', 'error');
                    return;
                }
            }
        });
    });
    
    // Auto-focus first input in auth forms
    const authForm = document.querySelector('.auth-form');
    if (authForm) {
        const firstInput = authForm.querySelector('input');
        if (firstInput) {
            firstInput.focus();
        }
    }
    
    // Repository name input formatting
    const repoNameInput = document.querySelector('input[name="name"]');
    if (repoNameInput) {
        repoNameInput.addEventListener('input', function() {
            // Remove invalid characters
            this.value = this.value.replace(/[^a-zA-Z0-9._-]/g, '');
        });
    }
    
    // Handle flash messages auto-hide
    const flashMessages = document.querySelectorAll('.flash-message');
    flashMessages.forEach(message => {
        setTimeout(() => {
            message.style.opacity = '0';
            setTimeout(() => {
                if (message.parentElement) {
                    message.remove();
                }
            }, 300);
        }, 5000);
    });
});

// Global Error Handler
class GlobalErrorHandler {
    constructor() {
        this.setupGlobalHandlers();
        this.retryAttempts = new Map();
        this.maxRetries = 3;
        this.retryDelay = 1000;
    }

    setupGlobalHandlers() {
        // Handle uncaught JavaScript errors
        window.addEventListener('error', (event) => {
            this.handleError({
                type: 'javascript',
                message: event.message,
                filename: event.filename,
                line: event.lineno,
                column: event.colno,
                error: event.error
            });
        });

        // Handle unhandled promise rejections
        window.addEventListener('unhandledrejection', (event) => {
            this.handleError({
                type: 'promise',
                message: 'Unhandled promise rejection',
                error: event.reason
            });
            event.preventDefault(); // Prevent console logging
        });

        // Handle network errors
        window.addEventListener('offline', () => {
            toastSystem.warning('You are now offline. Some features may not work.', {
                id: 'offline-warning',
                persistent: true
            });
        });

        window.addEventListener('online', () => {
            toastSystem.remove('offline-warning');
            toastSystem.success('You are back online!');
        });
    }

    handleError(errorInfo) {
        console.error('Global error caught:', errorInfo);
        
        // Don't show notifications for certain error types in production
        if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
            toastSystem.error(`Error: ${errorInfo.message}`, {
                action: () => console.log('Full error details:', errorInfo),
                actionText: 'Details'
            });
        }

        // Send error to monitoring service (if configured)
        this.reportError(errorInfo);
    }

    reportError(errorInfo) {
        // Here you would send error to your monitoring service
        // For now, we'll just log it
        if (typeof window.gtag === 'function') {
            window.gtag('event', 'exception', {
                description: errorInfo.message,
                fatal: false
            });
        }
    }

    async retry(fn, key, ...args) {
        const attempts = this.retryAttempts.get(key) || 0;
        
        try {
            const result = await fn(...args);
            this.retryAttempts.delete(key);
            return result;
        } catch (error) {
            if (attempts < this.maxRetries && this.isRetryableError(error)) {
                this.retryAttempts.set(key, attempts + 1);
                await this.delay(this.retryDelay * Math.pow(2, attempts));
                return this.retry(fn, key, ...args);
            } else {
                this.retryAttempts.delete(key);
                throw error;
            }
        }
    }

    isRetryableError(error) {
        // Retry on network errors and 5xx server errors
        return error.name === 'TypeError' || // Network errors
               (error.status >= 500 && error.status < 600) ||
               error.status === 429; // Rate limiting
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Create global error handler instance
const errorHandler = new GlobalErrorHandler();

// Enhanced API utilities with comprehensive error handling
async function apiRequest(url, options = {}) {
    const {
        showLoading = false,
        showErrors = true,
        retryKey = null,
        timeout = 30000,
        ...fetchOptions
    } = options;

    const token = getAuthToken();
    const defaultOptions = {
        headers: {
            'Content-Type': 'application/json',
            ...(token && { 'Authorization': `Bearer ${token}` })
        }
    };
    
    const mergedOptions = {
        ...defaultOptions,
        ...fetchOptions,
        headers: {
            ...defaultOptions.headers,
            ...fetchOptions.headers
        }
    };

    let loadingToastId = null;
    if (showLoading) {
        loadingToastId = toastSystem.loading('Loading...');
    }

    const requestFn = async () => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeout);

        try {
            const response = await fetch(url, {
                ...mergedOptions,
                signal: controller.signal
            });

            clearTimeout(timeoutId);

            // Handle authentication errors
            if (response.status === 401) {
                // Try to refresh token first if available
                const refreshToken = localStorage.getItem('refresh_token');
                if (refreshToken && !url.includes('/auth/refresh')) {
                    try {
                        const refreshResponse = await fetch('/auth/refresh', {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json'
                            },
                            body: JSON.stringify({ refresh_token: refreshToken })
                        });
                        
                        if (refreshResponse.ok) {
                            const refreshData = await refreshResponse.json();
                            setAuthToken(refreshData.token, false);
                            if (refreshData.refreshToken) {
                                localStorage.setItem('refresh_token', refreshData.refreshToken);
                            }
                            if (refreshData.expiresIn) {
                                const expiryTime = new Date().getTime() + (refreshData.expiresIn * 1000);
                                localStorage.setItem('token_expiry', expiryTime.toString());
                            }
                            
                            // Retry the original request with new token
                            mergedOptions.headers['Authorization'] = `Bearer ${refreshData.token}`;
                            const retryResponse = await fetch(url, mergedOptions);
                            if (retryResponse.ok) {
                                const contentType = retryResponse.headers.get('content-type');
                                if (contentType && contentType.includes('application/json')) {
                                    return await retryResponse.json();
                                }
                                return await retryResponse.text();
                            }
                        }
                    } catch (refreshError) {
                        console.error('Token refresh failed:', refreshError);
                    }
                }
                
                // If refresh failed or no refresh token, clear auth and redirect
                clearAuthToken();
                localStorage.removeItem('refresh_token');
                localStorage.removeItem('token_expiry');
                toastSystem.error('Session expired. Please log in again.');
                setTimeout(() => {
                    window.location.href = '/login';
                }, 2000);
                return null;
            }

            // Handle different error types
            if (!response.ok) {
                const errorData = await extractErrorData(response);
                const error = new Error(errorData.message || `HTTP error! status: ${response.status}`);
                error.status = response.status;
                error.response = response;
                error.data = errorData;
                throw error;
            }

            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                return await response.json();
            }

            return await response.text();

        } catch (error) {
            clearTimeout(timeoutId);
            
            if (error.name === 'AbortError') {
                const timeoutError = new Error('Request timeout');
                timeoutError.type = 'timeout';
                throw timeoutError;
            }

            throw error;
        }
    };

    try {
        let result;
        if (retryKey) {
            result = await errorHandler.retry(requestFn, retryKey);
        } else {
            result = await requestFn();
        }

        if (loadingToastId) {
            toastSystem.remove(loadingToastId);
        }

        return result;

    } catch (error) {
        if (loadingToastId) {
            toastSystem.remove(loadingToastId);
        }

        if (showErrors) {
            handleApiError(error, url);
        }

        throw error;
    }
}

function extractErrorData(response) {
    try {
        return response.json();
    } catch {
        return { message: response.statusText || 'Unknown error' };
    }
}

function handleApiError(error, url) {
    let message = 'An unexpected error occurred';
    let actionText = null;
    let action = null;

    if (error.type === 'timeout') {
        message = 'Request timed out. Please try again.';
        actionText = 'Retry';
        action = () => window.location.reload();
    } else if (error.name === 'TypeError') {
        message = 'Network error. Please check your connection.';
        actionText = 'Retry';
        action = () => window.location.reload();
    } else if (error.status) {
        switch (error.status) {
            case 400:
                message = error.data?.message || 'Invalid request. Please check your input.';
                break;
            case 403:
                message = 'You do not have permission to perform this action.';
                break;
            case 404:
                message = 'The requested resource was not found.';
                break;
            case 409:
                message = error.data?.message || 'Conflict. The resource already exists or has been modified.';
                break;
            case 422:
                message = error.data?.message || 'Validation error. Please check your input.';
                break;
            case 429:
                message = 'Too many requests. Please wait a moment and try again.';
                break;
            case 500:
                message = 'Internal server error. Please try again later.';
                actionText = 'Report Issue';
                action = () => toastSystem.info('Please contact support if this problem persists.');
                break;
            case 502:
            case 503:
            case 504:
                message = 'Service temporarily unavailable. Please try again later.';
                actionText = 'Retry';
                action = () => window.location.reload();
                break;
            default:
                message = error.data?.message || `Error ${error.status}: ${error.message}`;
        }
    }

    toastSystem.error(message, {
        action,
        actionText,
        duration: 8000
    });
}

// Repository-specific functionality
if (window.location.pathname.includes('/repositories/')) {
    // File icon mapping
    const fileIcons = {
        'js': '📄', 'ts': '📄', 'jsx': '⚛️', 'tsx': '⚛️',
        'vue': '💚', 'html': '🌐', 'css': '🎨', 'scss': '🎨', 'sass': '🎨',
        'json': '📋', 'xml': '📄', 'yaml': '📄', 'yml': '📄',
        'md': '📝', 'txt': '📄', 'readme': '📖',
        'go': '🐹', 'py': '🐍', 'java': '☕', 'cpp': '⚙️', 'c': '⚙️',
        'rs': '🦀', 'php': '🐘', 'rb': '💎', 'sh': '🐚',
        'dockerfile': '🐳', 'gitignore': '🚫', 'license': '📜',
        'png': '🖼️', 'jpg': '🖼️', 'jpeg': '🖼️', 'gif': '🖼️', 'svg': '🖼️',
        'pdf': '📕', 'doc': '📝', 'docx': '📝', 'zip': '📦', 'tar': '📦',
        'sql': '🗃️', 'db': '🗃️', 'sqlite': '🗃️'
    };
    
    window.getFileIcon = function(fileName) {
        const extension = getFileExtension(fileName);
        return fileIcons[extension] || '📄';
    };
}

// Keyboard shortcuts
document.addEventListener('keydown', function(e) {
    // Escape key to close modals
    if (e.key === 'Escape') {
        const modals = document.querySelectorAll('.modal');
        modals.forEach(modal => {
            if (modal.style.display !== 'none') {
                modal.style.display = 'none';
                document.body.style.overflow = 'auto';
            }
        });
    }
    
    // Ctrl/Cmd + K for search (future feature)
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        // TODO: Implement search functionality
    }
});

// Responsive navigation toggle (for mobile)
function toggleMobileNav() {
    const navMenu = document.querySelector('.nav-menu');
    navMenu.classList.toggle('show');
}

// Add mobile nav toggle if screen is small
if (window.innerWidth <= 768) {
    const navContainer = document.querySelector('.nav-container');
    if (navContainer) {
        const toggleButton = document.createElement('button');
        toggleButton.className = 'nav-toggle';
        toggleButton.innerHTML = '☰';
        toggleButton.onclick = toggleMobileNav;
        navContainer.insertBefore(toggleButton, navContainer.querySelector('.nav-menu'));
    }
}

// Window resize handler
window.addEventListener('resize', function() {
    // Handle mobile navigation on resize
    if (window.innerWidth > 768) {
        const navMenu = document.querySelector('.nav-menu');
        if (navMenu) {
            navMenu.classList.remove('show');
        }
    }
});

// Service worker registration (for future PWA features)
if ('serviceWorker' in navigator) {
    window.addEventListener('load', function() {
        // navigator.serviceWorker.register('/sw.js')
        //     .then(function(registration) {
        //         console.log('ServiceWorker registration successful');
        //     })
        //     .catch(function(err) {
        //         console.log('ServiceWorker registration failed');
        //     });
    });
}