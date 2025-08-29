<template>
  <div :class="['skeleton-loader', `skeleton-loader--${variant}`]">
    <div
      v-for="(line, index) in lines"
      :key="index"
      :class="[
        'skeleton-loader__line',
        { 'skeleton-loader__line--last': index === lines - 1 && lastLineWidth }
      ]"
      :style="getLineStyle(index)"
    />
  </div>
</template>

<script>
export default {
  name: 'SkeletonLoader',
  props: {
    lines: {
      type: Number,
      default: 3
    },
    variant: {
      type: String,
      default: 'text',
      validator: (value) => ['text', 'card', 'list-item', 'avatar', 'button'].includes(value)
    },
    height: {
      type: String,
      default: null
    },
    width: {
      type: String,
      default: null
    },
    lastLineWidth: {
      type: String,
      default: '60%'
    },
    animated: {
      type: Boolean,
      default: true
    }
  },
  computed: {
    containerStyle() {
      const style = {}
      if (this.height) style.height = this.height
      if (this.width) style.width = this.width
      return style
    }
  },
  methods: {
    getLineStyle(index) {
      const style = {}

      if (this.variant === 'avatar') {
        style.width = '3rem'
        style.height = '3rem'
        style.borderRadius = '50%'
      } else if (this.variant === 'button') {
        style.width = '6rem'
        style.height = '2.5rem'
        style.borderRadius = '0.375rem'
      } else if (this.variant === 'card') {
        if (index === 0) {
          style.height = '12rem'
          style.borderRadius = '0.5rem'
          style.marginBottom = '1rem'
        } else {
          style.height = '1rem'
          if (index === this.lines - 1) {
            style.width = this.lastLineWidth
          }
        }
      } else if (this.variant === 'list-item') {
        if (index === 0) {
          style.width = '2.5rem'
          style.height = '2.5rem'
          style.borderRadius = '50%'
          style.display = 'inline-block'
          style.marginRight = '0.75rem'
          style.verticalAlign = 'top'
        } else {
          style.height = '1rem'
          style.marginTop = '0.5rem'
          if (index === this.lines - 1) {
            style.width = this.lastLineWidth
          }
        }
      } else {
        // text variant
        style.height = '1rem'
        if (index === this.lines - 1) {
          style.width = this.lastLineWidth
        }
      }

      return style
    }
  }
}
</script>

<style scoped>
.skeleton-loader {
  display: block;
}

.skeleton-loader__line {
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  border-radius: 0.25rem;
  margin-bottom: 0.5rem;
  width: 100%;
  height: 1rem;
}

.skeleton-loader__line:last-child {
  margin-bottom: 0;
}

.skeleton-loader__line--last {
  width: 60%;
}

/* Animation */
.skeleton-loader__line {
  animation: skeleton-loading 1.5s ease-in-out infinite;
}

@keyframes skeleton-loading {
  0% {
    background-position: -200% 0;
  }
  100% {
    background-position: 200% 0;
  }
}

/* Variants */
.skeleton-loader--card .skeleton-loader__line:first-child {
  height: 12rem;
  border-radius: 0.5rem;
  margin-bottom: 1rem;
}

.skeleton-loader--list-item {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
}

.skeleton-loader--list-item .skeleton-loader__line:first-child {
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 50%;
  flex-shrink: 0;
  margin-bottom: 0;
}

.skeleton-loader--list-item .skeleton-loader__line:not(:first-child) {
  flex: 1;
  margin-top: 0.25rem;
}

.skeleton-loader--avatar .skeleton-loader__line {
  width: 3rem;
  height: 3rem;
  border-radius: 50%;
}

.skeleton-loader--button .skeleton-loader__line {
  width: 6rem;
  height: 2.5rem;
  border-radius: 0.375rem;
}

/* Accessibility */
@media (prefers-reduced-motion: reduce) {
  .skeleton-loader__line {
    animation: none;
    background: #f0f0f0;
  }
}

/* Dark mode support */
@media (prefers-color-scheme: dark) {
  .skeleton-loader__line {
    background: linear-gradient(90deg, #374151 25%, #4b5563 50%, #374151 75%);
    background-size: 200% 100%;
  }

  @media (prefers-reduced-motion: reduce) {
    .skeleton-loader__line {
      background: #374151;
    }
  }
}
</style>
