<template>
  <transition name="network-status">
    <div 
      v-if="showStatus" 
      class="network-status" 
      :class="statusClass"
      :data-theme="currentTheme"
      role="alert"
      :aria-live="isOnline ? 'polite' : 'assertive'"
    >
      <div class="network-status__content">
        <div class="network-status__icon">
          <component :is="statusIcon" />
        </div>
        <div class="network-status__text">
          <span class="network-status__message">{{ statusMessage }}</span>
          <span v-if="queuedRequests > 0" class="network-status__queue">
            {{ queuedRequests }} requests queued
          </span>
        </div>
        <button 
          v-if="showRetryButton"
          class="network-status__retry"
          @click="retryConnection"
          :disabled="isRetrying"
        >
          <span v-if="isRetrying" class="network-status__spinner"></span>
          {{ isRetrying ? 'Retrying...' : 'Retry' }}
        </button>
        <button 
          class="network-status__close"
          @click="hideStatus"
          :aria-label="'Close ' + statusMessage"
        >
          <XMarkIcon />
        </button>
      </div>
    </div>
  </transition>
</template>

<script>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useStore } from 'vuex'
import { getNetworkStatus, forceProcessQueue } from '@/services/api'

// Icon components
const WifiIcon = () => ({
  template: `
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-5 h-5">
      <path stroke-linecap="round" stroke-linejoin="round" d="M8.288 15.038a5.25 5.25 0 0 1 7.424 0M5.106 11.856c3.807-3.808 9.98-3.808 13.788 0M1.924 8.674c5.565-5.565 14.587-5.565 20.152 0M12.53 18.22l-.53.53-.53-.53a.75.75 0 0 1 1.06 0Z" />
    </svg>
  `
})

const WifiSlashIcon = () => ({
  template: `
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-5 h-5">
      <path stroke-linecap="round" stroke-linejoin="round" d="M3 3l18 18M10.5 6.75a8.25 8.25 0 0 1 11.697 0M6.75 10.5a5.25 5.25 0 0 1 7.424 0M3 13.5a2.25 2.25 0 0 1 3.182 0l.318.318m0 0a2.25 2.25 0 0 1 3.182 0l.318.318m0 0a2.25 2.25 0 0 1 3.182 0" />
    </svg>
  `
})

const ExclamationTriangleIcon = () => ({
  template: `
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-5 h-5">
      <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
    </svg>
  `
})

const XMarkIcon = () => ({
  template: `
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4">
      <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  `
})

export default {
  name: 'NetworkStatus',
  components: {
    WifiIcon,
    WifiSlashIcon,
    ExclamationTriangleIcon,
    XMarkIcon
  },
  props: {
    autoHide: {
      type: Boolean,
      default: true
    },
    hideDelay: {
      type: Number,
      default: 5000
    }
  },
  setup(props) {
    const store = useStore()
    
    const showStatus = ref(false)
    const isRetrying = ref(false)
    const queuedRequests = ref(0)
    const hideTimeout = ref(null)
    const statusCheckInterval = ref(null)

    // Computed properties
    const currentTheme = computed(() => store.getters['theme/effectiveTheme'] || 'light')
    const isOnline = computed(() => store.getters.isOnline)
    const networkStatus = computed(() => store.getters.networkStatus)

    const statusClass = computed(() => ({
      'network-status--online': isOnline.value,
      'network-status--offline': !isOnline.value,
      'network-status--retrying': isRetrying.value
    }))

    const statusIcon = computed(() => {
      if (isRetrying.value) return ExclamationTriangleIcon
      return isOnline.value ? WifiIcon : WifiSlashIcon
    })

    const statusMessage = computed(() => {
      if (isRetrying.value) return 'Checking connection...'
      if (isOnline.value) return 'Connection restored'
      return 'No internet connection'
    })

    const showRetryButton = computed(() => {
      return !isOnline.value && !isRetrying.value
    })

    // Methods
    const updateQueuedRequests = () => {
      const status = getNetworkStatus()
      queuedRequests.value = status.queuedRequestsCount
    }

    const showStatusBar = () => {
      showStatus.value = true
      
      // Clear existing timeout
      if (hideTimeout.value) {
        clearTimeout(hideTimeout.value)
        hideTimeout.value = null
      }

      // Auto-hide for online status
      if (props.autoHide && isOnline.value) {
        hideTimeout.value = setTimeout(() => {
          hideStatus()
        }, props.hideDelay)
      }
    }

    const hideStatus = () => {
      showStatus.value = false
      
      if (hideTimeout.value) {
        clearTimeout(hideTimeout.value)
        hideTimeout.value = null
      }
    }

    const retryConnection = async () => {
      if (isRetrying.value) return

      isRetrying.value = true

      try {
        // Try to make a test request
        const response = await fetch('/favicon.ico', {
          method: 'HEAD',
          cache: 'no-cache',
          mode: 'no-cors'
        })

        if (response.ok || response.type === 'opaque') {
          // Connection successful
          store.dispatch('updateNetworkStatus', true)
          
          // Process queued requests
          forceProcessQueue()
          
          // Announce success
          if (window.$announceSuccess) {
            window.$announceSuccess('Connection restored')
          }
        } else {
          throw new Error('Connection test failed')
        }
      } catch (error) {
        console.error('Connection retry failed:', error)
        
        // Announce failure
        if (window.$announceError) {
          window.$announceError('Connection retry failed')
        }
      } finally {
        isRetrying.value = false
      }
    }

    // Watch for network status changes
    watch(isOnline, (newStatus, oldStatus) => {
      if (newStatus !== oldStatus) {
        showStatusBar()
        updateQueuedRequests()
        
        // Announce status change to screen readers
        const message = newStatus ? 'Internet connection restored' : 'Internet connection lost'
        if (window.$announce) {
          window.$announce(message, newStatus ? 'polite' : 'assertive')
        }
      }
    })

    // Lifecycle hooks
    onMounted(() => {
      // Update queued requests count periodically
      statusCheckInterval.value = setInterval(updateQueuedRequests, 2000)
      
      // Initial update
      updateQueuedRequests()
      
      // Show status if currently offline
      if (!isOnline.value) {
        showStatusBar()
      }
    })

    onUnmounted(() => {
      if (hideTimeout.value) {
        clearTimeout(hideTimeout.value)
      }
      
      if (statusCheckInterval.value) {
        clearInterval(statusCheckInterval.value)
      }
    })

    return {
      showStatus,
      isRetrying,
      queuedRequests,
      currentTheme,
      isOnline,
      statusClass,
      statusIcon,
      statusMessage,
      showRetryButton,
      hideStatus,
      retryConnection
    }
  }
}
</script>

<style scoped>
.network-status {
  position: fixed;
  top: 1rem;
  left: 50%;
  transform: translateX(-50%);
  z-index: 1000;
  max-width: 400px;
  width: calc(100% - 2rem);
  border-radius: 0.5rem;
  box-shadow: var(--shadow-lg);
  backdrop-filter: blur(8px);
}

.network-status--online {
  background: rgba(16, 185, 129, 0.95);
  border: 1px solid rgba(16, 185, 129, 0.3);
  color: white;
}

.network-status--offline {
  background: rgba(239, 68, 68, 0.95);
  border: 1px solid rgba(239, 68, 68, 0.3);
  color: white;
}

.network-status--retrying {
  background: rgba(245, 158, 11, 0.95);
  border: 1px solid rgba(245, 158, 11, 0.3);
  color: white;
}

.network-status__content {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 1rem;
}

.network-status__icon {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.network-status__text {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.network-status__message {
  font-weight: 500;
  font-size: 0.875rem;
}

.network-status__queue {
  font-size: 0.75rem;
  opacity: 0.9;
}

.network-status__retry {
  flex-shrink: 0;
  background: rgba(255, 255, 255, 0.2);
  border: 1px solid rgba(255, 255, 255, 0.3);
  color: white;
  padding: 0.375rem 0.75rem;
  border-radius: 0.25rem;
  font-size: 0.75rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  gap: 0.375rem;
}

.network-status__retry:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.3);
}

.network-status__retry:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.network-status__spinner {
  display: inline-block;
  width: 0.75rem;
  height: 0.75rem;
  border: 1px solid transparent;
  border-top: 1px solid currentColor;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.network-status__close {
  flex-shrink: 0;
  background: none;
  border: none;
  color: currentColor;
  cursor: pointer;
  padding: 0.25rem;
  border-radius: 0.25rem;
  transition: all 0.2s;
  opacity: 0.8;
}

.network-status__close:hover {
  opacity: 1;
  background: rgba(255, 255, 255, 0.2);
}

/* Transitions */
.network-status-enter-active,
.network-status-leave-active {
  transition: all 0.3s ease;
}

.network-status-enter-from {
  opacity: 0;
  transform: translateX(-50%) translateY(-100%);
}

.network-status-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(-100%);
}

/* Mobile responsive */
@media (max-width: 640px) {
  .network-status {
    top: 0.5rem;
    left: 0.5rem;
    right: 0.5rem;
    width: auto;
    transform: none;
  }

  .network-status__content {
    padding: 0.625rem 0.75rem;
    gap: 0.5rem;
  }

  .network-status__text {
    gap: 0.125rem;
  }

  .network-status__message {
    font-size: 0.8125rem;
  }

  .network-status__queue {
    font-size: 0.6875rem;
  }

  .network-status__retry {
    padding: 0.25rem 0.5rem;
    font-size: 0.6875rem;
  }
}

/* Reduced motion support */
@media (prefers-reduced-motion: reduce) {
  .network-status-enter-active,
  .network-status-leave-active {
    transition: opacity 0.2s ease;
  }

  .network-status-enter-from,
  .network-status-leave-to {
    transform: translateX(-50%);
  }

  .network-status__spinner {
    animation: none;
  }
}

/* High contrast mode support */
@media (prefers-contrast: high) {
  .network-status {
    border-width: 2px;
  }

  .network-status__retry {
    border-width: 2px;
  }
}
</style>