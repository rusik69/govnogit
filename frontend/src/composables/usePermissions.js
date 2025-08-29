import { computed } from 'vue'
import { useStore } from 'vuex'

export function usePermissions() {
  const store = useStore()

  const isAuthenticated = computed(() => store.getters.isAuthenticated)
  const currentUser = computed(() => store.getters.currentUser)

  return {
    isAuthenticated,
    currentUser
  }
}
