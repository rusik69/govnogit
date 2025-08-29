<template>
  <div class="repositories-fallback">
    <div class="fallback-container">
      <div class="fallback-icon">📁</div>
      <h2>Repositories Temporarily Unavailable</h2>
      <p>We're having trouble loading the repositories page. This might be due to:</p>
      <ul class="fallback-reasons">
        <li>Network connectivity issues</li>
        <li>Server maintenance</li>
        <li>Browser compatibility problems</li>
      </ul>
      
      <div class="fallback-actions">
        <button @click="retry" class="btn-primary" :disabled="retrying">
          <span v-if="retrying" class="spinner"></span>
          {{ retrying ? 'Retrying...' : 'Try Again' }}
        </button>
        <button @click="refresh" class="btn-secondary">
          Refresh Page
        </button>
        <button @click="goHome" class="btn-outline">
          Go to Dashboard
        </button>
      </div>

      <div class="fallback-help">
        <details>
          <summary>Need help?</summary>
          <div class="help-content">
            <p>If this problem persists, try:</p>
            <ol>
              <li>Clear your browser cache and cookies</li>
              <li>Disable browser extensions temporarily</li>
              <li>Try using a different browser</li>
              <li>Check your internet connection</li>
            </ol>
            <p>If none of these work, please contact support.</p>
          </div>
        </details>
      </div>
    </div>
  </div>
</template>

<script>
import { ref } from 'vue'
import { useRouter } from 'vue-router'

export default {
  name: 'RepositoriesFallback',
  setup() {
    const router = useRouter()
    const retrying = ref(false)

    const retry = async () => {
      retrying.value = true
      
      try {
        // Wait a moment then try to reload the component
        await new Promise(resolve => setTimeout(resolve, 1000))
        
        // Force router to reload the current route
        await router.go(0)
      } catch (error) {
        console.error('Retry failed:', error)
      } finally {
        retrying.value = false
      }
    }

    const refresh = () => {
      window.location.reload()
    }

    const goHome = () => {
      router.push('/dashboard')
    }

    return {
      retrying,
      retry,
      refresh,
      goHome
    }
  }
}
</script>

<style scoped>
.repositories-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 60vh;
  padding: 2rem;
  background: var(--color-bg-secondary, #f8f9fa);
}

.fallback-container {
  max-width: 600px;
  text-align: center;
  background: var(--color-bg-primary, white);
  border: 1px solid var(--color-border-light, #e1e5e9);
  border-radius: 12px;
  padding: 3rem 2rem;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
}

.fallback-icon {
  font-size: 4rem;
  margin-bottom: 1.5rem;
  opacity: 0.7;
}

.fallback-container h2 {
  color: var(--color-text-primary, #333);
  margin-bottom: 1rem;
  font-size: 1.5rem;
  font-weight: 600;
}

.fallback-container p {
  color: var(--color-text-secondary, #666);
  margin-bottom: 1.5rem;
  line-height: 1.6;
}

.fallback-reasons {
  text-align: left;
  max-width: 400px;
  margin: 0 auto 2rem;
  color: var(--color-text-secondary, #666);
}

.fallback-reasons li {
  margin-bottom: 0.5rem;
}

.fallback-actions {
  display: flex;
  gap: 1rem;
  justify-content: center;
  margin-bottom: 2rem;
  flex-wrap: wrap;
}

.btn-primary,
.btn-secondary,
.btn-outline {
  padding: 0.75rem 1.5rem;
  border-radius: 8px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  border: 1px solid;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.9rem;
}

.btn-primary {
  background: var(--color-accent-primary, #007bff);
  color: white;
  border-color: var(--color-accent-primary, #007bff);
}

.btn-primary:hover:not(:disabled) {
  background: var(--color-accent-hover, #0056b3);
  border-color: var(--color-accent-hover, #0056b3);
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-secondary {
  background: var(--color-bg-tertiary, #6c757d);
  color: white;
  border-color: var(--color-bg-tertiary, #6c757d);
}

.btn-secondary:hover {
  background: var(--color-text-secondary, #545b62);
  border-color: var(--color-text-secondary, #545b62);
}

.btn-outline {
  background: transparent;
  color: var(--color-text-secondary, #666);
  border-color: var(--color-border-medium, #ccc);
}

.btn-outline:hover {
  background: var(--color-bg-tertiary, #f8f9fa);
  color: var(--color-text-primary, #333);
}

.spinner {
  width: 1rem;
  height: 1rem;
  border: 2px solid transparent;
  border-top: 2px solid currentColor;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.fallback-help {
  margin-top: 2rem;
  padding-top: 2rem;
  border-top: 1px solid var(--color-border-light, #e1e5e9);
}

.fallback-help details {
  text-align: left;
  max-width: 500px;
  margin: 0 auto;
}

.fallback-help summary {
  cursor: pointer;
  color: var(--color-text-secondary, #666);
  font-weight: 500;
  margin-bottom: 1rem;
  text-align: center;
}

.help-content {
  color: var(--color-text-secondary, #666);
  font-size: 0.9rem;
  line-height: 1.5;
}

.help-content ol {
  margin: 1rem 0;
  padding-left: 1.5rem;
}

.help-content li {
  margin-bottom: 0.5rem;
}

/* Mobile responsive */
@media (max-width: 640px) {
  .repositories-fallback {
    padding: 1rem;
  }

  .fallback-container {
    padding: 2rem 1.5rem;
  }

  .fallback-actions {
    flex-direction: column;
    align-items: center;
  }

  .btn-primary,
  .btn-secondary,
  .btn-outline {
    width: 100%;
    max-width: 200px;
    justify-content: center;
  }
}
</style>