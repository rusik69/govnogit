/**
 * Theme Store Module Unit Tests
 * Comprehensive tests for Vuex theme store mutations, actions, and getters
 */

import { createStore } from 'vuex'
import themeModule from '@/store/modules/theme'

// Mock theme service
const mockThemeService = {
  initializeTheme: jest.fn(),
  setStoredTheme: jest.fn(),
  getEffectiveTheme: jest.fn(),
  watchSystemPreference: jest.fn(),
  getThemeConfig: jest.fn(),
  getAvailableThemes: jest.fn()
}

jest.mock('@/services/theme', () => mockThemeService)

describe('Theme Store Module', () => {
  let store

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks()
    
    // Setup default mock returns
    mockThemeService.initializeTheme.mockResolvedValue({
      currentTheme: 'auto',
      systemPreference: 'light',
      effectiveTheme: 'light',
      isStored: false
    })
    mockThemeService.setStoredTheme.mockReturnValue(true)
    mockThemeService.getEffectiveTheme.mockReturnValue('light')
    mockThemeService.watchSystemPreference.mockReturnValue(() => {})
    mockThemeService.getThemeConfig.mockReturnValue({
      themes: {
        light: { name: 'Light', icon: 'sun' },
        dark: { name: 'Dark', icon: 'moon' },
        auto: { name: 'Auto', icon: 'monitor' }
      }
    })
    mockThemeService.getAvailableThemes.mockReturnValue(['light', 'dark', 'auto'])

    // Create fresh store instance
    store = createStore({
      modules: {
        theme: themeModule
      }
    })

    // Mock DOM
    global.document = {
      documentElement: {
        classList: {
          add: jest.fn(),
          remove: jest.fn()
        },
        setAttribute: jest.fn(),
        removeAttribute: jest.fn()
      }
    }

    global.window = {
      dispatchEvent: jest.fn()
    }

    // Mock console
    global.console = {
      ...console,
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn()
    }
  })

  describe('Initial State', () => {
    it('should have correct initial state', () => {
      const state = store.state.theme
      
      expect(state.currentTheme).toBe('auto')
      expect(state.systemPreference).toBe('light')
      expect(state.effectiveTheme).toBe('light')
      expect(state.isInitialized).toBe(false)
      expect(state.isChanging).toBe(false)
      expect(state.error).toBeNull()
    })
  })

  describe('Getters', () => {
    beforeEach(() => {
      // Set up test state
      store.commit('theme/UPDATE_THEME_STATE', {
        currentTheme: 'dark',
        systemPreference: 'dark',
        effectiveTheme: 'dark'
      })
      store.commit('theme/SET_INITIALIZED', true)
    })

    it('should get current theme', () => {
      expect(store.getters['theme/currentTheme']).toBe('dark')
    })

    it('should get system preference', () => {
      expect(store.getters['theme/systemPreference']).toBe('dark')
    })

    it('should get effective theme', () => {
      expect(store.getters['theme/effectiveTheme']).toBe('dark')
    })

    it('should check if initialized', () => {
      expect(store.getters['theme/isInitialized']).toBe(true)
    })

    it('should check if changing', () => {
      store.commit('theme/SET_CHANGING', true)
      expect(store.getters['theme/isChanging']).toBe(true)
    })

    it('should check if has error', () => {
      store.commit('theme/SET_ERROR', 'Test error')
      expect(store.getters['theme/hasError']).toBe(true)
    })

    it('should get error message', () => {
      store.commit('theme/SET_ERROR', 'Test error')
      expect(store.getters['theme/error']).toBe('Test error')
    })

    it('should check if dark theme', () => {
      expect(store.getters['theme/isDarkTheme']).toBe(true)
    })

    it('should check if light theme', () => {
      store.commit('theme/SET_EFFECTIVE_THEME', 'light')
      expect(store.getters['theme/isLightTheme']).toBe(true)
    })

    it('should check if auto theme', () => {
      store.commit('theme/SET_CURRENT_THEME', 'auto')
      expect(store.getters['theme/isAutoTheme']).toBe(true)
    })

    it('should check if has manual override', () => {
      expect(store.getters['theme/hasManualOverride']).toBe(true)
      
      store.commit('theme/SET_CURRENT_THEME', 'auto')
      expect(store.getters['theme/hasManualOverride']).toBe(false)
    })

    it('should get theme config', () => {
      const config = store.getters['theme/themeConfig']
      expect(config).toHaveProperty('themes')
      expect(mockThemeService.getThemeConfig).toHaveBeenCalled()
    })

    it('should get available themes', () => {
      const themes = store.getters['theme/availableThemes']
      expect(themes).toEqual(['light', 'dark', 'auto'])
      expect(mockThemeService.getAvailableThemes).toHaveBeenCalled()
    })
  })

  describe('Mutations', () => {
    it('should set current theme', () => {
      store.commit('theme/SET_CURRENT_THEME', 'dark')
      expect(store.state.theme.currentTheme).toBe('dark')
    })

    it('should set system preference', () => {
      store.commit('theme/SET_SYSTEM_PREFERENCE', 'dark')
      expect(store.state.theme.systemPreference).toBe('dark')
    })

    it('should set effective theme', () => {
      store.commit('theme/SET_EFFECTIVE_THEME', 'dark')
      expect(store.state.theme.effectiveTheme).toBe('dark')
    })

    it('should set initialized status', () => {
      store.commit('theme/SET_INITIALIZED', true)
      expect(store.state.theme.isInitialized).toBe(true)
    })

    it('should set changing status', () => {
      store.commit('theme/SET_CHANGING', true)
      expect(store.state.theme.isChanging).toBe(true)
    })

    it('should set error', () => {
      store.commit('theme/SET_ERROR', 'Test error')
      expect(store.state.theme.error).toBe('Test error')
    })

    it('should clear error', () => {
      store.commit('theme/SET_ERROR', 'Test error')
      store.commit('theme/CLEAR_ERROR')
      expect(store.state.theme.error).toBeNull()
    })

    it('should update theme state', () => {
      store.commit('theme/UPDATE_THEME_STATE', {
        currentTheme: 'dark',
        systemPreference: 'dark',
        effectiveTheme: 'dark'
      })
      
      expect(store.state.theme.currentTheme).toBe('dark')
      expect(store.state.theme.systemPreference).toBe('dark')
      expect(store.state.theme.effectiveTheme).toBe('dark')
    })

    it('should update partial theme state', () => {
      store.commit('theme/UPDATE_THEME_STATE', {
        currentTheme: 'dark'
      })
      
      expect(store.state.theme.currentTheme).toBe('dark')
      expect(store.state.theme.systemPreference).toBe('light') // unchanged
    })
  })

  describe('Actions', () => {
    describe('initializeTheme', () => {
      it('should initialize theme successfully', async () => {
        const result = await store.dispatch('theme/initializeTheme')
        
        expect(result.success).toBe(true)
        expect(mockThemeService.initializeTheme).toHaveBeenCalled()
        expect(store.state.theme.isInitialized).toBe(true)
        expect(store.state.theme.isChanging).toBe(false)
      })

      it('should handle initialization errors', async () => {
        mockThemeService.initializeTheme.mockRejectedValue(new Error('Init error'))
        
        const result = await store.dispatch('theme/initializeTheme')
        
        expect(result.success).toBe(false)
        expect(result.error).toBe('Failed to initialize theme system')
        expect(store.state.theme.error).toBe('Failed to initialize theme system')
        expect(store.state.theme.isChanging).toBe(false)
      })

      it('should set up system preference watching', async () => {
        await store.dispatch('theme/initializeTheme')
        
        expect(mockThemeService.watchSystemPreference).toHaveBeenCalled()
      })

      it('should apply theme to DOM', async () => {
        await store.dispatch('theme/initializeTheme')
        
        expect(document.documentElement.classList.add).toHaveBeenCalledWith('theme-light')
        expect(document.documentElement.setAttribute).toHaveBeenCalledWith('data-theme', 'light')
      })
    })

    describe('setTheme', () => {
      it('should set theme successfully', async () => {
        mockThemeService.getEffectiveTheme.mockReturnValue('dark')
        
        const result = await store.dispatch('theme/setTheme', 'dark')
        
        expect(result.success).toBe(true)
        expect(mockThemeService.setStoredTheme).toHaveBeenCalledWith('dark')
        expect(store.state.theme.currentTheme).toBe('dark')
        expect(store.state.theme.effectiveTheme).toBe('dark')
        expect(store.state.theme.isChanging).toBe(false)
      })

      it('should handle invalid theme', async () => {
        const result = await store.dispatch('theme/setTheme', 'invalid')
        
        expect(result.success).toBe(false)
        expect(result.error).toContain('Invalid theme: invalid')
        expect(store.state.theme.error).toContain('Invalid theme: invalid')
      })

      it('should continue if storage fails', async () => {
        mockThemeService.setStoredTheme.mockReturnValue(false)
        mockThemeService.getEffectiveTheme.mockReturnValue('dark')
        
        const result = await store.dispatch('theme/setTheme', 'dark')
        
        expect(result.success).toBe(true)
        expect(console.warn).toHaveBeenCalledWith('Failed to store theme preference, continuing anyway')
      })

      it('should handle setting errors', async () => {
        mockThemeService.setStoredTheme.mockImplementation(() => {
          throw new Error('Storage error')
        })
        
        const result = await store.dispatch('theme/setTheme', 'dark')
        
        expect(result.success).toBe(false)
        expect(result.error).toContain('Failed to set theme: Storage error')
      })

      it('should apply theme to DOM', async () => {
        mockThemeService.getEffectiveTheme.mockReturnValue('dark')
        
        await store.dispatch('theme/setTheme', 'dark')
        
        expect(document.documentElement.classList.remove).toHaveBeenCalledWith('theme-light', 'theme-dark')
        expect(document.documentElement.classList.add).toHaveBeenCalledWith('theme-dark')
        expect(document.documentElement.setAttribute).toHaveBeenCalledWith('data-theme', 'dark')
      })
    })

    describe('toggleTheme', () => {
      it('should toggle from light to dark', async () => {
        store.commit('theme/SET_EFFECTIVE_THEME', 'light')
        mockThemeService.getEffectiveTheme.mockReturnValue('dark')
        
        const result = await store.dispatch('theme/toggleTheme')
        
        expect(result.success).toBe(true)
        expect(mockThemeService.setStoredTheme).toHaveBeenCalledWith('dark')
      })

      it('should toggle from dark to light', async () => {
        store.commit('theme/SET_EFFECTIVE_THEME', 'dark')
        mockThemeService.getEffectiveTheme.mockReturnValue('light')
        
        const result = await store.dispatch('theme/toggleTheme')
        
        expect(result.success).toBe(true)
        expect(mockThemeService.setStoredTheme).toHaveBeenCalledWith('light')
      })
    })

    describe('updateSystemPreference', () => {
      it('should update system preference', () => {
        store.dispatch('theme/updateSystemPreference', {
          newPreference: 'dark',
          previousPreference: 'light'
        })
        
        expect(store.state.theme.systemPreference).toBe('dark')
      })

      it('should update effective theme for auto mode', () => {
        store.commit('theme/SET_CURRENT_THEME', 'auto')
        mockThemeService.getEffectiveTheme.mockReturnValue('dark')
        
        store.dispatch('theme/updateSystemPreference', {
          newPreference: 'dark',
          previousPreference: 'light'
        })
        
        expect(store.state.theme.effectiveTheme).toBe('dark')
        expect(console.info).toHaveBeenCalledWith('Auto theme updated to dark following system preference change')
      })

      it('should not update effective theme for manual override', () => {
        store.commit('theme/SET_CURRENT_THEME', 'light')
        store.commit('theme/SET_EFFECTIVE_THEME', 'light')
        
        store.dispatch('theme/updateSystemPreference', {
          newPreference: 'dark',
          previousPreference: 'light'
        })
        
        expect(store.state.theme.effectiveTheme).toBe('light')
        expect(console.info).toHaveBeenCalledWith('System preference changed to dark, but user has manual override (light)')
      })

      it('should dispatch custom event', () => {
        store.dispatch('theme/updateSystemPreference', {
          newPreference: 'dark',
          previousPreference: 'light'
        })
        
        expect(window.dispatchEvent).toHaveBeenCalledWith(
          expect.objectContaining({
            type: 'theme-system-preference-updated'
          })
        )
      })
    })

    describe('watchSystemPreference', () => {
      it('should set up system preference watcher', () => {
        const unsubscribe = store.dispatch('theme/watchSystemPreference')
        
        expect(mockThemeService.watchSystemPreference).toHaveBeenCalled()
        expect(typeof unsubscribe).toBe('function')
      })

      it('should call updateSystemPreference on change', () => {
        const callback = mockThemeService.watchSystemPreference.mock.calls[0][0]
        store.dispatch = jest.fn()
        
        callback('dark', 'light')
        
        expect(store.dispatch).toHaveBeenCalledWith('theme/updateSystemPreference', {
          newPreference: 'dark',
          previousPreference: 'light'
        })
      })
    })

    describe('applyThemeToDOM', () => {
      it('should apply theme classes to DOM', () => {
        store.dispatch('theme/applyThemeToDOM', 'dark')
        
        expect(document.documentElement.classList.remove).toHaveBeenCalledWith('theme-light', 'theme-dark')
        expect(document.documentElement.classList.add).toHaveBeenCalledWith('theme-dark')
        expect(document.documentElement.setAttribute).toHaveBeenCalledWith('data-theme', 'dark')
      })

      it('should dispatch theme-changed event', () => {
        store.dispatch('theme/applyThemeToDOM', 'dark')
        
        expect(window.dispatchEvent).toHaveBeenCalledWith(
          expect.objectContaining({
            type: 'theme-changed',
            detail: { theme: 'dark' }
          })
        )
      })

      it('should handle DOM errors gracefully', () => {
        document.documentElement.classList.add.mockImplementation(() => {
          throw new Error('DOM error')
        })
        
        store.dispatch('theme/applyThemeToDOM', 'dark')
        
        expect(store.state.theme.error).toBe('Failed to apply theme to DOM')
        expect(console.error).toHaveBeenCalledWith('DOM theme application error:', expect.any(Error))
      })
    })

    describe('clearError', () => {
      it('should clear theme error', () => {
        store.commit('theme/SET_ERROR', 'Test error')
        
        store.dispatch('theme/clearError')
        
        expect(store.state.theme.error).toBeNull()
      })
    })

    describe('resetTheme', () => {
      it('should reset theme to auto', async () => {
        mockThemeService.getEffectiveTheme.mockReturnValue('light')
        
        const result = await store.dispatch('theme/resetTheme')
        
        expect(result.success).toBe(true)
        expect(mockThemeService.setStoredTheme).toHaveBeenCalledWith('auto')
      })
    })
  })

  describe('Module Configuration', () => {
    it('should be namespaced', () => {
      expect(themeModule.namespaced).toBe(true)
    })

    it('should have all required properties', () => {
      expect(themeModule).toHaveProperty('state')
      expect(themeModule).toHaveProperty('getters')
      expect(themeModule).toHaveProperty('mutations')
      expect(themeModule).toHaveProperty('actions')
    })
  })

  describe('Integration Tests', () => {
    it('should handle complete theme switching workflow', async () => {
      // Initialize
      await store.dispatch('theme/initializeTheme')
      expect(store.state.theme.isInitialized).toBe(true)
      
      // Set theme
      mockThemeService.getEffectiveTheme.mockReturnValue('dark')
      await store.dispatch('theme/setTheme', 'dark')
      expect(store.state.theme.currentTheme).toBe('dark')
      expect(store.state.theme.effectiveTheme).toBe('dark')
      
      // Toggle theme
      mockThemeService.getEffectiveTheme.mockReturnValue('light')
      await store.dispatch('theme/toggleTheme')
      expect(store.state.theme.currentTheme).toBe('light')
      
      // Reset theme
      mockThemeService.getEffectiveTheme.mockReturnValue('light')
      await store.dispatch('theme/resetTheme')
      expect(store.state.theme.currentTheme).toBe('auto')
    })

    it('should handle system preference changes in auto mode', async () => {
      // Initialize in auto mode
      await store.dispatch('theme/initializeTheme')
      expect(store.state.theme.currentTheme).toBe('auto')
      
      // System preference changes
      mockThemeService.getEffectiveTheme.mockReturnValue('dark')
      store.dispatch('theme/updateSystemPreference', {
        newPreference: 'dark',
        previousPreference: 'light'
      })
      
      expect(store.state.theme.systemPreference).toBe('dark')
      expect(store.state.theme.effectiveTheme).toBe('dark')
    })

    it('should maintain manual override during system changes', async () => {
      // Set manual theme
      mockThemeService.getEffectiveTheme.mockReturnValue('light')
      await store.dispatch('theme/setTheme', 'light')
      
      // System preference changes (should not affect manual theme)
      store.dispatch('theme/updateSystemPreference', {
        newPreference: 'dark',
        previousPreference: 'light'
      })
      
      expect(store.state.theme.currentTheme).toBe('light')
      expect(store.state.theme.effectiveTheme).toBe('light')
    })
  })
})