import { mount } from '@vue/test-utils'
import { createStore } from 'vuex'
import { createRouter, createWebHistory } from 'vue-router'
import AdminErrorBoundary from '@/components/common/AdminErrorBoundary.vue'
import { ERROR_TYPES, AppError } from '@/utils/errorHandler'

// Mock the error handler composable
jest.mock('@/composables/useErrorHandler', () => ({
  useErrorHandler: () => ({
    handleError: jest.fn((error) => {
      if (error instanceof AppError) return error
      return new AppError(error.message || 'Test error', ERROR_TYPES.INTERNAL)
    })
  })
}))

describe('AdminErrorBoundary', () => {
  let wrapper
  let store
  let router

  beforeEach(() => {
    store = createStore({
      modules: {
        auth: {
          namespaced: true,
          getters: {
            user: () => ({ id: 1, username: 'testuser' })
          }
        }
      },
      actions: {
        showErrorToast: jest.fn(),
        showSuccessToast: jest.fn()
      }
    })

    router = createRouter({
      history: createWebHistory(),
      routes: [
        { path: '/admin/dashboard', component: { template: '<div>Dashboard</div>' } },
        { path: '/login', component: { template: '<div>Login</div>' } }
      ]
    })
  })

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount()
    }
  })

  const createWrapper = (props = {}) => {
    return mount(AdminErrorBoundary, {
      props,
      global: {
        plugins: [store, router],
        stubs: {
          ExclamationTriangleIcon: true
        }
      },
      slots: {
        default: '<div class="test-content">Test Content</div>'
      }
    })
  }

  describe('normal operation', () => {
    it('should render slot content when no error', () => {
      wrapper = createWrapper()

      expect(wrapper.find('.test-content').exists()).toBe(true)
      expect(wrapper.find('.error-container').exists()).toBe(false)
    })
  })

  describe('error handling', () => {
    it('should show error UI when error occurs', async () => {
      wrapper = createWrapper()

      const error = new AppError('Test error', ERROR_TYPES.INTERNAL)
      await wrapper.vm.captureError(error)

      expect(wrapper.find('.error-container').exists()).toBe(true)
      expect(wrapper.find('.test-content').exists()).toBe(false)
      expect(wrapper.text()).toContain('System Error')
      expect(wrapper.text()).toContain('An unexpected error occurred while loading the admin panel.')
    })

    it('should show authentication error UI', async () => {
      wrapper = createWrapper()

      const error = new AppError('Auth required', ERROR_TYPES.AUTHENTICATION)
      await wrapper.vm.captureError(error)

      expect(wrapper.text()).toContain('Authentication Required')
      expect(wrapper.text()).toContain('Your session has expired')
    })

    it('should show authorization error UI', async () => {
      wrapper = createWrapper()

      const error = new AppError('Access denied', ERROR_TYPES.AUTHORIZATION)
      await wrapper.vm.captureError(error)

      expect(wrapper.text()).toContain('Access Denied')
      expect(wrapper.text()).toContain('You do not have sufficient permissions')
    })

    it('should show network error UI', async () => {
      wrapper = createWrapper()

      const error = new AppError('Network error', ERROR_TYPES.NETWORK)
      await wrapper.vm.captureError(error)

      expect(wrapper.text()).toContain('Connection Error')
      expect(wrapper.text()).toContain('Unable to connect to the server')
    })

    it('should show technical details when enabled', async () => {
      wrapper = createWrapper({ showDetails: true })

      const error = new AppError('Test error', ERROR_TYPES.INTERNAL)
      await wrapper.vm.captureError(error)

      expect(wrapper.find('details').exists()).toBe(true)
      expect(wrapper.text()).toContain('Technical Details')
    })

    it('should hide technical details by default', async () => {
      wrapper = createWrapper()

      const error = new AppError('Test error', ERROR_TYPES.INTERNAL)
      await wrapper.vm.captureError(error)

      expect(wrapper.find('details').exists()).toBe(false)
    })
  })

  describe('retry functionality', () => {
    it('should show retry button', async () => {
      wrapper = createWrapper()

      const error = new AppError('Test error', ERROR_TYPES.INTERNAL)
      await wrapper.vm.captureError(error)

      const retryButton = wrapper.find('button:contains("Try Again")')
      expect(retryButton.exists()).toBe(true)
    })

    it('should call custom retry handler when provided', async () => {
      const onRetry = jest.fn().mockResolvedValue()
      wrapper = createWrapper({ onRetry })

      const error = new AppError('Test error', ERROR_TYPES.INTERNAL)
      await wrapper.vm.captureError(error)

      const retryButton = wrapper.find('button')
      await retryButton.trigger('click')

      expect(onRetry).toHaveBeenCalled()
    })

    it('should show loading state during retry', async () => {
      const onRetry = jest.fn(() => new Promise(resolve => setTimeout(resolve, 100)))
      wrapper = createWrapper({ onRetry })

      const error = new AppError('Test error', ERROR_TYPES.INTERNAL)
      await wrapper.vm.captureError(error)

      const retryButton = wrapper.find('button')
      await retryButton.trigger('click')

      expect(wrapper.text()).toContain('Retrying...')
      expect(retryButton.element.disabled).toBe(true)
    })

    it('should emit retry event on successful retry', async () => {
      const onRetry = jest.fn().mockResolvedValue()
      wrapper = createWrapper({ onRetry })

      const error = new AppError('Test error', ERROR_TYPES.INTERNAL)
      await wrapper.vm.captureError(error)

      const retryButton = wrapper.find('button')
      await retryButton.trigger('click')
      await wrapper.vm.$nextTick()

      expect(wrapper.emitted('retry')).toBeTruthy()
      expect(wrapper.emitted('retry')[0]).toEqual([true])
    })

    it('should handle retry failure', async () => {
      const onRetry = jest.fn().mockRejectedValue(new Error('Retry failed'))
      wrapper = createWrapper({ onRetry })

      const error = new AppError('Test error', ERROR_TYPES.INTERNAL)
      await wrapper.vm.captureError(error)

      const retryButton = wrapper.find('button')
      await retryButton.trigger('click')
      await wrapper.vm.$nextTick()

      expect(wrapper.emitted('retry')).toBeTruthy()
      expect(wrapper.emitted('retry')[0]).toEqual([false])
    })
  })

  describe('navigation', () => {
    it('should show dashboard button', async () => {
      wrapper = createWrapper()

      const error = new AppError('Test error', ERROR_TYPES.INTERNAL)
      await wrapper.vm.captureError(error)

      const dashboardButton = wrapper.find('button:contains("Go to Dashboard")')
      expect(dashboardButton.exists()).toBe(true)
    })

    it('should navigate to dashboard when button clicked', async () => {
      const routerPushSpy = jest.spyOn(router, 'push')
      wrapper = createWrapper()

      const error = new AppError('Test error', ERROR_TYPES.INTERNAL)
      await wrapper.vm.captureError(error)

      const dashboardButton = wrapper.find('button:contains("Go to Dashboard")')
      await dashboardButton.trigger('click')

      expect(routerPushSpy).toHaveBeenCalledWith('/admin/dashboard')
    })
  })

  describe('error reporting', () => {
    it('should show report button when enabled', async () => {
      wrapper = createWrapper({ canReportError: true })

      const error = new AppError('Test error', ERROR_TYPES.INTERNAL)
      await wrapper.vm.captureError(error)

      const reportButton = wrapper.find('button:contains("Report Issue")')
      expect(reportButton.exists()).toBe(true)
    })

    it('should hide report button when disabled', async () => {
      wrapper = createWrapper({ canReportError: false })

      const error = new AppError('Test error', ERROR_TYPES.INTERNAL)
      await wrapper.vm.captureError(error)

      const reportButton = wrapper.find('button:contains("Report Issue")')
      expect(reportButton.exists()).toBe(false)
    })

    it('should emit report event when report button clicked', async () => {
      wrapper = createWrapper({ canReportError: true })

      const error = new AppError('Test error', ERROR_TYPES.INTERNAL)
      await wrapper.vm.captureError(error)

      const reportButton = wrapper.find('button:contains("Report Issue")')
      await reportButton.trigger('click')

      expect(wrapper.emitted('report')).toBeTruthy()
      expect(wrapper.emitted('report')[0][0]).toMatchObject({
        error: expect.any(Object),
        userAgent: expect.any(String),
        url: expect.any(String),
        timestamp: expect.any(String)
      })
    })
  })

  describe('custom error handler', () => {
    it('should call custom error handler when provided', async () => {
      const onError = jest.fn()
      wrapper = createWrapper({ onError })

      const error = new AppError('Test error', ERROR_TYPES.INTERNAL)
      await wrapper.vm.captureError(error)

      expect(onError).toHaveBeenCalledWith(error, expect.any(Object))
    })

    it('should emit error event', async () => {
      wrapper = createWrapper()

      const error = new AppError('Test error', ERROR_TYPES.INTERNAL)
      await wrapper.vm.captureError(error)

      expect(wrapper.emitted('error')).toBeTruthy()
      expect(wrapper.emitted('error')[0][0]).toBe(error)
    })
  })

  describe('responsive design', () => {
    it('should have responsive classes', async () => {
      wrapper = createWrapper()

      const error = new AppError('Test error', ERROR_TYPES.INTERNAL)
      await wrapper.vm.captureError(error)

      expect(wrapper.find('.error-actions').exists()).toBe(true)
      // Check that CSS classes are applied (would need actual CSS testing for full verification)
    })
  })
})
