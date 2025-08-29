import { createStore } from 'vuex'

describe('Toast Store', () => {
  let store

  beforeEach(() => {
    store = createStore({
      state: {
        toasts: []
      },
      mutations: {
        ADD_TOAST(state, toast) {
          state.toasts.push({
            id: Date.now() + Math.random(),
            type: 'info',
            dismissible: true,
            duration: 5000,
            ...toast
          })
        },
        REMOVE_TOAST(state, id) {
          const index = state.toasts.findIndex(toast => toast.id === id)
          if (index > -1) {
            state.toasts.splice(index, 1)
          }
        },
        CLEAR_TOASTS(state) {
          state.toasts = []
        }
      },
      actions: {
        showToast({ commit }, toast) {
          const toastData = typeof toast === 'string' ? { message: toast } : toast
          commit('ADD_TOAST', toastData)

          if (toastData.duration && toastData.duration > 0) {
            setTimeout(() => {
              commit('REMOVE_TOAST', toastData.id)
            }, toastData.duration)
          }
        },

        showSuccessToast({ dispatch }, message) {
          dispatch('showToast', {
            type: 'success',
            message,
            duration: 4000
          })
        },

        showErrorToast({ dispatch }, message) {
          dispatch('showToast', {
            type: 'error',
            message,
            duration: 6000
          })
        },

        showWarningToast({ dispatch }, message) {
          dispatch('showToast', {
            type: 'warning',
            message,
            duration: 5000
          })
        },

        showInfoToast({ dispatch }, message) {
          dispatch('showToast', {
            type: 'info',
            message,
            duration: 4000
          })
        },

        dismissToast({ commit }, id) {
          commit('REMOVE_TOAST', id)
        },

        clearAllToasts({ commit }) {
          commit('CLEAR_TOASTS')
        }
      }
    })
  })

  describe('mutations', () => {
    it('ADD_TOAST adds toast with default properties', () => {
      const toast = { message: 'Test message' }

      store.commit('ADD_TOAST', toast)

      expect(store.state.toasts).toHaveLength(1)
      expect(store.state.toasts[0]).toMatchObject({
        message: 'Test message',
        type: 'info',
        dismissible: true,
        duration: 5000
      })
      expect(store.state.toasts[0]).toHaveProperty('id')
    })

    it('ADD_TOAST preserves custom properties', () => {
      const toast = {
        message: 'Custom message',
        type: 'error',
        dismissible: false,
        duration: 10000
      }

      store.commit('ADD_TOAST', toast)

      expect(store.state.toasts[0]).toMatchObject(toast)
    })

    it('REMOVE_TOAST removes toast by id', () => {
      const toast1 = { message: 'Toast 1' }
      const toast2 = { message: 'Toast 2' }

      store.commit('ADD_TOAST', toast1)
      store.commit('ADD_TOAST', toast2)

      const firstToastId = store.state.toasts[0].id

      store.commit('REMOVE_TOAST', firstToastId)

      expect(store.state.toasts).toHaveLength(1)
      expect(store.state.toasts[0].message).toBe('Toast 2')
    })

    it('REMOVE_TOAST handles non-existent id gracefully', () => {
      const toast = { message: 'Test message' }
      store.commit('ADD_TOAST', toast)

      store.commit('REMOVE_TOAST', 'non-existent-id')

      expect(store.state.toasts).toHaveLength(1)
    })

    it('CLEAR_TOASTS removes all toasts', () => {
      store.commit('ADD_TOAST', { message: 'Toast 1' })
      store.commit('ADD_TOAST', { message: 'Toast 2' })

      store.commit('CLEAR_TOASTS')

      expect(store.state.toasts).toHaveLength(0)
    })
  })

  describe('actions', () => {
    it('showToast handles string message', async () => {
      await store.dispatch('showToast', 'String message')

      expect(store.state.toasts).toHaveLength(1)
      expect(store.state.toasts[0].message).toBe('String message')
    })

    it('showToast handles object message', async () => {
      const toast = {
        message: 'Object message',
        type: 'warning'
      }

      await store.dispatch('showToast', toast)

      expect(store.state.toasts).toHaveLength(1)
      expect(store.state.toasts[0]).toMatchObject(toast)
    })

    it('showSuccessToast creates success toast', async () => {
      await store.dispatch('showSuccessToast', 'Success message')

      expect(store.state.toasts).toHaveLength(1)
      expect(store.state.toasts[0]).toMatchObject({
        type: 'success',
        message: 'Success message',
        duration: 4000
      })
    })

    it('showErrorToast creates error toast', async () => {
      await store.dispatch('showErrorToast', 'Error message')

      expect(store.state.toasts).toHaveLength(1)
      expect(store.state.toasts[0]).toMatchObject({
        type: 'error',
        message: 'Error message',
        duration: 6000
      })
    })

    it('showWarningToast creates warning toast', async () => {
      await store.dispatch('showWarningToast', 'Warning message')

      expect(store.state.toasts).toHaveLength(1)
      expect(store.state.toasts[0]).toMatchObject({
        type: 'warning',
        message: 'Warning message',
        duration: 5000
      })
    })

    it('showInfoToast creates info toast', async () => {
      await store.dispatch('showInfoToast', 'Info message')

      expect(store.state.toasts).toHaveLength(1)
      expect(store.state.toasts[0]).toMatchObject({
        type: 'info',
        message: 'Info message',
        duration: 4000
      })
    })

    it('dismissToast removes specific toast', async () => {
      await store.dispatch('showToast', 'Test message')
      const toastId = store.state.toasts[0].id

      await store.dispatch('dismissToast', toastId)

      expect(store.state.toasts).toHaveLength(0)
    })

    it('clearAllToasts removes all toasts', async () => {
      await store.dispatch('showToast', 'Toast 1')
      await store.dispatch('showToast', 'Toast 2')

      await store.dispatch('clearAllToasts')

      expect(store.state.toasts).toHaveLength(0)
    })
  })
})
