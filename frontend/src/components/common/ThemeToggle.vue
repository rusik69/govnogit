<template>
  <div class="theme-toggle-container">
    <button
      @click="handleToggle"
      @keydown="handleKeydown"
      class="theme-toggle"
      :class="[
        { 'theme-toggle--loading': isChanging },
        `theme-toggle--${size}`,
        `theme-toggle--${variant}`
      ]"
      :aria-label="toggleLabel"
      :title="toggleLabel"
      :disabled="isChanging"
      type="button"
      role="button"
      :aria-pressed="isDarkTheme"
    >
      <component
        :is="currentIcon"
        class="theme-icon"
        :class="{ 'theme-icon--spinning': isChanging }"
        aria-hidden="true"
      />
      <span class="sr-only">{{ toggleLabel }}</span>
      <span v-if="showLabel" class="theme-toggle__label">
        {{ currentThemeLabel }}
      </span>
    </button>
    
    <!-- High Contrast Toggle -->
    <button
      v-if="showHighContrastToggle"
      @click="handleHighContrastToggle"
      @keydown="handleHighContrastKeydown"
      class="high-contrast-toggle"
      :class="[
        { 'high-contrast-toggle--active': isHighContrast },
        `high-contrast-toggle--${size}`
      ]"
      :aria-label="highContrastLabel"
      :title="highContrastLabel"
      type="button"
      role="button"
      :aria-pressed="isHighContrast"
    >
      <component
        :is="ContrastIcon"
        class="contrast-icon"
        aria-hidden="true"
      />
      <span class="sr-only">{{ highContrastLabel }}</span>
      <span v-if="showLabel" class="high-contrast-toggle__label">
        HC
      </span>
    </button>
  </div>
</template>

<script>
import { computed, onMounted, onUnmounted } from 'vue'
import { useStore } from 'vuex'
import { announceThemeChange, setupThemeToggleKeyboard } from '@/utils/screen-reader'

// Icon components for different themes
const MoonIcon = {
  name: 'MoonIcon',
  template: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z" />
    </svg>
  `
}

const SunIcon = {
  name: 'SunIcon',
  template: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2.25a.75.75 0 01.75.75v2.25a.75.75 0 01-1.5 0V3a.75.75 0 01.75-.75zM7.5 12a4.5 4.5 0 119 0 4.5 4.5 0 01-9 0zM18.894 6.166a.75.75 0 00-1.06-1.06l-1.591 1.59a.75.75 0 101.06 1.061l1.591-1.59zM21.75 12a.75.75 0 01-.75.75h-2.25a.75.75 0 010-1.5H21a.75.75 0 01.75.75zM17.834 18.894a.75.75 0 001.06-1.06l-1.59-1.591a.75.75 0 10-1.061 1.06l1.59 1.591zM12 18a.75.75 0 01.75.75V21a.75.75 0 01-1.5 0v-2.25A.75.75 0 0112 18zM7.758 17.303a.75.75 0 00-1.061-1.06l-1.591 1.59a.75.75 0 001.06 1.061l1.591-1.59zM6 12a.75.75 0 01-.75.75H3a.75.75 0 010-1.5h2.25A.75.75 0 016 12zM6.697 7.757a.75.75 0 001.06-1.06l-1.59-1.591a.75.75 0 00-1.061 1.06l1.59 1.591z" />
    </svg>
  `
}

const MonitorIcon = {
  name: 'MonitorIcon',
  template: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M9 4.5a.75.75 0 01.721.544l.813 2.846a3.75 3.75 0 002.576 2.576l2.846.813a.75.75 0 010 1.442l-2.846.813a3.75 3.75 0 00-2.576 2.576l-.813 2.846a.75.75 0 01-1.442 0l-.813-2.846A3.75 3.75 0 005.89 14.314l-2.846-.813a.75.75 0 010-1.442l2.846-.813A3.75 3.75 0 007.466 8.67l.813-2.846A.75.75 0 019 4.5zM18 1.5a.75.75 0 01.728.568l.258 1.036c.236.94.97 1.674 1.91 1.91l1.036.258a.75.75 0 010 1.456l-1.036.258c-.94.236-1.674.97-1.91 1.91l-.258 1.036a.75.75 0 01-1.456 0l-.258-1.036a2.625 2.625 0 00-1.91-1.91l-1.036-.258a.75.75 0 010-1.456l1.036-.258a2.625 2.625 0 001.91-1.91l.258-1.036A.75.75 0 0118 1.5zM16.5 15a.75.75 0 01.712.513l.394 1.183c.15.447.5.799.948.948l1.183.395a.75.75 0 010 1.422l-1.183.395c-.447.15-.799.5-.948.948l-.395 1.183a.75.75 0 01-1.422 0l-.395-1.183a1.5 1.5 0 00-.948-.948l-1.183-.395a.75.75 0 010-1.422l1.183-.395c.447-.15.799-.5.948-.948l.395-1.183A.75.75 0 0116.5 15z" />
    </svg>
  `
}

const ContrastIcon = {
  name: 'ContrastIcon',
  template: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.94-.49-7-3.85-7-7.93 0-4.08 3.06-7.44 7-7.93v15.86z"/>
    </svg>
  `
}

export default {
  name: 'ThemeToggle',
  components: {
    MoonIcon,
    SunIcon,
    MonitorIcon,
    ContrastIcon
  },
  props: {
    /**
     * Whether to show text label alongside icon
     */
    showLabel: {
      type: Boolean,
      default: false
    },
    /**
     * Size variant for the toggle button
     */
    size: {
      type: String,
      default: 'medium',
      validator: (value) => ['small', 'medium', 'large'].includes(value)
    },
    /**
     * Visual variant for the toggle button
     */
    variant: {
      type: String,
      default: 'default',
      validator: (value) => ['default', 'minimal', 'outlined'].includes(value)
    },
    /**
     * Whether to show high contrast toggle button
     */
    showHighContrastToggle: {
      type: Boolean,
      default: true
    }
  },
  setup() {
    const store = useStore()

    // Theme state getters
    const currentTheme = computed(() => store.getters['theme/currentTheme'])
    const effectiveTheme = computed(() => store.getters['theme/effectiveTheme'])
    const isDarkTheme = computed(() => store.getters['theme/isDarkTheme'])
    const isAutoTheme = computed(() => store.getters['theme/isAutoTheme'])
    const isChanging = computed(() => store.getters['theme/isChanging'])
    const themeConfig = computed(() => store.getters['theme/themeConfig'])
    
    // High contrast state
    const isHighContrast = computed(() => {
      const theme = document.documentElement.getAttribute('data-theme')
      return theme === 'high-contrast' || theme === 'high-contrast-dark'
    })

    // Computed properties for UI
    const currentIcon = computed(() => {
      if (isAutoTheme.value) return MonitorIcon
      return isDarkTheme.value ? SunIcon : MoonIcon
    })

    const currentThemeLabel = computed(() => {
      const config = themeConfig.value.themes[currentTheme.value]
      return config ? config.name : 'Theme'
    })

    const toggleLabel = computed(() => {
      if (isChanging.value) return 'Changing theme...'

      if (isAutoTheme.value) {
        return `Auto theme (currently ${effectiveTheme.value}). Click to switch to ${effectiveTheme.value === 'light' ? 'dark' : 'light'} theme`
      }

      return isDarkTheme.value
        ? 'Switch to light theme'
        : 'Switch to dark theme'
    })

    const highContrastLabel = computed(() => {
      return isHighContrast.value
        ? 'Disable high contrast mode'
        : 'Enable high contrast mode'
    })

    // Actions
    const handleToggle = async () => {
      if (isChanging.value) return

      try {
        const previousTheme = currentTheme.value
        await store.dispatch('theme/toggleTheme')
        
        // Announce theme change to screen readers
        setTimeout(() => {
          announceThemeChange(currentTheme.value, previousTheme)
        }, 100) // Small delay to ensure theme has changed
      } catch (error) {
        console.error('Failed to toggle theme:', error)
        // Could emit an event or show a toast notification here
      }
    }

    // High contrast actions
    const handleHighContrastToggle = () => {
      const currentTheme = document.documentElement.getAttribute('data-theme')
      
      if (currentTheme === 'high-contrast' || currentTheme === 'high-contrast-dark') {
        // Disable high contrast, return to previous theme
        const previousTheme = localStorage.getItem('govnogit-theme-before-high-contrast') || 'light'
        document.documentElement.setAttribute('data-theme', previousTheme)
        localStorage.removeItem('govnogit-theme-before-high-contrast')
        
        // Announce change to screen readers
        announceThemeChange(previousTheme, currentTheme)
      } else {
        // Enable high contrast
        localStorage.setItem('govnogit-theme-before-high-contrast', currentTheme || 'light')
        const highContrastTheme = (currentTheme === 'dark' || effectiveTheme.value === 'dark') 
          ? 'high-contrast-dark' 
          : 'high-contrast'
        document.documentElement.setAttribute('data-theme', highContrastTheme)
        
        // Announce change to screen readers
        announceThemeChange(highContrastTheme, currentTheme)
      }
    }

    // Keyboard navigation support
    const handleKeydown = (event) => {
      // Enter and Space should trigger the toggle
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        handleToggle()
      }
    }

    const handleHighContrastKeydown = (event) => {
      // Enter and Space should trigger the high contrast toggle
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        handleHighContrastToggle()
      }
    }

    // Keyboard navigation setup
    let keyboardCleanup = null
    
    onMounted(() => {
      // Set up enhanced keyboard navigation for theme toggle
      const themeToggleElement = document.querySelector('.theme-toggle')
      if (themeToggleElement) {
        keyboardCleanup = setupThemeToggleKeyboard(themeToggleElement, handleToggle, {
          preventDefault: true,
          announceActivation: true
        })
      }
    })
    
    onUnmounted(() => {
      // Clean up keyboard event listeners
      if (keyboardCleanup) {
        keyboardCleanup()
      }
    })

    return {
      // State
      currentTheme,
      effectiveTheme,
      isDarkTheme,
      isAutoTheme,
      isChanging,
      isHighContrast,

      // Computed UI properties
      currentIcon,
      currentThemeLabel,
      toggleLabel,
      highContrastLabel,

      // Actions
      handleToggle,
      handleKeydown,
      handleHighContrastToggle,
      handleHighContrastKeydown,

      // Icon components
      MoonIcon,
      SunIcon,
      MonitorIcon,
      ContrastIcon
    }
  }
}
</script>

<style scoped>
@import '@/assets/css/components/theme-toggle.css';
</style>
