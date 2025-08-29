import { mount } from '@vue/test-utils'
import { createStore } from 'vuex'
import Toast from '@/components/common/Toast.vue'

// Mock the icon components
jest.mock('@/components/common/icons/CheckCircleIcon.vue', () => ({
  name: 'CheckCircleIcon',
  template: '<div data-testid="check-icon">✓</div>'
}))

jest.mock('@/components/common/icons/XCircleIcon.vue', () => ({
  name: 'XCircleIcon',
  template: '<div data-testid="x-icon">✗</div>'
}))

jest.mock('@/components/common/icons/ExclamationTriangleIcon.vue', () => ({
  name: 'ExclamationTriangleIcon',
  template: '<div data-testid="warning-icon">⚠</div>'
}))

jest.mock('@/components/common/icons/InformationCircleIcon.vue', () => ({
  name: 'InformationCircleIcon',
  template: '<div data-testid="info-icon">ℹ</div>'
}))

jest.mock('@/components/common/icons/CloseIcon.vue', () => ({
  name: 'CloseIcon',
  template: '<div data-testid="close-icon">×</div>'
}))

describe('Toast.vue', () => {
  let store
  let wrapper

  const createWrapper = (toasts = []) => {
    store = createStore({
      state: {
        toasts
      },
      actions: {
        dismissToast: jest.fn()
      }
    })

    return mount(Toast, {
      global: {
        plugins: [store]
      }
    })
  }

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount()
    }
  })

  it('renders without toasts', () => {
    wrapper = createWrapper([])
    expect(wrapper.find('.toast').exists()).toBe(false)
  })

  it('renders success toast correctly', () => {
    const toasts = [{
      id: 1,
      type: 'success',
      message: 'Operation successful',
      dismissible: true
    }]

    wrapper = createWrapper(toasts)

    const toast = wrapper.find('.toast')
    expect(toast.exists()).toBe(true)
    expect(toast.classes()).toContain('toast--success')
    expect(wrapper.text()).toContain('Operation successful')
    expect(wrapper.find('[data-testid="check-icon"]').exists()).toBe(true)
  })

  it('renders error toast correctly', () => {
    const toasts = [{
      id: 1,
      type: 'error',
      message: 'Something went wrong',
      dismissible: true
    }]

    wrapper = createWrapper(toasts)

    const toast = wrapper.find('.toast')
    expect(toast.classes()).toContain('toast--error')
    expect(wrapper.text()).toContain('Something went wrong')
    expect(wrapper.find('[data-testid="x-icon"]').exists()).toBe(true)
  })

  it('renders warning toast correctly', () => {
    const toasts = [{
      id: 1,
      type: 'warning',
      message: 'Warning message',
      dismissible: true
    }]

    wrapper = createWrapper(toasts)

    const toast = wrapper.find('.toast')
    expect(toast.classes()).toContain('toast--warning')
    expect(wrapper.text()).toContain('Warning message')
    expect(wrapper.find('[data-testid="warning-icon"]').exists()).toBe(true)
  })

  it('renders info toast correctly', () => {
    const toasts = [{
      id: 1,
      type: 'info',
      message: 'Info message',
      dismissible: true
    }]

    wrapper = createWrapper(toasts)

    const toast = wrapper.find('.toast')
    expect(toast.classes()).toContain('toast--info')
    expect(wrapper.text()).toContain('Info message')
    expect(wrapper.find('[data-testid="info-icon"]').exists()).toBe(true)
  })

  it('renders toast with title and message', () => {
    const toasts = [{
      id: 1,
      type: 'success',
      title: 'Success!',
      message: 'Operation completed',
      dismissible: true
    }]

    wrapper = createWrapper(toasts)

    expect(wrapper.text()).toContain('Success!')
    expect(wrapper.text()).toContain('Operation completed')
    expect(wrapper.find('.toast__title').exists()).toBe(true)
  })

  it('shows close button for dismissible toasts', () => {
    const toasts = [{
      id: 1,
      type: 'info',
      message: 'Dismissible toast',
      dismissible: true
    }]

    wrapper = createWrapper(toasts)

    expect(wrapper.find('.toast__close').exists()).toBe(true)
    expect(wrapper.find('[data-testid="close-icon"]').exists()).toBe(true)
  })

  it('hides close button for non-dismissible toasts', () => {
    const toasts = [{
      id: 1,
      type: 'info',
      message: 'Non-dismissible toast',
      dismissible: false
    }]

    wrapper = createWrapper(toasts)

    expect(wrapper.find('.toast__close').exists()).toBe(false)
  })

  it('dismisses toast when close button is clicked', async () => {
    const toasts = [{
      id: 1,
      type: 'info',
      message: 'Test toast',
      dismissible: true
    }]

    wrapper = createWrapper(toasts)

    await wrapper.find('.toast__close').trigger('click')

    expect(store.dispatch).toHaveBeenCalledWith('dismissToast', 1)
  })

  it('dismisses toast when toast is clicked (if dismissible)', async () => {
    const toasts = [{
      id: 1,
      type: 'info',
      message: 'Test toast',
      dismissible: true
    }]

    wrapper = createWrapper(toasts)

    await wrapper.find('.toast').trigger('click')

    expect(store.dispatch).toHaveBeenCalledWith('dismissToast', 1)
  })

  it('does not dismiss toast when clicked if not dismissible', async () => {
    const toasts = [{
      id: 1,
      type: 'info',
      message: 'Test toast',
      dismissible: false
    }]

    wrapper = createWrapper(toasts)

    await wrapper.find('.toast').trigger('click')

    expect(store.dispatch).not.toHaveBeenCalled()
  })

  it('renders multiple toasts', () => {
    const toasts = [
      {
        id: 1,
        type: 'success',
        message: 'First toast',
        dismissible: true
      },
      {
        id: 2,
        type: 'error',
        message: 'Second toast',
        dismissible: true
      }
    ]

    wrapper = createWrapper(toasts)

    const toastElements = wrapper.findAll('.toast')
    expect(toastElements).toHaveLength(2)
    expect(wrapper.text()).toContain('First toast')
    expect(wrapper.text()).toContain('Second toast')
  })

  it('applies correct CSS classes based on toast type', () => {
    const toasts = [{
      id: 1,
      type: 'warning',
      message: 'Test toast',
      dismissible: true
    }]

    wrapper = createWrapper(toasts)

    const toast = wrapper.find('.toast')
    expect(toast.classes()).toContain('toast')
    expect(toast.classes()).toContain('toast--warning')
    expect(toast.classes()).toContain('toast--dismissible')
  })
})
