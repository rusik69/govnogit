/**
 * Screen Reader Utilities
 * 
 * This utility provides functions to enhance screen reader accessibility
 * and keyboard navigation support for the theme system.
 */

/**
 * Announce a message to screen readers
 * @param {string} message - The message to announce
 * @param {string} priority - The announcement priority ('polite' or 'assertive')
 * @param {number} delay - Delay before removing the announcement element (ms)
 */
function announceToScreenReader(message, priority = 'polite', delay = 1000) {
  if (!message || typeof message !== 'string') {
    return;
  }

  // Create announcement element
  const announcement = document.createElement('div');
  announcement.setAttribute('aria-live', priority);
  announcement.setAttribute('aria-atomic', 'true');
  announcement.className = 'sr-only';
  announcement.textContent = message;
  
  // Add to DOM
  document.body.appendChild(announcement);
  
  // Remove after delay to prevent DOM pollution
  setTimeout(() => {
    if (announcement.parentNode) {
      document.body.removeChild(announcement);
    }
  }, delay);
}

/**
 * Announce theme changes to screen readers
 * @param {string} newTheme - The new theme name
 * @param {string} previousTheme - The previous theme name (optional)
 */
function announceThemeChange(newTheme, previousTheme = null) {
  let message;
  
  if (newTheme === 'high-contrast' || newTheme === 'high-contrast-dark') {
    message = `High contrast mode enabled. Theme changed to ${newTheme.replace('-', ' ')}.`;
  } else if (previousTheme && (previousTheme === 'high-contrast' || previousTheme === 'high-contrast-dark')) {
    message = `High contrast mode disabled. Theme changed to ${newTheme}.`;
  } else {
    message = `Theme changed to ${newTheme} mode.`;
  }
  
  announceToScreenReader(message, 'polite');
}

/**
 * Announce loading states to screen readers
 * @param {boolean} isLoading - Whether something is loading
 * @param {string} context - Context of what is loading (optional)
 */
function announceLoadingState(isLoading, context = '') {
  const message = isLoading 
    ? `Loading${context ? ` ${context}` : ''}...`
    : `${context ? `${context} ` : ''}Loading complete.`;
  
  announceToScreenReader(message, 'polite');
}

/**
 * Announce error states to screen readers
 * @param {string} errorMessage - The error message
 * @param {string} context - Context of the error (optional)
 */
function announceError(errorMessage, context = '') {
  const message = context 
    ? `Error in ${context}: ${errorMessage}`
    : `Error: ${errorMessage}`;
  
  announceToScreenReader(message, 'assertive');
}

/**
 * Announce success states to screen readers
 * @param {string} successMessage - The success message
 * @param {string} context - Context of the success (optional)
 */
function announceSuccess(successMessage, context = '') {
  const message = context 
    ? `Success in ${context}: ${successMessage}`
    : `Success: ${successMessage}`;
  
  announceToScreenReader(message, 'polite');
}

/**
 * Enhanced keyboard navigation handler
 * @param {Event} event - The keyboard event
 * @param {Object} handlers - Object containing key handlers
 * @param {Object} options - Configuration options
 */
function handleKeyboardNavigation(event, handlers = {}, options = {}) {
  const {
    preventDefault = true,
    stopPropagation = false,
    enableArrowKeys = false,
    enableTabNavigation = true,
    enableEscapeKey = true
  } = options;

  const key = event.key;
  const keyCode = event.keyCode || event.which;

  // Handle specific keys
  switch (key) {
    case 'Enter':
    case ' ':
      if (handlers.activate && (key === 'Enter' || key === ' ')) {
        if (preventDefault) event.preventDefault();
        if (stopPropagation) event.stopPropagation();
        handlers.activate(event);
      }
      break;

    case 'Escape':
      if (enableEscapeKey && handlers.escape) {
        if (preventDefault) event.preventDefault();
        if (stopPropagation) event.stopPropagation();
        handlers.escape(event);
      }
      break;

    case 'Tab':
      if (enableTabNavigation && handlers.tab) {
        // Don't prevent default for Tab to maintain normal tab navigation
        handlers.tab(event);
      }
      break;

    case 'ArrowUp':
    case 'ArrowDown':
    case 'ArrowLeft':
    case 'ArrowRight':
      if (enableArrowKeys) {
        if (preventDefault) event.preventDefault();
        if (stopPropagation) event.stopPropagation();
        
        if (handlers.arrow) {
          handlers.arrow(event, key);
        } else {
          // Individual arrow key handlers
          switch (key) {
            case 'ArrowUp':
              handlers.arrowUp && handlers.arrowUp(event);
              break;
            case 'ArrowDown':
              handlers.arrowDown && handlers.arrowDown(event);
              break;
            case 'ArrowLeft':
              handlers.arrowLeft && handlers.arrowLeft(event);
              break;
            case 'ArrowRight':
              handlers.arrowRight && handlers.arrowRight(event);
              break;
          }
        }
      }
      break;

    case 'Home':
      if (handlers.home) {
        if (preventDefault) event.preventDefault();
        if (stopPropagation) event.stopPropagation();
        handlers.home(event);
      }
      break;

    case 'End':
      if (handlers.end) {
        if (preventDefault) event.preventDefault();
        if (stopPropagation) event.stopPropagation();
        handlers.end(event);
      }
      break;

    default:
      // Handle other keys if a general handler is provided
      if (handlers.other) {
        handlers.other(event, key);
      }
      break;
  }
}

/**
 * Set up keyboard navigation for theme toggle
 * @param {HTMLElement} element - The element to add keyboard navigation to
 * @param {Function} toggleCallback - Callback function for toggle action
 * @param {Object} options - Configuration options
 */
function setupThemeToggleKeyboard(element, toggleCallback, options = {}) {
  if (!element || typeof toggleCallback !== 'function') {
    return;
  }

  const keyboardHandler = (event) => {
    handleKeyboardNavigation(event, {
      activate: () => {
        toggleCallback();
        announceToScreenReader('Theme toggle activated', 'polite');
      }
    }, {
      preventDefault: true,
      ...options
    });
  };

  element.addEventListener('keydown', keyboardHandler);

  // Return cleanup function
  return () => {
    element.removeEventListener('keydown', keyboardHandler);
  };
}

/**
 * Enhance element with ARIA attributes for better accessibility
 * @param {HTMLElement} element - The element to enhance
 * @param {Object} attributes - ARIA attributes to add
 */
function enhanceWithARIA(element, attributes = {}) {
  if (!element) return;

  Object.entries(attributes).forEach(([key, value]) => {
    if (key.startsWith('aria-') || key.startsWith('role')) {
      element.setAttribute(key, value);
    }
  });
}

/**
 * Create a focus trap for modal dialogs
 * @param {HTMLElement} container - The container element to trap focus within
 * @returns {Object} Object with activate and deactivate methods
 */
function createFocusTrap(container) {
  if (!container) return { activate: () => {}, deactivate: () => {} };

  let isActive = false;
  let previousActiveElement = null;

  const focusableSelectors = [
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    'a[href]',
    '[tabindex]:not([tabindex="-1"])',
    '[contenteditable="true"]'
  ].join(', ');

  function getFocusableElements() {
    return Array.from(container.querySelectorAll(focusableSelectors))
      .filter(el => {
        return el.offsetWidth > 0 && el.offsetHeight > 0 && 
               getComputedStyle(el).visibility !== 'hidden';
      });
  }

  function handleKeyDown(event) {
    if (!isActive || event.key !== 'Tab') return;

    const focusableElements = getFocusableElements();
    if (focusableElements.length === 0) return;

    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    if (event.shiftKey) {
      // Shift + Tab
      if (document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      }
    } else {
      // Tab
      if (document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    }
  }

  function activate() {
    if (isActive) return;

    isActive = true;
    previousActiveElement = document.activeElement;
    
    // Focus first focusable element
    const focusableElements = getFocusableElements();
    if (focusableElements.length > 0) {
      focusableElements[0].focus();
    }

    document.addEventListener('keydown', handleKeyDown);
  }

  function deactivate() {
    if (!isActive) return;

    isActive = false;
    document.removeEventListener('keydown', handleKeyDown);

    // Restore focus to previous element
    if (previousActiveElement && typeof previousActiveElement.focus === 'function') {
      previousActiveElement.focus();
    }
  }

  return { activate, deactivate };
}

/**
 * Manage focus for dropdown menus and similar components
 * @param {HTMLElement} trigger - The trigger element
 * @param {HTMLElement} menu - The menu element
 * @param {Object} options - Configuration options
 */
function setupDropdownKeyboard(trigger, menu, options = {}) {
  const {
    closeOnEscape = true,
    closeOnOutsideClick = true,
    focusFirstItem = true
  } = options;

  let isOpen = false;

  function getMenuItems() {
    return Array.from(menu.querySelectorAll('[role="menuitem"], button, a[href]'))
      .filter(el => !el.disabled && el.offsetWidth > 0 && el.offsetHeight > 0);
  }

  function focusMenuItem(index) {
    const items = getMenuItems();
    if (items[index]) {
      items[index].focus();
    }
  }

  function handleTriggerKeyDown(event) {
    switch (event.key) {
      case 'Enter':
      case ' ':
      case 'ArrowDown':
        event.preventDefault();
        openMenu();
        break;
      case 'ArrowUp':
        event.preventDefault();
        openMenu();
        // Focus last item when opening with ArrowUp
        const items = getMenuItems();
        if (items.length > 0) {
          items[items.length - 1].focus();
        }
        break;
    }
  }

  function handleMenuKeyDown(event) {
    const items = getMenuItems();
    const currentIndex = items.indexOf(document.activeElement);

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        const nextIndex = currentIndex < items.length - 1 ? currentIndex + 1 : 0;
        focusMenuItem(nextIndex);
        break;

      case 'ArrowUp':
        event.preventDefault();
        const prevIndex = currentIndex > 0 ? currentIndex - 1 : items.length - 1;
        focusMenuItem(prevIndex);
        break;

      case 'Home':
        event.preventDefault();
        focusMenuItem(0);
        break;

      case 'End':
        event.preventDefault();
        focusMenuItem(items.length - 1);
        break;

      case 'Escape':
        if (closeOnEscape) {
          event.preventDefault();
          closeMenu();
          trigger.focus();
        }
        break;

      case 'Tab':
        // Allow normal tab behavior but close menu
        closeMenu();
        break;
    }
  }

  function handleOutsideClick(event) {
    if (closeOnOutsideClick && isOpen && 
        !trigger.contains(event.target) && 
        !menu.contains(event.target)) {
      closeMenu();
    }
  }

  function openMenu() {
    if (isOpen) return;

    isOpen = true;
    menu.style.display = 'block';
    menu.setAttribute('aria-hidden', 'false');
    trigger.setAttribute('aria-expanded', 'true');

    if (focusFirstItem) {
      focusMenuItem(0);
    }

    menu.addEventListener('keydown', handleMenuKeyDown);
    document.addEventListener('click', handleOutsideClick);
    
    announceToScreenReader('Menu opened', 'polite');
  }

  function closeMenu() {
    if (!isOpen) return;

    isOpen = false;
    menu.style.display = 'none';
    menu.setAttribute('aria-hidden', 'true');
    trigger.setAttribute('aria-expanded', 'false');

    menu.removeEventListener('keydown', handleMenuKeyDown);
    document.removeEventListener('click', handleOutsideClick);
    
    announceToScreenReader('Menu closed', 'polite');
  }

  // Set up initial ARIA attributes
  trigger.setAttribute('aria-haspopup', 'true');
  trigger.setAttribute('aria-expanded', 'false');
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-hidden', 'true');

  // Add event listeners
  trigger.addEventListener('keydown', handleTriggerKeyDown);

  // Return control methods
  return {
    open: openMenu,
    close: closeMenu,
    isOpen: () => isOpen,
    destroy: () => {
      trigger.removeEventListener('keydown', handleTriggerKeyDown);
      menu.removeEventListener('keydown', handleMenuKeyDown);
      document.removeEventListener('click', handleOutsideClick);
    }
  };
}

/**
 * Add skip links for keyboard navigation
 * @param {Array} skipLinks - Array of skip link objects {href, text}
 */
function addSkipLinks(skipLinks = []) {
  const skipContainer = document.createElement('div');
  skipContainer.className = 'skip-links';
  skipContainer.setAttribute('aria-label', 'Skip navigation links');

  const defaultSkipLinks = [
    { href: '#main-content', text: 'Skip to main content' },
    { href: '#navigation', text: 'Skip to navigation' },
    { href: '#footer', text: 'Skip to footer' }
  ];

  const linksToAdd = skipLinks.length > 0 ? skipLinks : defaultSkipLinks;

  linksToAdd.forEach(link => {
    const skipLink = document.createElement('a');
    skipLink.href = link.href;
    skipLink.textContent = link.text;
    skipLink.className = 'skip-link';
    
    // Make skip links visible on focus
    skipLink.addEventListener('focus', () => {
      skipLink.style.position = 'absolute';
      skipLink.style.top = '0';
      skipLink.style.left = '0';
      skipLink.style.zIndex = '9999';
      skipLink.style.padding = '8px';
      skipLink.style.background = '#000';
      skipLink.style.color = '#fff';
      skipLink.style.textDecoration = 'none';
    });

    skipLink.addEventListener('blur', () => {
      skipLink.style.position = 'absolute';
      skipLink.style.left = '-9999px';
    });

    skipContainer.appendChild(skipLink);
  });

  // Insert at the beginning of the body
  document.body.insertBefore(skipContainer, document.body.firstChild);
}

// Export all functions
export {
  announceToScreenReader,
  announceThemeChange,
  announceLoadingState,
  announceError,
  announceSuccess,
  handleKeyboardNavigation,
  setupThemeToggleKeyboard,
  enhanceWithARIA,
  createFocusTrap,
  setupDropdownKeyboard,
  addSkipLinks
};

// Auto-initialize skip links if in browser environment
if (typeof window !== 'undefined' && document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    // Only add skip links if they don't already exist
    if (!document.querySelector('.skip-links')) {
      addSkipLinks();
    }
  });
} else if (typeof window !== 'undefined' && !document.querySelector('.skip-links')) {
  addSkipLinks();
}