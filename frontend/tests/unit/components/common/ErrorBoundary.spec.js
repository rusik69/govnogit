import { mount } from '@vue/test-utils'
import ErrorBoundary from '@/components/common/ErrorBoundary.vue'

// Mock the icon component
jest.mock('@/components/common/icons/ExclamationTriangleIcon.vue', () => ({
  name: 'ExclamationTriangleIcon',
  template: '<div data-testid="warning-icon">⚠</div>'
}))

// Mock component that throws an error
const ErrorComponent = {
  name: 'ErrorComponent',
  mounted() {
    throw new Error('Test error')
  },
  template: '<div>This should not render</div>'
}

// Mock component that works normally
const NormalComponent = {
  name: 'NormalComponent',
  template: '<div>Normal component content</div>'
}

describe('ErrorBoundary.vue', () => {
  let wrapper

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount()
    }
  })

  it('renders children when no error occurs', () => {
    wrapper = mount(ErrorBoundary, {
      slots: {
        default: NormalComponent
      }
    })

    expect(wrapper.text()).toContain('Normal component content')
    expect(wrapper.find('.error-boundary').exists()).toBe(false)
  })

  it('renders error UI when error is caught', async () => {
    // Suppress console.error for this test
    const originalError = console.error
    console.error = jest.fn()

    wrapper = mount(ErrorBoundary, {
      slots: {
        default: ErrorComponent
      }
    })

    // Wait for error to be caught
    await wrapper.vm.$nextTick()

    expect(wrapper.find('.error-boundary').exists()).toBe(true)
    expect(wrapper.text()).toContain('Something went wrong')
    expect(wrapper.find('[data-testid="warning-icon"]').exists()).toBe(true)

    // Restore console.error
    console.error = originalError
  })

  it('displays custom fallback message', async () => {
    const originalError = console.error
    console.error = jest.fn()

    wrapper = mount(ErrorBoundary, {
      props: {
        fallbackMessage: 'Custom error message'
      },
      slots: {
        default: ErrorComponent
      }
    })

    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('Custom error message')

    console.error = originalError
  })

  it('shows error details in development mode', async () => {
    const originalError = console.error
    console.error = jest.fn()

    wrapper = mount(ErrorBoundary, {
      props: {
        showDetails: true
      },
      slots: {
        default: ErrorComponent
      }
    })

    await wrapper.vm.$nextTick()

    expect(wrapper.find('.error-boundary__details').exists()).toBe(true)
    expect(wrapper.find('.error-boundary__details-toggle').exists()).toBe(true)

    console.error = originalError
  })

  it('hides error details in production mode', async () => {
    const originalError = console.error
    console.error = jest.fn()

    wrapper = mount(ErrorBoundary, {
      props: {
        showDetails: false
      },
      slots: {
        default: ErrorComponent
      }
    })

    await wrapper.vm.$nextTick()

    expect(wrapper.find('.error-boundary__details').exists()).toBe(false)

    console.error = originalError
  })

  it('emits error event when error is caught', async () => {
    const originalError = console.error
    console.error = jest.fn()

    wrapper = mount(ErrorBoundary, {
      slots: {
        default: ErrorComponent
      }
    })

    await wrapper.vm.$nextTick()

    expect(wrapper.emitted('error')).toBeTruthy()
    expect(wrapper.emitted('error')[0][0]).toHaveProperty('error')

    console.error = originalError
  })

  it('calls custom error handler when provided', async () => {
    const originalError = console.error
    console.error = jest.fn()
    const onError = jest.fn()

    wrapper = mount(ErrorBoundary, {
      props: {
        onError
      },
      slots: {
        default: ErrorComponent
      }
    })

    await wrapper.vm.$nextTick()

    expect(onError).toHaveBeenCalled()

    console.error = originalError
  })

  it('retries when retry button is clicked', async () => {
    const originalError = console.error
    console.error = jest.fn()

    wrapper = mount(ErrorBoundary, {
      slots: {
        default: ErrorComponent
      }
    })

    await wrapper.vm.$nextTick()

    // Error boundary should be showing
    expect(wrapper.find('.error-boundary').exists()).toBe(true)

    // Click retry button
    await wrapper.find('.error-boundary__button--primary').trigger('click')

    expect(wrapper.emitted('retry')).toBeTruthy()

    console.error = originalError
  })

  it('refreshes page when refresh button is clicked', async () => {
    const originalError = console.error
    console.error = jest.fn()

    // Mock window.location.reload
    const mockReload = jest.fn()
    Object.defineProperty(window, 'location', {
      value: {
        reload: mockReload
      },
      writable: true
    })

    wrapper = mount(ErrorBoundary, {
      slots: {
        default: ErrorComponent
      }
    })

    await wrapper.vm.$nextTick()

    // Click refresh button
    await wrapper.find('.error-boundary__button--secondary').trigger('click')

    expect(mockReload).toHaveBeenCalled()

    console.error = originalError
  })

  it('renders action buttons', async () => {
    const originalError = console.error
    console.error = jest.fn()

    wrapper = mount(ErrorBoundary, {
      slots: {
        default: ErrorComponent
      }
    })

    await wrapper.vm.$nextTick()

    const buttons = wrapper.findAll('.error-boundary__button')
    expect(buttons).toHaveLength(2)
    expect(buttons[0].text()).toBe('Try Again')
    expect(buttons[1].text()).toBe('Refresh Page')

    console.error = originalError
  })
})
