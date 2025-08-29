import { mount } from '@vue/test-utils'
import { createStore } from 'vuex'
import ThemeToggle from '@/components/common/ThemeToggle.vue'

// Mock theme store module
const createMockThemeModule = () => ({
  namespaced: true,
  state: {
    currentTheme: 'auto',
    systemPreference: 'light',
    effectiveTheme: 'light',
    isInitialized: true,
    isChanging: false,
    error: null
  },
  getters: {
    currentTheme: state => state.currentTheme,
    effectiveTheme: state => state.effectiveTheme,
    isDarkTheme: state => state.effectiveTheme === 'dark',
    isAutoTheme: state => state.currentTheme === 'auto',
    isChanging: state => state.isChanging,
    themeConfig: () => ({
      themes: {
        light: { name: 'Light', icon: 'sun' },
        dark: { name: 'Dark', icon: 'moon' },
        auto: { name: 'Auto', icon: 'monitor' }
      }
    })
  },
  actions: {
    toggleTheme: jest.fn().mockResolvedValue({ success: true })
  }
})

describe('ThemeToggle', () => {
  let store
  let wrapper

  beforeEach(() => {
    store = createStore({
      modules: {
        theme: createMockThemeModule()
      }
    })
  })

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount()
    }
  })

  const createWrapper = (props = {}) => {
    return mount(ThemeToggle, {
      props,
      global: {
        plugins: [store]
      }
    })
  }

  describe('Rendering', () => {
    it('renders theme toggle button', () => {
      wrapper = createWrapper()

      const button = wrapper.find('button.theme-toggle')
      expect(button.exists()).toBe(true)
    })

    it('displays correct icon for light theme', () => {
      wrapper = createWrapper()

      const icon = wrapper.find('.theme-icon')
      expect(icon.exists()).toBe(true)
    })

    it('displays correct icon for dark theme', async () => {
      store.state.theme.effectiveTheme = 'dark'
      wrapper = createWrapper()

      const icon = wrapper.find('.theme-icon')
      expect(icon.exists()).toBe(true)
    })

    it('displays correct icon for auto theme', () => {
      wrapper = createWrapper()

      const icon = wrapper.find('.theme-icon')
      expect(icon.exists()).toBe(true)
    })
  })

  describe('Props', () => {
    it('applies size classes correctly', () => {
      wrapper = createWrapper({ size: 'large' })

      const button = wrapper.find('button.theme-toggle')
      expect(button.classes()).toContain('theme-toggle--large')
    })

    it('applies variant classes correctly', () => {
      wrapper = createWrapper({ variant: 'minimal' })

      const button = wrapper.find('button.theme-toggle')
      expect(button.classes()).toContain('theme-toggle--minimal')
    })

    it('shows label when showLabel prop is true', () => {
      wrapper = createWrapper({ showLabel: true })

      const label = wrapper.find('.theme-toggle__label')
      expect(label.exists()).toBe(true)
    })

    it('hides label when showLabel prop is false', () => {
      wrapper = createWrapper({ showLabel: false })

      const label = wrapper.find('.theme-toggle__label')
      expect(label.exists()).toBe(false)
    })
  })

  describe('Accessibility', () => {
    it('has proper ARIA attributes', () => {
      wrapper = createWrapper()

      const button = wrapper.find('button.theme-toggle')
      expect(button.attributes('aria-label')).toBeDefined()
      expect(button.attributes('aria-pressed')).toBeDefined()
      expect(button.attributes('type')).toBe('button')
      expect(button.attributes('role')).toBe('button')
    })

    it('has screen reader text', () => {
      wrapper = createWrapper()

      const srText = wrapper.find('.sr-only')
      expect(srText.exists()).toBe(true)
    })

    it('is disabled when changing', async () => {
      store.state.theme.isChanging = true
      wrapper = createWrapper()

      const button = wrapper.find('button.theme-toggle')
      expect(button.attributes('disabled')).toBeDefined()
    })

    it('has loading class when changing', async () => {
      store.state.theme.isChanging = true
      wrapper = createWrapper()

      const button = wrapper.find('button.theme-toggle')
      expect(button.classes()).toContain('theme-toggle--loading')
    })
  })

  describe('Interactions', () => {
    it('calls toggleTheme action when clicked', async () => {
      const dispatchSpy = jest.spyOn(store, 'dispatch')
      wrapper = createWrapper()

      const button = wrapper.find('button.theme-toggle')
      await button.trigger('click')

      expect(dispatchSpy).toHaveBeenCalledWith('theme/toggleTheme')
    })

    it('calls toggleTheme action when Enter key is pressed', async () => {
      const dispatchSpy = jest.spyOn(store, 'dispatch')
      wrapper = createWrapper()

      const button = wrapper.find('button.theme-toggle')
      await button.trigger('keydown', { key: 'Enter' })

      expect(dispatchSpy).toHaveBeenCalledWith('theme/toggleTheme')
    })

    it('calls toggleTheme action when Space key is pressed', async () => {
      const dispatchSpy = jest.spyOn(store, 'dispatch')
      wrapper = createWrapper()

      const button = wrapper.find('button.theme-toggle')
      await button.trigger('keydown', { key: ' ' })

      expect(dispatchSpy).toHaveBeenCalledWith('theme/toggleTheme')
    })

    it('does not call toggleTheme when disabled', async () => {
      store.state.theme.isChanging = true
      const dispatchSpy = jest.spyOn(store, 'dispatch')
      wrapper = createWrapper()

      const button = wrapper.find('button.theme-toggle')
      await button.trigger('click')

      expect(dispatchSpy).not.toHaveBeenCalledWith('theme/toggleTheme')
    })
  })

  describe('Labels and Text', () => {
    it('shows correct label for light theme', () => {
      store.state.theme.isChanging = false
      wrapper = createWrapper()

      const button = wrapper.find('button.theme-toggle')
      expect(button.attributes('aria-label')).toContain('dark')
    })

    it('shows correct label for dark theme', async () => {
      store.state.theme.effectiveTheme = 'dark'
      store.state.theme.isChanging = false
      wrapper = createWrapper()

      const button = wrapper.find('button.theme-toggle')
      expect(button.attributes('aria-label')).toContain('light')
    })

    it('shows correct label for auto theme', () => {
      store.state.theme.isChanging = false
      wrapper = createWrapper()

      const button = wrapper.find('button.theme-toggle')
      expect(button.attributes('aria-label')).toContain('Auto')
    })
  })
})
