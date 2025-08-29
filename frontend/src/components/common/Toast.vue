<template>
  <Teleport to="body">
    <div class="toast-container">
      <TransitionGroup name="toast" tag="div">
        <div
          v-for="toast in toasts"
          :key="toast.id"
          :class="[
            'toast',
            `toast--${toast.type}`,
            { 'toast--dismissible': toast.dismissible }
          ]"
          @click="toast.dismissible && dismiss(toast.id)"
        >
          <div class="toast__icon">
            <component :is="getIcon(toast.type)" />
          </div>
          <div class="toast__content">
            <div v-if="toast.title" class="toast__title">{{ toast.title }}</div>
            <div class="toast__message">{{ toast.message }}</div>
          </div>
          <button
            v-if="toast.dismissible"
            class="toast__close"
            @click.stop="dismiss(toast.id)"
            aria-label="Close notification"
          >
            <CloseIcon />
          </button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<script>
import { computed } from 'vue'
import { useStore } from 'vuex'
import CheckCircleIcon from './icons/CheckCircleIcon.vue'
import ExclamationTriangleIcon from './icons/ExclamationTriangleIcon.vue'
import XCircleIcon from './icons/XCircleIcon.vue'
import InformationCircleIcon from './icons/InformationCircleIcon.vue'
import CloseIcon from './icons/CloseIcon.vue'

export default {
  name: 'Toast',
  components: {
    CheckCircleIcon,
    ExclamationTriangleIcon,
    XCircleIcon,
    InformationCircleIcon,
    CloseIcon
  },
  setup() {
    const store = useStore()

    const toasts = computed(() => store.state.toasts || [])

    const getIcon = (type) => {
      const icons = {
        success: 'CheckCircleIcon',
        error: 'XCircleIcon',
        warning: 'ExclamationTriangleIcon',
        info: 'InformationCircleIcon'
      }
      return icons[type] || 'InformationCircleIcon'
    }

    const dismiss = (id) => {
      store.dispatch('dismissToast', id)
    }

    return {
      toasts,
      getIcon,
      dismiss
    }
  }
}
</script>

<style scoped>
.toast-container {
  position: fixed;
  top: var(--space-4);
  right: var(--space-4);
  z-index: var(--z-index-toast);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  max-width: 400px;
}

.toast {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  padding: var(--space-4);
  background: var(--card-bg);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-xl);
  border-left: 4px solid;
  min-width: 300px;
  max-width: 400px;
}

.toast--success {
  border-left-color: var(--color-success);
}

.toast--error {
  border-left-color: var(--color-error);
}

.toast--warning {
  border-left-color: var(--color-warning);
}

.toast--info {
  border-left-color: var(--color-info);
}

.toast--dismissible {
  cursor: pointer;
}

.toast__icon {
  flex-shrink: 0;
  width: 1.25rem;
  height: 1.25rem;
  margin-top: 0.125rem;
}

.toast--success .toast__icon {
  color: #10b981;
}

.toast--error .toast__icon {
  color: #ef4444;
}

.toast--warning .toast__icon {
  color: #f59e0b;
}

.toast--info .toast__icon {
  color: #3b82f6;
}

.toast__content {
  flex: 1;
  min-width: 0;
}

.toast__title {
  font-weight: 600;
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: #111827;
  margin-bottom: 0.25rem;
}

.toast__message {
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: #6b7280;
  word-wrap: break-word;
}

.toast__close {
  flex-shrink: 0;
  width: 1.25rem;
  height: 1.25rem;
  color: #9ca3af;
  background: none;
  border: none;
  cursor: pointer;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.toast__close:hover {
  color: #6b7280;
}

.toast-enter-active,
.toast-leave-active {
  transition: all 0.3s ease;
}

.toast-enter-from {
  opacity: 0;
  transform: translateX(100%);
}

.toast-leave-to {
  opacity: 0;
  transform: translateX(100%);
}

.toast-move {
  transition: transform 0.3s ease;
}

@media (max-width: 640px) {
  .toast-container {
    left: 1rem;
    right: 1rem;
    max-width: none;
  }

  .toast {
    min-width: auto;
    max-width: none;
  }
}
</style>
