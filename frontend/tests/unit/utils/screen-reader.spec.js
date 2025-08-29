/**
 * @jest-environment jsdom
 */

import {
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
} from '@/utils/screen-reader';

describe('Screen Reader Utilities', () => {
  beforeEach(() => {
    // Clear DOM
    document.body.innerHTML = '';
    
    // Mock console methods
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('announceToScreenReader', () => {
    it('should create announcement element with correct attributes', () => {
      announceToScreenReader('Test message', 'assertive');
      
      const announcement = document.querySelector('[aria-live="assertive"]');
      expect(announcement).toBeTruthy();
      expect(announcement.textContent).toBe('Test message');
      expect(announcement.getAttribute('aria-atomic')).toBe('true');
      expect(announcement.className).toBe('sr-only');
    });

    it('should default to polite priority', () => {
      announceToScreenReader('Test message');
      
      const announcement = document.querySelector('[aria-live="polite"]');
      expect(announcement).toBeTruthy();
    });

    it('should remove announcement after delay', (done) => {
      announceToScreenReader('Test message', 'polite', 100);
      
      const announcement = document.querySelector('[aria-live="polite"]');
      expect(announcement).toBeTruthy();
      
      setTimeout(() => {
        const removedAnnouncement = document.querySelector('[aria-live="polite"]');
        expect(removedAnnouncement).toBeFalsy();
        done();
      }, 150);
    });

    it('should handle invalid input gracefully', () => {
      announceToScreenReader('');
      announceToScreenReader(null);
      announceToScreenReader(undefined);
      
      const announcements = document.querySelectorAll('[aria-live]');
      expect(announcements.length).toBe(0);
    });
  });

  describe('announceThemeChange', () => {
    it('should announce high contrast mode enabled', () => {
      announceThemeChange('high-contrast');
      
      const announcement = document.querySelector('[aria-live="polite"]');
      expect(announcement.textContent).toContain('High contrast mode enabled');
    });

    it('should announce high contrast mode disabled', () => {
      announceThemeChange('light', 'high-contrast');
      
      const announcement = document.querySelector('[aria-live="polite"]');
      expect(announcement.textContent).toContain('High contrast mode disabled');
    });

    it('should announce regular theme changes', () => {
      announceThemeChange('dark');
      
      const announcement = document.querySelector('[aria-live="polite"]');
      expect(announcement.textContent).toBe('Theme changed to dark mode.');
    });
  });

  describe('announceLoadingState', () => {
    it('should announce loading start', () => {
      announceLoadingState(true, 'theme');
      
      const announcement = document.querySelector('[aria-live="polite"]');
      expect(announcement.textContent).toBe('Loading theme...');
    });

    it('should announce loading complete', () => {
      announceLoadingState(false, 'theme');
      
      const announcement = document.querySelector('[aria-live="polite"]');
      expect(announcement.textContent).toBe('theme Loading complete.');
    });

    it('should handle loading without context', () => {
      announceLoadingState(true);
      
      const announcement = document.querySelector('[aria-live="polite"]');
      expect(announcement.textContent).toBe('Loading...');
    });
  });

  describe('announceError', () => {
    it('should announce error with assertive priority', () => {
      announceError('Something went wrong', 'theme');
      
      const announcement = document.querySelector('[aria-live="assertive"]');
      expect(announcement.textContent).toBe('Error in theme: Something went wrong');
    });

    it('should handle error without context', () => {
      announceError('Something went wrong');
      
      const announcement = document.querySelector('[aria-live="assertive"]');
      expect(announcement.textContent).toBe('Error: Something went wrong');
    });
  });

  describe('announceSuccess', () => {
    it('should announce success with context', () => {
      announceSuccess('Theme changed successfully', 'theme');
      
      const announcement = document.querySelector('[aria-live="polite"]');
      expect(announcement.textContent).toBe('Success in theme: Theme changed successfully');
    });

    it('should handle success without context', () => {
      announceSuccess('Operation completed');
      
      const announcement = document.querySelector('[aria-live="polite"]');
      expect(announcement.textContent).toBe('Success: Operation completed');
    });
  });

  describe('handleKeyboardNavigation', () => {
    let mockHandlers;
    let mockEvent;

    beforeEach(() => {
      mockHandlers = {
        activate: jest.fn(),
        escape: jest.fn(),
        tab: jest.fn(),
        arrow: jest.fn(),
        arrowUp: jest.fn(),
        arrowDown: jest.fn(),
        arrowLeft: jest.fn(),
        arrowRight: jest.fn(),
        home: jest.fn(),
        end: jest.fn(),
        other: jest.fn()
      };

      mockEvent = {
        key: '',
        preventDefault: jest.fn(),
        stopPropagation: jest.fn()
      };
    });

    it('should handle Enter key activation', () => {
      mockEvent.key = 'Enter';
      handleKeyboardNavigation(mockEvent, mockHandlers);
      
      expect(mockHandlers.activate).toHaveBeenCalledWith(mockEvent);
      expect(mockEvent.preventDefault).toHaveBeenCalled();
    });

    it('should handle Space key activation', () => {
      mockEvent.key = ' ';
      handleKeyboardNavigation(mockEvent, mockHandlers);
      
      expect(mockHandlers.activate).toHaveBeenCalledWith(mockEvent);
      expect(mockEvent.preventDefault).toHaveBeenCalled();
    });

    it('should handle Escape key', () => {
      mockEvent.key = 'Escape';
      handleKeyboardNavigation(mockEvent, mockHandlers);
      
      expect(mockHandlers.escape).toHaveBeenCalledWith(mockEvent);
      expect(mockEvent.preventDefault).toHaveBeenCalled();
    });

    it('should handle arrow keys when enabled', () => {
      mockEvent.key = 'ArrowUp';
      handleKeyboardNavigation(mockEvent, mockHandlers, { enableArrowKeys: true });
      
      expect(mockHandlers.arrowUp).toHaveBeenCalledWith(mockEvent);
      expect(mockEvent.preventDefault).toHaveBeenCalled();
    });

    it('should not handle arrow keys when disabled', () => {
      mockEvent.key = 'ArrowUp';
      handleKeyboardNavigation(mockEvent, mockHandlers, { enableArrowKeys: false });
      
      expect(mockHandlers.arrowUp).not.toHaveBeenCalled();
      expect(mockEvent.preventDefault).not.toHaveBeenCalled();
    });

    it('should handle Tab key', () => {
      mockEvent.key = 'Tab';
      handleKeyboardNavigation(mockEvent, mockHandlers);
      
      expect(mockHandlers.tab).toHaveBeenCalledWith(mockEvent);
      // Tab should not prevent default by default
      expect(mockEvent.preventDefault).not.toHaveBeenCalled();
    });

    it('should handle Home and End keys', () => {
      mockEvent.key = 'Home';
      handleKeyboardNavigation(mockEvent, mockHandlers);
      expect(mockHandlers.home).toHaveBeenCalledWith(mockEvent);

      mockEvent.key = 'End';
      handleKeyboardNavigation(mockEvent, mockHandlers);
      expect(mockHandlers.end).toHaveBeenCalledWith(mockEvent);
    });

    it('should handle other keys with general handler', () => {
      mockEvent.key = 'a';
      handleKeyboardNavigation(mockEvent, mockHandlers);
      
      expect(mockHandlers.other).toHaveBeenCalledWith(mockEvent, 'a');
    });
  });

  describe('setupThemeToggleKeyboard', () => {
    let mockElement;
    let mockCallback;

    beforeEach(() => {
      mockElement = document.createElement('button');
      mockCallback = jest.fn();
      document.body.appendChild(mockElement);
    });

    it('should set up keyboard event listener', () => {
      const cleanup = setupThemeToggleKeyboard(mockElement, mockCallback);
      
      expect(typeof cleanup).toBe('function');
      
      // Simulate Enter key press
      const event = new KeyboardEvent('keydown', { key: 'Enter' });
      mockElement.dispatchEvent(event);
      
      expect(mockCallback).toHaveBeenCalled();
    });

    it('should handle invalid inputs gracefully', () => {
      const cleanup1 = setupThemeToggleKeyboard(null, mockCallback);
      const cleanup2 = setupThemeToggleKeyboard(mockElement, null);
      
      expect(cleanup1).toBeUndefined();
      expect(cleanup2).toBeUndefined();
    });

    it('should clean up event listeners', () => {
      const cleanup = setupThemeToggleKeyboard(mockElement, mockCallback);
      
      // Verify listener is active
      const event = new KeyboardEvent('keydown', { key: 'Enter' });
      mockElement.dispatchEvent(event);
      expect(mockCallback).toHaveBeenCalledTimes(1);
      
      // Clean up and verify listener is removed
      cleanup();
      mockElement.dispatchEvent(event);
      expect(mockCallback).toHaveBeenCalledTimes(1); // Should not increase
    });
  });

  describe('enhanceWithARIA', () => {
    let mockElement;

    beforeEach(() => {
      mockElement = document.createElement('div');
    });

    it('should add ARIA attributes to element', () => {
      enhanceWithARIA(mockElement, {
        'aria-label': 'Test label',
        'aria-expanded': 'false',
        'role': 'button'
      });
      
      expect(mockElement.getAttribute('aria-label')).toBe('Test label');
      expect(mockElement.getAttribute('aria-expanded')).toBe('false');
      expect(mockElement.getAttribute('role')).toBe('button');
    });

    it('should ignore non-ARIA attributes', () => {
      enhanceWithARIA(mockElement, {
        'aria-label': 'Test label',
        'class': 'test-class',
        'data-test': 'test-value'
      });
      
      expect(mockElement.getAttribute('aria-label')).toBe('Test label');
      expect(mockElement.getAttribute('class')).toBeNull();
      expect(mockElement.getAttribute('data-test')).toBeNull();
    });

    it('should handle null element gracefully', () => {
      expect(() => {
        enhanceWithARIA(null, { 'aria-label': 'Test' });
      }).not.toThrow();
    });
  });

  describe('createFocusTrap', () => {
    let container;
    let button1;
    let button2;

    beforeEach(() => {
      container = document.createElement('div');
      button1 = document.createElement('button');
      button2 = document.createElement('button');
      
      button1.textContent = 'Button 1';
      button2.textContent = 'Button 2';
      
      container.appendChild(button1);
      container.appendChild(button2);
      document.body.appendChild(container);
    });

    it('should create focus trap with activate and deactivate methods', () => {
      const focusTrap = createFocusTrap(container);
      
      expect(typeof focusTrap.activate).toBe('function');
      expect(typeof focusTrap.deactivate).toBe('function');
    });

    it('should focus first element on activate', () => {
      const focusTrap = createFocusTrap(container);
      
      focusTrap.activate();
      expect(document.activeElement).toBe(button1);
    });

    it('should handle Tab key to cycle through elements', () => {
      const focusTrap = createFocusTrap(container);
      focusTrap.activate();
      
      // Focus should be on button1
      expect(document.activeElement).toBe(button1);
      
      // Simulate Tab key
      const tabEvent = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true });
      Object.defineProperty(tabEvent, 'target', { value: button1 });
      button1.focus();
      document.dispatchEvent(tabEvent);
      
      // Should not prevent default if not at last element
      expect(tabEvent.defaultPrevented).toBe(false);
    });

    it('should handle null container gracefully', () => {
      const focusTrap = createFocusTrap(null);
      
      expect(() => {
        focusTrap.activate();
        focusTrap.deactivate();
      }).not.toThrow();
    });
  });

  describe('addSkipLinks', () => {
    it('should add default skip links', () => {
      addSkipLinks();
      
      const skipContainer = document.querySelector('.skip-links');
      expect(skipContainer).toBeTruthy();
      expect(skipContainer.getAttribute('aria-label')).toBe('Skip navigation links');
      
      const skipLinks = skipContainer.querySelectorAll('.skip-link');
      expect(skipLinks.length).toBe(3);
      expect(skipLinks[0].textContent).toBe('Skip to main content');
      expect(skipLinks[0].href).toContain('#main-content');
    });

    it('should add custom skip links', () => {
      const customLinks = [
        { href: '#custom-content', text: 'Skip to custom content' }
      ];
      
      addSkipLinks(customLinks);
      
      const skipLinks = document.querySelectorAll('.skip-link');
      expect(skipLinks.length).toBe(1);
      expect(skipLinks[0].textContent).toBe('Skip to custom content');
      expect(skipLinks[0].href).toContain('#custom-content');
    });

    it('should make skip links visible on focus', () => {
      addSkipLinks();
      
      const skipLink = document.querySelector('.skip-link');
      
      // Simulate focus event
      const focusEvent = new Event('focus');
      skipLink.dispatchEvent(focusEvent);
      
      expect(skipLink.style.position).toBe('absolute');
      expect(skipLink.style.zIndex).toBe('9999');
    });

    it('should hide skip links on blur', () => {
      addSkipLinks();
      
      const skipLink = document.querySelector('.skip-link');
      
      // Simulate blur event
      const blurEvent = new Event('blur');
      skipLink.dispatchEvent(blurEvent);
      
      expect(skipLink.style.left).toBe('-9999px');
    });
  });

  describe('Integration Tests', () => {
    it('should work together for complete accessibility setup', () => {
      // Create a theme toggle button
      const themeToggle = document.createElement('button');
      themeToggle.className = 'theme-toggle';
      themeToggle.textContent = 'Toggle Theme';
      document.body.appendChild(themeToggle);
      
      // Enhance with ARIA
      enhanceWithARIA(themeToggle, {
        'aria-label': 'Toggle between light and dark theme',
        'aria-pressed': 'false'
      });
      
      // Set up keyboard navigation
      const mockToggleCallback = jest.fn();
      const cleanup = setupThemeToggleKeyboard(themeToggle, mockToggleCallback);
      
      // Add skip links
      addSkipLinks();
      
      // Test keyboard interaction
      const enterEvent = new KeyboardEvent('keydown', { key: 'Enter' });
      themeToggle.dispatchEvent(enterEvent);
      
      expect(mockToggleCallback).toHaveBeenCalled();
      expect(themeToggle.getAttribute('aria-label')).toBe('Toggle between light and dark theme');
      expect(document.querySelector('.skip-links')).toBeTruthy();
      
      // Clean up
      cleanup();
    });

    it('should handle multiple announcements without conflicts', () => {
      announceThemeChange('dark');
      announceLoadingState(true, 'preferences');
      announceSuccess('Settings saved');
      
      const announcements = document.querySelectorAll('[aria-live]');
      expect(announcements.length).toBe(3);
      
      // Check that different priorities are used appropriately
      const politeAnnouncements = document.querySelectorAll('[aria-live="polite"]');
      expect(politeAnnouncements.length).toBe(3);
    });
  });
});