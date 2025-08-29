<!--
  Theme Persistence and System Preference Demo
  Demonstrates the enhanced theme persistence and system preference detection functionality
-->
<template>
  <div class="theme-demo">
    <div class="demo-header">
      <h2>Theme Persistence & System Preference Demo</h2>
      <p>This demo shows the enhanced theme persistence and system preference detection features.</p>
    </div>

    <div class="demo-section">
      <h3>Current Theme State</h3>
      <div class="theme-info">
        <div class="info-item">
          <label>Current Theme:</label>
          <span class="value">{{ currentTheme }}</span>
        </div>
        <div class="info-item">
          <label>Effective Theme:</label>
          <span class="value">{{ effectiveTheme }}</span>
        </div>
        <div class="info-item">
          <label>System Preference:</label>
          <span class="value">{{ systemPreference }}</span>
        </div>
        <div class="info-item">
          <label>Has Manual Override:</label>
          <span class="value">{{ hasManualOverride ? 'Yes' : 'No' }}</span>
        </div>
        <div class="info-item">
          <label>Is Initialized:</label>
          <span class="value">{{ isInitialized ? 'Yes' : 'No' }}</span>
        </div>
      </div>
    </div>

    <div class="demo-section">
      <h3>Theme Controls</h3>
      <div class="theme-controls">
        <button 
          v-for="theme in availableThemes" 
          :key="theme"
          @click="setTheme(theme)"
          :class="{ active: currentTheme === theme }"
          class="theme-btn"
        >
          {{ getThemeName(theme) }}
        </button>
      </div>
    </div>

    <div class="demo-section">
      <h3>Storage Information</h3>
      <div class="storage-info">
        <div class="info-item">
          <label>localStorage Available:</label>
          <span class="value">{{ storageInfo.isAvailable ? 'Yes' : 'No' }}</span>
        </div>
        <div class="info-item">
          <label>Has Stored Data:</label>
          <span class="value">{{ storageInfo.hasData ? 'Yes' : 'No' }}</span>
        </div>
        <div class="info-item" v-if="storageInfo.data">
          <label>Stored Data:</label>
          <pre class="json-data">{{ JSON.stringify(storageInfo.data, null, 2) }}</pre>
        </div>
        <div class="info-item" v-if="storageInfo.error">
          <label>Storage Error:</label>
          <span class="error">{{ storageInfo.error }}</span>
        </div>
      </div>
    </div>

    <div class="demo-section">
      <h3>System Preference Detection</h3>
      <div class="system-info">
        <p>
          The system automatically detects your OS theme preference using 
          <code>window.matchMedia('(prefers-color-scheme: dark)')</code>.
        </p>
        <p>
          When theme is set to "Auto", it will follow your system preference.
          Manual theme selections override the system preference.
        </p>
        <div class="info-item">
          <label>Media Query Supported:</label>
          <span class="value">{{ mediaQuerySupported ? 'Yes' : 'No' }}</span>
        </div>
      </div>
    </div>

    <div class="demo-section">
      <h3>Persistence Test</h3>
      <div class="persistence-test">
        <p>Test theme persistence by:</p>
        <ol>
          <li>Select a theme above</li>
          <li>Refresh the page</li>
          <li>The selected theme should be restored</li>
        </ol>
        <button @click="clearStorage" class="clear-btn">
          Clear Stored Theme
        </button>
        <button @click="refreshStorageInfo" class="refresh-btn">
          Refresh Storage Info
        </button>
      </div>
    </div>

    <div class="demo-section" v-if="error">
      <h3>Error</h3>
      <div class="error-display">
        {{ error }}
      </div>
    </div>
  </div>
</template>

<script>
import { useTheme } from '@/composables/useTheme'
import themeService from '@/services/theme'

export default {
  name: 'ThemePersistenceDemo',
  setup() {
    const {
      currentTheme,
      effectiveTheme,
      systemPreference,
      hasManualOverride,
      isInitialized,
      availableThemes,
      themeConfig,
      setTheme,
      error
    } = useTheme()

    return {
      currentTheme,
      effectiveTheme,
      systemPreference,
      hasManualOverride,
      isInitialized,
      availableThemes,
      themeConfig,
      setTheme,
      error
    }
  },
  data() {
    return {
      storageInfo: {},
      mediaQuerySupported: false
    }
  },
  mounted() {
    this.refreshStorageInfo()
    this.checkMediaQuerySupport()
  },
  methods: {
    getThemeName(theme) {
      const config = this.themeConfig
      return config?.themes?.[theme]?.name || theme
    },
    
    refreshStorageInfo() {
      try {
        this.storageInfo = themeService.getStorageInfo()
      } catch (error) {
        this.storageInfo = { error: error.message }
      }
    },
    
    checkMediaQuerySupport() {
      try {
        this.mediaQuerySupported = typeof window !== 'undefined' && 
                                   typeof window.matchMedia === 'function'
      } catch (error) {
        this.mediaQuerySupported = false
      }
    },
    
    clearStorage() {
      try {
        const result = themeService.clearStoredTheme()
        if (result) {
          this.refreshStorageInfo()
          // Reset to default theme
          this.setTheme('auto')
        } else {
          alert('Failed to clear stored theme')
        }
      } catch (error) {
        alert('Error clearing storage: ' + error.message)
      }
    }
  }
}
</script>

<style scoped>
.theme-demo {
  max-width: 800px;
  margin: 0 auto;
  padding: 20px;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

.demo-header {
  text-align: center;
  margin-bottom: 30px;
}

.demo-header h2 {
  color: var(--color-text-primary, #1e293b);
  margin-bottom: 10px;
}

.demo-header p {
  color: var(--color-text-secondary, #64748b);
}

.demo-section {
  background: var(--color-bg-secondary, #f8fafc);
  border: 1px solid var(--color-border-light, #e2e8f0);
  border-radius: 8px;
  padding: 20px;
  margin-bottom: 20px;
}

.demo-section h3 {
  color: var(--color-text-primary, #1e293b);
  margin-top: 0;
  margin-bottom: 15px;
}

.theme-info,
.storage-info,
.system-info {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.info-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.info-item label {
  font-weight: 600;
  color: var(--color-text-primary, #1e293b);
  min-width: 150px;
}

.info-item .value {
  color: var(--color-text-secondary, #64748b);
  font-family: monospace;
}

.json-data {
  background: var(--color-bg-tertiary, #f1f5f9);
  border: 1px solid var(--color-border-medium, #cbd5e1);
  border-radius: 4px;
  padding: 10px;
  font-size: 12px;
  overflow-x: auto;
  margin: 0;
}

.theme-controls {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.theme-btn {
  padding: 10px 20px;
  border: 2px solid var(--color-border-medium, #cbd5e1);
  border-radius: 6px;
  background: var(--color-bg-primary, #ffffff);
  color: var(--color-text-primary, #1e293b);
  cursor: pointer;
  transition: all 0.2s ease;
}

.theme-btn:hover {
  border-color: var(--color-accent-primary, #3b82f6);
  background: var(--color-accent-primary, #3b82f6);
  color: white;
}

.theme-btn.active {
  border-color: var(--color-accent-primary, #3b82f6);
  background: var(--color-accent-primary, #3b82f6);
  color: white;
  font-weight: 600;
}

.persistence-test ol {
  color: var(--color-text-secondary, #64748b);
  margin: 10px 0;
}

.clear-btn,
.refresh-btn {
  padding: 8px 16px;
  border: 1px solid var(--color-border-medium, #cbd5e1);
  border-radius: 4px;
  background: var(--color-bg-primary, #ffffff);
  color: var(--color-text-primary, #1e293b);
  cursor: pointer;
  margin-right: 10px;
  margin-top: 10px;
}

.clear-btn:hover,
.refresh-btn:hover {
  background: var(--color-bg-tertiary, #f1f5f9);
}

.error-display {
  color: var(--color-error, #ef4444);
  background: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: 4px;
  padding: 10px;
}

.error {
  color: var(--color-error, #ef4444);
}

code {
  background: var(--color-bg-tertiary, #f1f5f9);
  padding: 2px 4px;
  border-radius: 3px;
  font-size: 0.9em;
}
</style>