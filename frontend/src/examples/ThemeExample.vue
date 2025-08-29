<!--
  Example component demonstrating useTheme composable usage
  This file shows how components can use the useTheme composable
  for theme management and event handling
-->
<template>
  <div class="theme-example" :class="getThemeClass">
    <h2>Theme Composable Example</h2>

    <!-- Theme Information Display -->
    <div class="theme-info">
      <p><strong>Current Theme:</strong> {{ currentTheme }}</p>
      <p><strong>Effective Theme:</strong> {{ effectiveTheme }}</p>
      <p><strong>System Preference:</strong> {{ systemPreference }}</p>
      <p><strong>Is Dark Theme:</strong> {{ isDarkTheme }}</p>
      <p><strong>Is Auto Theme:</strong> {{ isAutoTheme }}</p>
      <p><strong>Is Initialized:</strong> {{ isInitialized }}</p>
    </div>

    <!-- Theme Controls -->
    <div class="theme-controls">
      <button
        @click="setTheme('light')"
        :disabled="isChanging"
        class="theme-btn theme-btn--light"
      >
        Set Light Theme
      </button>

      <button
        @click="setTheme('dark')"
        :disabled="isChanging"
        class="theme-btn theme-btn--dark"
      >
        Set Dark Theme
      </button>

      <button
        @click="setTheme('auto')"
        :disabled="isChanging"
        class="theme-btn theme-btn--auto"
      >
        Set Auto Theme
      </button>

      <button
        @click="toggleTheme"
        :disabled="isChanging"
        class="theme-btn theme-btn--toggle"
      >
        {{ isChanging ? 'Changing...' : 'Toggle Theme' }}
      </button>
    </div>

    <!-- Theme Event Log -->
    <div class="theme-events">
      <h3>Theme Change Events</h3>
      <div class="event-log">
        <div
          v-for="event in themeEvents"
          :key="event.id"
          class="event-item"
        >
          <span class="event-time">{{ formatTime(event.timestamp) }}</span>
          <span class="event-theme">{{ event.theme }} → {{ event.effective }}</span>
        </div>
      </div>
    </div>

    <!-- Error Display -->
    <div v-if="hasError" class="theme-error">
      <p><strong>Error:</strong> {{ error }}</p>
      <button @click="clearError" class="error-clear-btn">Clear Error</button>
    </div>
  </div>
</template>

<script>
import { ref, onMounted, onUnmounted } from 'vue'
import { useTheme } from '@/composables/useTheme'

export default {
  name: 'ThemeExample',
  setup() {
    // Use the theme composable
    const {
      // Reactive state
      currentTheme,
      systemPreference,
      effectiveTheme,
      isInitialized,
      isChanging,
      hasError,
      error,
      isDarkTheme,
      isLightTheme,
      isAutoTheme,
      getThemeClass,

      // Actions
      setTheme,
      toggleTheme,
      clearError,
      onThemeChange
    } = useTheme()

    // Local state for event tracking
    const themeEvents = ref([])
    let eventId = 0
    let unsubscribeThemeChange = null

    // Track theme change events
    const handleThemeChange = (eventData) => {
      themeEvents.value.unshift({
        id: ++eventId,
        ...eventData
      })

      // Keep only last 10 events
      if (themeEvents.value.length > 10) {
        themeEvents.value = themeEvents.value.slice(0, 10)
      }
    }

    // Format timestamp for display
    const formatTime = (timestamp) => {
      return new Date(timestamp).toLocaleTimeString()
    }

    // Setup theme change listener
    onMounted(() => {
      unsubscribeThemeChange = onThemeChange(handleThemeChange)
    })

    // Cleanup on unmount
    onUnmounted(() => {
      if (unsubscribeThemeChange) {
        unsubscribeThemeChange()
      }
    })

    return {
      // Theme composable state and actions
      currentTheme,
      systemPreference,
      effectiveTheme,
      isInitialized,
      isChanging,
      hasError,
      error,
      isDarkTheme,
      isLightTheme,
      isAutoTheme,
      getThemeClass,
      setTheme,
      toggleTheme,
      clearError,

      // Local state and methods
      themeEvents,
      formatTime
    }
  }
}
</script>

<style scoped>
.theme-example {
  padding: 2rem;
  border-radius: 8px;
  background: var(--color-bg-secondary);
  border: 1px solid var(--color-border-light);
  max-width: 600px;
  margin: 2rem auto;
}

.theme-info {
  background: var(--color-bg-primary);
  padding: 1rem;
  border-radius: 6px;
  margin-bottom: 1.5rem;
  border: 1px solid var(--color-border-light);
}

.theme-info p {
  margin: 0.5rem 0;
  color: var(--color-text-primary);
}

.theme-controls {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-bottom: 1.5rem;
}

.theme-btn {
  padding: 0.5rem 1rem;
  border: 1px solid var(--color-border-medium);
  border-radius: 4px;
  background: var(--color-bg-primary);
  color: var(--color-text-primary);
  cursor: pointer;
  transition: all 0.2s ease;
}

.theme-btn:hover:not(:disabled) {
  background: var(--color-accent-primary);
  color: white;
  border-color: var(--color-accent-primary);
}

.theme-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.theme-events {
  background: var(--color-bg-primary);
  padding: 1rem;
  border-radius: 6px;
  border: 1px solid var(--color-border-light);
}

.theme-events h3 {
  margin: 0 0 1rem 0;
  color: var(--color-text-primary);
}

.event-log {
  max-height: 200px;
  overflow-y: auto;
}

.event-item {
  display: flex;
  justify-content: space-between;
  padding: 0.25rem 0;
  border-bottom: 1px solid var(--color-border-light);
  font-size: 0.875rem;
}

.event-time {
  color: var(--color-text-muted);
}

.event-theme {
  color: var(--color-text-primary);
  font-weight: 500;
}

.theme-error {
  background: var(--color-error);
  color: white;
  padding: 1rem;
  border-radius: 6px;
  margin-top: 1rem;
}

.error-clear-btn {
  background: rgba(255, 255, 255, 0.2);
  border: 1px solid rgba(255, 255, 255, 0.3);
  color: white;
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  cursor: pointer;
  margin-left: 1rem;
}

.error-clear-btn:hover {
  background: rgba(255, 255, 255, 0.3);
}

/* Theme-specific styling */
.theme-light {
  --example-accent: #3b82f6;
}

.theme-dark {
  --example-accent: #60a5fa;
}
</style>
