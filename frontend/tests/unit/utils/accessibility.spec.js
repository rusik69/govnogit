/**
 * Accessibility Utilities Tests
 */

import { describe, it, expect, beforeEach, afterEach } from '@jest/globals'
import {
  FocusManager,
  LiveRegionManager,
  KeyboardNavigation,
  ColorContrast,
  ScreenReaderUtils
} from '@/utils/accessibility'

describe('Accessibility Utilities', () => {
  describe('FocusManager', () => {
    let focusManager
    let container
    let focusableElements

    beforeEach(() => {
      focusManager = new FocusManager()

      // Create test DOM structure
      document.body.innerHTML = `
        <div id="container">
          <button id="btn1">Button 1</button>
          <input id="input1" type="text" />
          <a id="link1" href="#">Link 1</a>
          <button id="btn2">Button 2</button>
        </div>
        <button id="outside">Outside Button</button>
      `

      container = document.getElementById('container')
      focusableElements = container.querySelectorAll('button, input, a')
    })

    afterEach(() => {
      focusManager.releaseAllFocus()
      document.body.innerHTML = ''
    })

    it('should trap focus within container', () => {
      focusManager.trapFocus(container)

      // First element should be focused
      expect(document.activeElement).toBe(focusableElements[0])
    })

    it('should cycle focus with Tab key', () => {
      focusManager.trapFocus(container)

      // Simulate Tab key on last element
      focusableElements[focusableElements.length - 1].focus()
      const tabEvent = new KeyboardEvent('keydown', { key: 'Tab' })
      container.dispatchEvent(tabEvent)

      // Should cycle to first element
      expect(document.activeElement).toBe(focusableElements[0])
    })

    it('should release focus trap', () => {
      const outsideButton = document.getElementById('outside')
      outsideButton.focus()
      const previousFocus = document.activeElement

      focusManager.trapFocus(container)
      focusManager.releaseFocus()

      // Should restore previous focus
      expect(document.activeElement).toBe(previousFocus)
    })
  })

  describe('LiveRegionManager', () => {
    let liveRegionManager

    beforeEach(() => {
      liveRegionManager = new LiveRegionManager()
    })

    afterEach(() => {
      // Clean up live regions
      const politeRegion = document.getElementById('live-region-polite')
      const assertiveRegion = document.getElementById('live-region-assertive')
      if (politeRegion) politeRegion.remove()
      if (assertiveRegion) assertiveRegion.remove()
    })

    it('should create live regions on initialization', () => {
      expect(document.getElementById('live-region-polite')).toBeTruthy()
      expect(document.getElementById('live-region-assertive')).toBeTruthy()
    })

    it('should announce messages to polite region', async () => {
      const message = 'Test message'
      liveRegionManager.announce(message, 'polite')

      // Wait for the announcement
      await new Promise(resolve => setTimeout(resolve, 150))

      const politeRegion = document.getElementById('live-region-polite')
      expect(politeRegion.textContent).toBe(message)
    })

    it('should announce error messages', async () => {
      const message = 'Test error'
      liveRegionManager.announceError(message)

      await new Promise(resolve => setTimeout(resolve, 150))

      const assertiveRegion = document.getElementById('live-region-assertive')
      expect(assertiveRegion.textContent).toBe(`Error: ${message}`)
    })

    it('should announce success messages', async () => {
      const message = 'Test success'
      liveRegionManager.announceSuccess(message)

      await new Promise(resolve => setTimeout(resolve, 150))

      const politeRegion = document.getElementById('live-region-polite')
      expect(politeRegion.textContent).toBe(`Success: ${message}`)
    })
  })

  describe('KeyboardNavigation', () => {
    let elements

    beforeEach(() => {
      document.body.innerHTML = `
        <button id="btn1">Button 1</button>
        <button id="btn2">Button 2</button>
        <button id="btn3">Button 3</button>
      `
      elements = document.querySelectorAll('button')
    })

    afterEach(() => {
      document.body.innerHTML = ''
    })

    it('should handle arrow down navigation', () => {
      const event = new KeyboardEvent('keydown', { key: 'ArrowDown' })
      const spy = jest.spyOn(event, 'preventDefault')

      const newIndex = KeyboardNavigation.handleArrowNavigation(event, elements, 0)

      expect(spy).toHaveBeenCalled()
      expect(newIndex).toBe(1)
    })

    it('should handle arrow up navigation', () => {
      const event = new KeyboardEvent('keydown', { key: 'ArrowUp' })
      const spy = jest.spyOn(event, 'preventDefault')

      const newIndex = KeyboardNavigation.handleArrowNavigation(event, elements, 1)

      expect(spy).toHaveBeenCalled()
      expect(newIndex).toBe(0)
    })

    it('should cycle to end on arrow up from first element', () => {
      const event = new KeyboardEvent('keydown', { key: 'ArrowUp' })

      const newIndex = KeyboardNavigation.handleArrowNavigation(event, elements, 0)

      expect(newIndex).toBe(elements.length - 1)
    })

    it('should cycle to beginning on arrow down from last element', () => {
      const event = new KeyboardEvent('keydown', { key: 'ArrowDown' })

      const newIndex = KeyboardNavigation.handleArrowNavigation(event, elements, elements.length - 1)

      expect(newIndex).toBe(0)
    })

    it('should handle Home key', () => {
      const event = new KeyboardEvent('keydown', { key: 'Home' })

      const newIndex = KeyboardNavigation.handleArrowNavigation(event, elements, 2)

      expect(newIndex).toBe(0)
    })

    it('should handle End key', () => {
      const event = new KeyboardEvent('keydown', { key: 'End' })

      const newIndex = KeyboardNavigation.handleArrowNavigation(event, elements, 0)

      expect(newIndex).toBe(elements.length - 1)
    })

    it('should call onSelect for Enter key', () => {
      const event = new KeyboardEvent('keydown', { key: 'Enter' })
      const onSelect = jest.fn()

      KeyboardNavigation.handleArrowNavigation(event, elements, 1, onSelect)

      expect(onSelect).toHaveBeenCalledWith(elements[1], 1)
    })
  })

  describe('ColorContrast', () => {
    it('should calculate luminance correctly', () => {
      const whiteLuminance = ColorContrast.getLuminance('#ffffff')
      const blackLuminance = ColorContrast.getLuminance('#000000')

      expect(whiteLuminance).toBeCloseTo(1, 1)
      expect(blackLuminance).toBeCloseTo(0, 1)
    })

    it('should calculate contrast ratio correctly', () => {
      const ratio = ColorContrast.getContrastRatio('#ffffff', '#000000')
      expect(ratio).toBeCloseTo(21, 0)
    })

    it('should check WCAG AA compliance correctly', () => {
      // High contrast should pass
      expect(ColorContrast.meetsWCAG('#ffffff', '#000000', 'AA', 'normal')).toBe(true)

      // Low contrast should fail
      expect(ColorContrast.meetsWCAG('#ffffff', '#f0f0f0', 'AA', 'normal')).toBe(false)
    })

    it('should check WCAG AAA compliance correctly', () => {
      // High contrast should pass AAA
      expect(ColorContrast.meetsWCAG('#ffffff', '#000000', 'AAA', 'normal')).toBe(true)

      // Medium contrast might pass AA but fail AAA
      expect(ColorContrast.meetsWCAG('#ffffff', '#666666', 'AA', 'normal')).toBe(true)
      expect(ColorContrast.meetsWCAG('#ffffff', '#666666', 'AAA', 'normal')).toBe(false)
    })

    it('should have different requirements for large text', () => {
      const foreground = '#ffffff'
      const background = '#777777'

      // Large text has more lenient requirements
      expect(ColorContrast.meetsWCAG(foreground, background, 'AA', 'large')).toBe(true)
      expect(ColorContrast.meetsWCAG(foreground, background, 'AA', 'normal')).toBe(false)
    })
  })

  describe('ScreenReaderUtils', () => {
    it('should generate field description for required field', () => {
      const field = { required: true, type: 'text' }
      const description = ScreenReaderUtils.getFieldDescription(field)

      expect(description).toContain('Required field')
    })

    it('should generate field description with errors', () => {
      const field = { required: true }
      const errors = ['Field is required', 'Invalid format']
      const description = ScreenReaderUtils.getFieldDescription(field, errors)

      expect(description).toContain('Required field')
      expect(description).toContain('Errors: Field is required, Invalid format')
    })

    it('should generate field description for password field', () => {
      const field = { type: 'password', minLength: 8 }
      const description = ScreenReaderUtils.getFieldDescription(field)

      expect(description).toContain('Password field')
      expect(description).toContain('Minimum 8 characters')
    })

    it('should generate button description', () => {
      const description = ScreenReaderUtils.getButtonDescription('Delete', 'repository', 'loading')

      expect(description).toBe('Delete repository, currently loading')
    })

    it('should generate table description', () => {
      const description = ScreenReaderUtils.getTableDescription(10, 5, 'Repository list')

      expect(description).toBe('Table with 10 rows and 5 columns: Repository list')
    })

    it('should generate table description without caption', () => {
      const description = ScreenReaderUtils.getTableDescription(3, 2)

      expect(description).toBe('Table with 3 rows and 2 columns')
    })
  })
})
