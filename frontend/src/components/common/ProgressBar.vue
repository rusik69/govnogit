<template>
  <div :class="['progress-bar', `progress-bar--${variant}`, { 'progress-bar--indeterminate': indeterminate }]">
    <div v-if="label" class="progress-bar__label">
      <span class="progress-bar__text">{{ label }}</span>
      <span v-if="!indeterminate && showPercentage" class="progress-bar__percentage">
        {{ Math.round(value) }}%
      </span>
    </div>
    <div class="progress-bar__track">
      <div
        class="progress-bar__fill"
        :style="fillStyle"
        :aria-valuenow="indeterminate ? undefined : value"
        :aria-valuemin="indeterminate ? undefined : 0"
        :aria-valuemax="indeterminate ? undefined : 100"
        role="progressbar"
        :aria-label="ariaLabel || label"
      />
    </div>
    <div v-if="description" class="progress-bar__description">
      {{ description }}
    </div>
  </div>
</template>

<script>
export default {
  name: 'ProgressBar',
  props: {
    value: {
      type: Number,
      default: 0,
      validator: (value) => value >= 0 && value <= 100
    },
    variant: {
      type: String,
      default: 'primary',
      validator: (value) => ['primary', 'success', 'warning', 'error'].includes(value)
    },
    size: {
      type: String,
      default: 'medium',
      validator: (value) => ['small', 'medium', 'large'].includes(value)
    },
    label: {
      type: String,
      default: ''
    },
    description: {
      type: String,
      default: ''
    },
    showPercentage: {
      type: Boolean,
      default: true
    },
    indeterminate: {
      type: Boolean,
      default: false
    },
    ariaLabel: {
      type: String,
      default: ''
    },
    animated: {
      type: Boolean,
      default: true
    }
  },
  computed: {
    fillStyle() {
      if (this.indeterminate) {
        return {}
      }

      return {
        width: `${Math.min(Math.max(this.value, 0), 100)}%`,
        transition: this.animated ? 'width 0.3s ease-in-out' : 'none'
      }
    }
  }
}
</script>

<style scoped>
.progress-bar {
  width: 100%;
}

.progress-bar__label {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.5rem;
  font-size: 0.875rem;
  font-weight: 500;
}

.progress-bar__text {
  color: #374151;
}

.progress-bar__percentage {
  color: #6b7280;
  font-variant-numeric: tabular-nums;
}

.progress-bar__track {
  width: 100%;
  height: 0.5rem;
  background-color: #e5e7eb;
  border-radius: 0.25rem;
  overflow: hidden;
  position: relative;
}

.progress-bar--small .progress-bar__track {
  height: 0.25rem;
}

.progress-bar--large .progress-bar__track {
  height: 0.75rem;
}

.progress-bar__fill {
  height: 100%;
  border-radius: inherit;
  transition: width 0.3s ease-in-out;
}

/* Variants */
.progress-bar--primary .progress-bar__fill {
  background-color: #3b82f6;
}

.progress-bar--success .progress-bar__fill {
  background-color: #10b981;
}

.progress-bar--warning .progress-bar__fill {
  background-color: #f59e0b;
}

.progress-bar--error .progress-bar__fill {
  background-color: #ef4444;
}

/* Indeterminate animation */
.progress-bar--indeterminate .progress-bar__fill {
  width: 30% !important;
  animation: progress-indeterminate 2s ease-in-out infinite;
}

@keyframes progress-indeterminate {
  0% {
    transform: translateX(-100%);
  }
  50% {
    transform: translateX(0%);
  }
  100% {
    transform: translateX(333.33%);
  }
}

.progress-bar__description {
  margin-top: 0.25rem;
  font-size: 0.75rem;
  color: #6b7280;
  line-height: 1.4;
}

/* Accessibility */
@media (prefers-reduced-motion: reduce) {
  .progress-bar__fill {
    transition: none;
  }

  .progress-bar--indeterminate .progress-bar__fill {
    animation: none;
    width: 100% !important;
    transform: none;
  }
}

/* Dark mode support */
@media (prefers-color-scheme: dark) {
  .progress-bar__text {
    color: #f3f4f6;
  }

  .progress-bar__percentage {
    color: #9ca3af;
  }

  .progress-bar__track {
    background-color: #374151;
  }

  .progress-bar__description {
    color: #9ca3af;
  }
}

/* Focus styles for accessibility */
.progress-bar__fill:focus {
  outline: 2px solid #3b82f6;
  outline-offset: 2px;
}
</style>
