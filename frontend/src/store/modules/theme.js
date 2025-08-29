/**
 * Vuex Theme Store Module
 * Manages theme state, actions, mutations, and getters
 */

import themeService from '@/services/theme'

const state = {
  // Current user theme preference ('light', 'dark', 'auto')
  currentTheme: 'auto',

  // System detected preference ('light', 'dark')
  systemPreference: 'light',

  // Effective theme after resolving 'auto' ('light', 'dark')
  effectiveTheme: 'light',

  // Whether theme system has been initialized
  isInitialized: false,

  // Whether theme is being changed (for loading states)
  isChanging: false,

  // Error state for theme operations
  error: null
}

const getters = {
  /**
   * Get current theme preference
   */
  currentTheme: state => state.currentTheme,

  /**
   * Get system preference
   */
  systemPreference: state => state.systemPreference,

  /**
   * Get effective theme (resolved from auto)
   */
  effectiveTheme: state => state.effectiveTheme,

  /**
   * Check if theme system is initialized
   */
  isInitialized: state => state.isInitialized,

  /**
   * Check if theme is currently being changed
   */
  isChanging: state => state.isChanging,

  /**
   * Check if there's a theme error
   */
  hasError: state => !!state.error,

  /**
   * Get theme error message
   */
  error: state => state.error,

  /**
   * Check if current theme is dark
   */
  isDarkTheme: state => state.effectiveTheme === 'dark',

  /**
   * Check if current theme is light
   */
  isLightTheme: state => state.effectiveTheme === 'light',

  /**
   * Check if theme is set to auto
   */
  isAutoTheme: state => state.currentTheme === 'auto',

  /**
   * Check if user has manually overridden system preference
   */
  hasManualOverride: state => state.currentTheme !== 'auto',

  /**
   * Get theme configuration
   */
  themeConfig: () => themeService.getThemeConfig(),

  /**
   * Get available themes
   */
  availableThemes: () => themeService.getAvailableThemes()
}

const mutations = {
  /**
   * Set current theme preference
   */
  SET_CURRENT_THEME(state, theme) {
    state.currentTheme = theme
  },

  /**
   * Set system preference
   */
  SET_SYSTEM_PREFERENCE(state, preference) {
    state.systemPreference = preference
  },

  /**
   * Set effective theme
   */
  SET_EFFECTIVE_THEME(state, theme) {
    state.effectiveTheme = theme
  },

  /**
   * Set initialization status
   */
  SET_INITIALIZED(state, initialized) {
    state.isInitialized = initialized
  },

  /**
   * Set changing status
   */
  SET_CHANGING(state, changing) {
    state.isChanging = changing
  },

  /**
   * Set error
   */
  SET_ERROR(state, error) {
    state.error = error
  },

  /**
   * Clear error
   */
  CLEAR_ERROR(state) {
    state.error = null
  },

  /**
   * Update all theme state at once
   */
  UPDATE_THEME_STATE(state, { currentTheme, systemPreference, effectiveTheme }) {
    if (currentTheme !== undefined) state.currentTheme = currentTheme
    if (systemPreference !== undefined) state.systemPreference = systemPreference
    if (effectiveTheme !== undefined) state.effectiveTheme = effectiveTheme
  }
}

const actions = {
  /**
   * Initialize theme system
   */
  async initializeTheme({ commit, dispatch }) {
    try {
      commit('SET_CHANGING', true)
      commit('CLEAR_ERROR')

      const themeData = themeService.initializeTheme()

      commit('UPDATE_THEME_STATE', {
        currentTheme: themeData.currentTheme,
        systemPreference: themeData.systemPreference,
        effectiveTheme: themeData.effectiveTheme
      })

      commit('SET_INITIALIZED', true)

      // Set up system preference watching
      dispatch('watchSystemPreference')

      // Apply theme to DOM
      dispatch('applyThemeToDOM', themeData.effectiveTheme)

      return { success: true, data: themeData }
    } catch (error) {
      const message = 'Failed to initialize theme system'
      commit('SET_ERROR', message)
      console.error('Theme initialization error:', error)
      return { success: false, error: message }
    } finally {
      commit('SET_CHANGING', false)
    }
  },

  /**
   * Set theme preference
   */
  async setTheme({ commit, dispatch }, theme) {
    try {
      commit('SET_CHANGING', true)
      commit('CLEAR_ERROR')

      // Validate theme
      if (!themeService.getAvailableThemes().includes(theme)) {
        throw new Error(`Invalid theme: ${theme}`)
      }

      // Store theme preference
      const stored = themeService.setStoredTheme(theme)
      if (!stored) {
        console.warn('Failed to store theme preference, continuing anyway')
      }

      // Calculate effective theme
      const effectiveTheme = themeService.getEffectiveTheme(theme)

      // Update state
      commit('UPDATE_THEME_STATE', {
        currentTheme: theme,
        effectiveTheme: effectiveTheme
      })

      // Apply theme to DOM
      dispatch('applyThemeToDOM', effectiveTheme)

      return { success: true }
    } catch (error) {
      const message = `Failed to set theme: ${error.message}`
      commit('SET_ERROR', message)
      console.error('Theme setting error:', error)
      return { success: false, error: message }
    } finally {
      commit('SET_CHANGING', false)
    }
  },

  /**
   * Toggle between light and dark themes
   */
  async toggleTheme({ state, dispatch }) {
    const currentEffective = state.effectiveTheme
    const newTheme = currentEffective === 'light' ? 'dark' : 'light'
    return dispatch('setTheme', newTheme)
  },

  /**
   * Update system preference
   */
  updateSystemPreference({ commit, dispatch, state }, { newPreference, previousPreference }) {
    commit('SET_SYSTEM_PREFERENCE', newPreference)

    // Only update theme if user hasn't manually overridden it
    if (state.currentTheme === 'auto') {
      const effectiveTheme = themeService.getEffectiveTheme('auto')
      commit('SET_EFFECTIVE_THEME', effectiveTheme)
      dispatch('applyThemeToDOM', effectiveTheme)
      
      console.info(`Auto theme updated to ${effectiveTheme} following system preference change`)
    } else {
      console.info(`System preference changed to ${newPreference}, but user has manual override (${state.currentTheme})`)
    }

    // Dispatch custom event for components that might need to react
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('theme-system-preference-updated', {
        detail: { 
          newPreference, 
          previousPreference,
          currentTheme: state.currentTheme,
          effectiveTheme: state.effectiveTheme,
          wasUpdated: state.currentTheme === 'auto'
        }
      }))
    }
  },

  /**
   * Watch for system preference changes
   */
  watchSystemPreference({ dispatch }) {
    return themeService.watchSystemPreference((newPreference, previousPreference) => {
      dispatch('updateSystemPreference', { 
        newPreference, 
        previousPreference: previousPreference || newPreference 
      })
    })
  },

  /**
   * Apply theme to DOM
   */
  applyThemeToDOM({ commit }, theme) {
    try {
      const html = document.documentElement

      // Remove existing theme classes
      html.classList.remove('theme-light', 'theme-dark')

      // Remove existing data-theme attribute
      html.removeAttribute('data-theme')

      // Apply new theme
      html.classList.add(`theme-${theme}`)
      html.setAttribute('data-theme', theme)

      // Dispatch custom event for other components to listen to
      window.dispatchEvent(new CustomEvent('theme-changed', {
        detail: { theme }
      }))
    } catch (error) {
      const message = 'Failed to apply theme to DOM'
      commit('SET_ERROR', message)
      console.error('DOM theme application error:', error)
    }
  },

  /**
   * Clear theme error
   */
  clearError({ commit }) {
    commit('CLEAR_ERROR')
  },

  /**
   * Reset theme to default
   */
  async resetTheme({ dispatch }) {
    return dispatch('setTheme', 'auto')
  }
}

export default {
  namespaced: true,
  state,
  getters,
  mutations,
  actions
}
