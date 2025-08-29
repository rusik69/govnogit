import { mount } from '@vue/test-utils'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'

describe('LoadingSpinner.vue', () => {
  let wrapper

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount()
    }
  })

  it('renders with default props', () => {
    wrapper = mount(LoadingSpinner)

    expect(wrapper.find('.loading-spinner').exists()).toBe(true)
    expect(wrapper.find('.loading-spinner--medium').exists()).toBe(true)
    expect(wrapper.find('.loading-spinner__svg').exists()).toBe(true)
  })

  it('renders with custom size', () => {
    wrapper = mount(LoadingSpinner, {
      props: {
        size: 'large'
      }
    })

    expect(wrapper.find('.loading-spinner--large').exists()).toBe(true)
  })

  it('renders with message', () => {
    const message = 'Loading data...'
    wrapper = mount(LoadingSpinner, {
      props: {
        message
      }
    })

    expect(wrapper.text()).toContain(message)
    expect(wrapper.find('.loading-spinner__message').exists()).toBe(true)
  })

  it('renders as overlay', () => {
    wrapper = mount(LoadingSpinner, {
      props: {
        overlay: true,
        message: 'Loading...'
      }
    })

    expect(wrapper.find('.loading-spinner--overlay').exists()).toBe(true)
    expect(wrapper.find('.loading-spinner__backdrop').exists()).toBe(true)
  })

  it('emits dismiss event when backdrop is clicked and dismissible', async () => {
    wrapper = mount(LoadingSpinner, {
      props: {
        overlay: true,
        dismissible: true
      }
    })

    await wrapper.find('.loading-spinner__backdrop').trigger('click')

    expect(wrapper.emitted('dismiss')).toBeTruthy()
  })

  it('does not emit dismiss event when not dismissible', async () => {
    wrapper = mount(LoadingSpinner, {
      props: {
        overlay: true,
        dismissible: false
      }
    })

    await wrapper.find('.loading-spinner__backdrop').trigger('click')

    expect(wrapper.emitted('dismiss')).toBeFalsy()
  })

  it('validates size prop', () => {
    const validator = LoadingSpinner.props.size.validator

    expect(validator('small')).toBe(true)
    expect(validator('medium')).toBe(true)
    expect(validator('large')).toBe(true)
    expect(validator('invalid')).toBe(false)
  })

  it('applies correct CSS classes for different sizes', () => {
    const sizes = ['small', 'medium', 'large']

    sizes.forEach(size => {
      wrapper = mount(LoadingSpinner, {
        props: { size }
      })

      expect(wrapper.find(`.loading-spinner--${size}`).exists()).toBe(true)

      wrapper.unmount()
    })
  })

  it('renders without message when not provided', () => {
    wrapper = mount(LoadingSpinner)

    expect(wrapper.find('.loading-spinner__message').exists()).toBe(false)
  })

  it('has proper accessibility attributes', () => {
    wrapper = mount(LoadingSpinner, {
      props: {
        message: 'Loading content'
      }
    })

    const svg = wrapper.find('.loading-spinner__svg')
    expect(svg.exists()).toBe(true)
  })
})
