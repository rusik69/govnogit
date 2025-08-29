<template>
  <div
    :class="['loading-spinner', sizeClass, { 'loading-spinner--overlay': overlay }]"
    role="status"
    :aria-label="accessibleLabel"
    :aria-live="overlay ? 'assertive' : 'polite'"
  >
    <div v-if="overlay" class="loading-spinner__backdrop" @click="handleBackdropClick">
      <div class="loading-spinner__container">
        <div class="loading-spinner__icon">
          <svg
            class="loading-spinner__svg"
            viewBox="0 0 50 50"
            aria-hidden="true"
          >
            <circle
              class="loading-spinner__circle"
              cx="25"
              cy="25"
              r="20"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-dasharray="31.416"
              stroke-dashoffset="31.416"
            />
          </svg>
        </div>
        <div v-if="message" class="loading-spinner__message">
          {{ message }}
        </div>
      </div>
    </div>
    <div v-else class="loading-spinner__container">
      <div class="loading-spinner__icon">
        <svg
          class="loading-spinner__svg"
          viewBox="0 0 50 50"
          aria-hidden="true"
        >
          <circle
            class="loading-spinner__circle"
            cx="25"
            cy="25"
            r="20"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-dasharray="31.416"
            stroke-dashoffset="31.416"
          />
        </svg>
      </div>
      <div v-if="message" class="loading-spinner__message">
        {{ message }}
      </div>
    </div>
    <span class="sr-only">{{ accessibleLabel }}</span>
  </div>
</template>

<script>
export default {
  name: 'LoadingSpinner',
  props: {
    size: {
      type: String,
      default: 'medium',
      validator: (value) => ['small', 'medium', 'large'].includes(value)
    },
    message: {
      type: String,
      default: ''
    },
    overlay: {
      type: Boolean,
      default: false
    },
    dismissible: {
      type: Boolean,
      default: false
    },
    ariaLabel: {
      type: String,
      default: ''
    }
  },
  emits: ['dismiss'],
  computed: {
    sizeClass() {
      return `loading-spinner--${this.size}`
    },
    accessibleLabel() {
      if (this.ariaLabel) {
        return this.ariaLabel
      }
      return this.message || 'Loading content, please wait'
    }
  },
  mounted() {
    // Announce loading state to screen readers
    if (this.overlay) {
      this.$announce?.(this.accessibleLabel, 'assertive')
    }
  },
  beforeUnmount() {
    // Announce completion when loading is done
    if (this.overlay) {
      this.$announce?.('Loading complete', 'polite')
    }
  },
  methods: {
    handleBackdropClick() {
      if (this.dismissible) {
        this.$emit('dismiss')
      }
    }
  }
}
</script>

<style scoped>
.loading-spinner {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.loading-spinner--overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 9998;
}

.loading-spinner__backdrop {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: var(--modal-overlay-bg);
  display: flex;
  align-items: center;
  justify-content: center;
}

.loading-spinner__container {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-3);
}

.loading-spinner__icon {
  display: flex;
  align-items: center;
  justify-content: center;
}

.loading-spinner__svg {
  animation: loading-spinner-rotate 2s linear infinite;
  color: var(--color-primary);
}

.loading-spinner--small .loading-spinner__svg {
  width: var(--space-4);
  height: var(--space-4);
}

.loading-spinner--medium .loading-spinner__svg {
  width: var(--space-6);
  height: var(--space-6);
}

.loading-spinner--large .loading-spinner__svg {
  width: var(--space-8);
  height: var(--space-8);
}

.loading-spinner--overlay .loading-spinner__svg {
  width: var(--space-12);
  height: var(--space-12);
  color: var(--color-text-inverse);
}

.loading-spinner__circle {
  animation: loading-spinner-dash 1.5s ease-in-out infinite;
}

.loading-spinner__message {
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
  text-align: center;
  font-weight: var(--font-weight-medium);
}

.loading-spinner--overlay .loading-spinner__message {
  color: white;
  font-size: 1rem;
}

@keyframes loading-spinner-rotate {
  100% {
    transform: rotate(360deg);
  }
}

@keyframes loading-spinner-dash {
  0% {
    stroke-dasharray: 1, 150;
    stroke-dashoffset: 0;
  }
  50% {
    stroke-dasharray: 90, 150;
    stroke-dashoffset: -35;
  }
  100% {
    stroke-dasharray: 90, 150;
    stroke-dashoffset: -124;
  }
}

/* Screen reader only text */
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

/* Responsive adjustments */
@media (max-width: 768px) {
  .loading-spinner__message {
    font-size: 0.8rem;
  }

  .loading-spinner--overlay .loading-spinner__message {
    font-size: 0.9rem;
  }
}

/* Accessibility */
@media (prefers-reduced-motion: reduce) {
  .loading-spinner__svg,
  .loading-spinner__circle {
    animation: none;
  }

  .loading-spinner__svg {
    opacity: 0.7;
  }

  .loading-spinner__svg::after {
    content: '⏳';
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    font-size: 1.2em;
  }
}

/* High contrast mode */
@media (prefers-contrast: high) {
  .loading-spinner__svg {
    color: #000 !important;
  }

  .loading-spinner--overlay .loading-spinner__svg {
    color: #fff !important;
  }

  .loading-spinner__message {
    color: #000 !important;
    font-weight: 600;
  }

  .loading-spinner--overlay .loading-spinner__message {
    color: #fff !important;
  }
}
</style>
