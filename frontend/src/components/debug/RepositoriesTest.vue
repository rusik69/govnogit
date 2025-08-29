<template>
  <div class="repositories-test">
    <h2>Repositories Component Test</h2>
    <p>Testing if Repositories component can load...</p>
    
    <div v-if="loading" class="test-loading">
      <div class="spinner"></div>
      <p>Loading Repositories component...</p>
    </div>
    
    <div v-else-if="error" class="test-error">
      <h3>❌ Component Load Failed</h3>
      <p>{{ error }}</p>
      <button @click="retry" class="retry-btn">Try Again</button>
    </div>
    
    <div v-else-if="componentLoaded" class="test-success">
      <h3>✅ Component Loaded Successfully</h3>
      <p>Repositories component is working correctly.</p>
      <div class="component-container">
        <Repositories />
      </div>
    </div>
  </div>
</template>

<script>
import { ref, onMounted } from 'vue'

export default {
  name: 'RepositoriesTest',
  setup() {
    const loading = ref(true)
    const error = ref(null)
    const componentLoaded = ref(false)
    const Repositories = ref(null)

    const loadComponent = async () => {
      loading.value = true
      error.value = null
      
      try {
        console.log('Attempting to load Repositories component...')
        
        // Try to import the Repositories component
        const module = await import('@/views/Repositories.vue')
        console.log('Repositories component loaded:', module)
        
        Repositories.value = module.default
        componentLoaded.value = true
        
        console.log('✅ Repositories component loaded successfully')
      } catch (err) {
        console.error('❌ Failed to load Repositories component:', err)
        error.value = `Failed to load component: ${err.message}`
      } finally {
        loading.value = false
      }
    }

    const retry = () => {
      loadComponent()
    }

    onMounted(() => {
      loadComponent()
    })

    return {
      loading,
      error,
      componentLoaded,
      Repositories,
      retry
    }
  }
}
</script>

<style scoped>
.repositories-test {
  padding: 2rem;
  max-width: 800px;
  margin: 0 auto;
}

.test-loading,
.test-error,
.test-success {
  text-align: center;
  padding: 2rem;
  border-radius: 8px;
  margin: 1rem 0;
}

.test-loading {
  background: #e3f2fd;
  border: 1px solid #2196f3;
}

.test-error {
  background: #ffebee;
  border: 1px solid #f44336;
}

.test-success {
  background: #e8f5e8;
  border: 1px solid #4caf50;
}

.spinner {
  width: 40px;
  height: 40px;
  border: 4px solid #e1e5e9;
  border-top: 4px solid #2196f3;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin: 0 auto 1rem;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.retry-btn {
  padding: 0.75rem 1.5rem;
  background: #f44336;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-weight: 500;
}

.retry-btn:hover {
  background: #d32f2f;
}

.component-container {
  margin-top: 2rem;
  border: 1px solid #ddd;
  border-radius: 8px;
  overflow: hidden;
}
</style>