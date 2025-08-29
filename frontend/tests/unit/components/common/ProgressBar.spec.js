import { mount } from '@vue/test-utils'
import ProgressBar from '@/components/common/ProgressBar.vue'

describe('ProgressBar.vue', () => {
  let wrapper

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount()
    }
  })

  it('renders with default props', () => {
    wrapper = mount(ProgressBar)

    expect(wrapper.find('.progress-bar').exists()).toBe(true)
    expect(wrapper.find('.progress-bar--primary').exists()).toBe(true)
    expect(wrapper.find('.progress-bar__track').exists()).toBe(true)
    expect(wrapper.find('.progress-bar__fill').exists()).toBe(true)
  })

  it('displays correct progress value', () => {
    wrapper = mount(ProgressBar, {
      props: {
        value: 75
      }
    })

    const fill = wrapper.find('.progress-bar__fill')
    expect(fill.attributes('style')).toContain('width: 75%')
  })

  it('clamps progress value between 0 and 100', async () => {
    wrapper = mount(ProgressBar, {
      props: {
        value: 150
      }
    })

    const fill = wrapper.find('.progress-bar__fill')
    expect(fill.attributes('style')).toContain('width: 100%')

    await wrapper.setProps({ value: -50 })

    expect(fill.attributes('style')).toContain('width: 0%')
  })

  it('renders with label and percentage', () => {
    wrapper = mount(ProgressBar, {
      props: {
        value: 60,
        label: 'Upload Progress',
        showPercentage: true
      }
    })

    expect(wrapper.text()).toContain('Upload Progress')
    expect(wrapper.text()).toContain('60%')
    expect(wrapper.find('.progress-bar__label').exists()).toBe(true)
  })

  it('hides percentage when showPercentage is false', () => {
    wrapper = mount(ProgressBar, {
      props: {
        value: 60,
        label: 'Upload Progress',
        showPercentage: false
      }
    })

    expect(wrapper.text()).toContain('Upload Progress')
    expect(wrapper.text()).not.toContain('60%')
  })

  it('renders description when provided', () => {
    const description = 'Uploading file 3 of 10'
    wrapper = mount(ProgressBar, {
      props: {
        description
      }
    })

    expect(wrapper.text()).toContain(description)
    expect(wrapper.find('.progress-bar__description').exists()).toBe(true)
  })

  it('applies correct variant classes', () => {
    const variants = ['primary', 'success', 'warning', 'error']

    variants.forEach(variant => {
      wrapper = mount(ProgressBar, {
        props: { variant }
      })

      expect(wrapper.find(`.progress-bar--${variant}`).exists()).toBe(true)

      wrapper.unmount()
    })
  })

  it('renders indeterminate progress bar', () => {
    wrapper = mount(ProgressBar, {
      props: {
        indeterminate: true
      }
    })

    expect(wrapper.find('.progress-bar--indeterminate').exists()).toBe(true)

    const fill = wrapper.find('.progress-bar__fill')
    expect(fill.attributes('aria-valuenow')).toBeUndefined()
  })

  it('has proper accessibility attributes', () => {
    wrapper = mount(ProgressBar, {
      props: {
        value: 50,
        label: 'Loading',
        ariaLabel: 'Custom aria label'
      }
    })

    const fill = wrapper.find('.progress-bar__fill')
    expect(fill.attributes('role')).toBe('progressbar')
    expect(fill.attributes('aria-valuenow')).toBe('50')
    expect(fill.attributes('aria-valuemin')).toBe('0')
    expect(fill.attributes('aria-valuemax')).toBe('100')
    expect(fill.attributes('aria-label')).toBe('Custom aria label')
  })

  it('uses label as aria-label when ariaLabel is not provided', () => {
    wrapper = mount(ProgressBar, {
      props: {
        value: 50,
        label: 'Loading content'
      }
    })

    const fill = wrapper.find('.progress-bar__fill')
    expect(fill.attributes('aria-label')).toBe('Loading content')
  })

  it('validates value prop', () => {
    const validator = ProgressBar.props.value.validator

    expect(validator(0)).toBe(true)
    expect(validator(50)).toBe(true)
    expect(validator(100)).toBe(true)
    expect(validator(-1)).toBe(false)
    expect(validator(101)).toBe(false)
  })

  it('validates variant prop', () => {
    const validator = ProgressBar.props.variant.validator

    expect(validator('primary')).toBe(true)
    expect(validator('success')).toBe(true)
    expect(validator('warning')).toBe(true)
    expect(validator('error')).toBe(true)
    expect(validator('invalid')).toBe(false)
  })

  it('validates size prop', () => {
    const validator = ProgressBar.props.size.validator

    expect(validator('small')).toBe(true)
    expect(validator('medium')).toBe(true)
    expect(validator('large')).toBe(true)
    expect(validator('invalid')).toBe(false)
  })

  it('applies transition when animated is true', () => {
    wrapper = mount(ProgressBar, {
      props: {
        value: 50,
        animated: true
      }
    })

    const fill = wrapper.find('.progress-bar__fill')
    expect(fill.attributes('style')).toContain('transition')
  })

  it('removes transition when animated is false', () => {
    wrapper = mount(ProgressBar, {
      props: {
        value: 50,
        animated: false
      }
    })

    const fill = wrapper.find('.progress-bar__fill')
    expect(fill.attributes('style')).toContain('transition: none')
  })
})
