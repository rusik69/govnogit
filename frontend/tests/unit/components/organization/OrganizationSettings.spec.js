import { mount } from '@vue/test-utils'
import OrganizationSettings from '@/components/organization/OrganizationSettings.vue'

describe('OrganizationSettings.vue', () => {
  const mockOrganization = {
    id: 1,
    name: 'test-org',
    display_name: 'Test Organization',
    description: 'A test organization',
    avatar_url: 'https://example.com/avatar.jpg',
    website: 'https://example.com',
    location: 'San Francisco, CA'
  }

  const defaultProps = {
    organization: mockOrganization,
    userRole: 'owner'
  }

  it('renders organization settings form correctly', () => {
    const wrapper = mount(OrganizationSettings, {
      props: defaultProps
    })

    expect(wrapper.find('h1').text()).toBe('Organization Settings')
    expect(wrapper.find('#name').element.value).toBe('test-org')
    expect(wrapper.find('#display_name').element.value).toBe('Test Organization')
    expect(wrapper.find('#description').element.value).toBe('A test organization')
    expect(wrapper.find('#avatar_url').element.value).toBe('https://example.com/avatar.jpg')
    expect(wrapper.find('#website').element.value).toBe('https://example.com')
    expect(wrapper.find('#location').element.value).toBe('San Francisco, CA')
  })

  it('shows danger zone for organization owners', () => {
    const wrapper = mount(OrganizationSettings, {
      props: {
        ...defaultProps,
        userRole: 'owner'
      }
    })

    expect(wrapper.find('.danger-zone').exists()).toBe(true)
    const buttons = wrapper.findAll('button')
    const deleteButton = buttons.find(btn => btn.text().includes('Delete Organization'))
    expect(deleteButton).toBeTruthy()
  })

  it('hides danger zone for non-owners', () => {
    const wrapper = mount(OrganizationSettings, {
      props: {
        ...defaultProps,
        userRole: 'admin'
      }
    })

    expect(wrapper.find('.danger-zone').exists()).toBe(false)
  })

  it('validates form inputs correctly', async () => {
    const wrapper = mount(OrganizationSettings, {
      props: defaultProps
    })

    // Clear required field
    await wrapper.find('#name').setValue('')
    await wrapper.find('form').trigger('submit')

    expect(wrapper.find('.form-error').text()).toContain('Organization name is required')
  })

  it('validates organization name format', async () => {
    const wrapper = mount(OrganizationSettings, {
      props: defaultProps
    })

    // Invalid characters
    await wrapper.find('#name').setValue('invalid name!')
    await wrapper.find('form').trigger('submit')

    expect(wrapper.find('.form-error').text()).toContain('can only contain letters, numbers, hyphens, and underscores')
  })

  it('validates URL fields', async () => {
    const wrapper = mount(OrganizationSettings, {
      props: defaultProps
    })

    // Invalid URL
    await wrapper.find('#website').setValue('not-a-url')
    await wrapper.find('form').trigger('submit')

    expect(wrapper.find('.form-error').text()).toContain('Please enter a valid URL')
  })

  it('detects form changes correctly', async () => {
    const wrapper = mount(OrganizationSettings, {
      props: defaultProps
    })

    // Initially no changes
    expect(wrapper.vm.hasChanges).toBe(false)
    expect(wrapper.find('button[type="submit"]').attributes('disabled')).toBeDefined()

    // Make a change
    await wrapper.find('#display_name').setValue('Updated Organization')

    expect(wrapper.vm.hasChanges).toBe(true)
    expect(wrapper.find('button[type="submit"]').attributes('disabled')).toBeUndefined()
  })

  it('emits update event when form is submitted', async () => {
    const wrapper = mount(OrganizationSettings, {
      props: defaultProps
    })

    await wrapper.find('#display_name').setValue('Updated Organization')
    await wrapper.find('form').trigger('submit')

    expect(wrapper.emitted('update-organization')).toBeTruthy()
    expect(wrapper.emitted('update-organization')[0][0]).toEqual({
      display_name: 'Updated Organization'
    })
  })

  it('resets form when reset button is clicked', async () => {
    const wrapper = mount(OrganizationSettings, {
      props: defaultProps
    })

    await wrapper.find('#display_name').setValue('Changed')
    const buttons = wrapper.findAll('button')
    const resetButton = buttons.find(btn => btn.text().includes('Reset'))
    await resetButton.trigger('click')

    expect(wrapper.find('#display_name').element.value).toBe('Test Organization')
    expect(wrapper.vm.hasChanges).toBe(false)
  })

  it('shows delete confirmation modal', async () => {
    const wrapper = mount(OrganizationSettings, {
      props: {
        ...defaultProps,
        userRole: 'owner'
      }
    })

    const buttons = wrapper.findAll('button')
    const deleteButton = buttons.find(btn => btn.text().includes('Delete Organization'))
    await deleteButton.trigger('click')

    expect(wrapper.find('.modal-overlay').exists()).toBe(true)
    expect(wrapper.text()).toContain('Delete Organization')
    expect(wrapper.text()).toContain('Type test-org to confirm')
  })

  it('enables delete button only when confirmation matches', async () => {
    const wrapper = mount(OrganizationSettings, {
      props: {
        ...defaultProps,
        userRole: 'owner'
      }
    })

    const buttons = wrapper.findAll('button')
    const deleteButton = buttons.find(btn => btn.text().includes('Delete Organization'))
    await deleteButton.trigger('click')

    const modalButtons = wrapper.findAll('.modal button')
    const modalDeleteButton = modalButtons.find(btn => btn.text().includes('Delete Organization'))
    expect(modalDeleteButton.attributes('disabled')).toBeDefined()

    await wrapper.find('#delete_confirmation').setValue('test-org')
    expect(modalDeleteButton.attributes('disabled')).toBeUndefined()
  })

  it('shows loading state correctly', () => {
    const wrapper = mount(OrganizationSettings, {
      props: {
        ...defaultProps,
        loading: true
      }
    })

    expect(wrapper.find('button[type="submit"]').text()).toContain('Saving...')
    expect(wrapper.find('button[type="submit"]').attributes('disabled')).toBeDefined()
  })

  it('handles avatar error correctly', async () => {
    const wrapper = mount(OrganizationSettings, {
      props: defaultProps
    })

    const avatarImg = wrapper.find('.avatar-image')
    await avatarImg.trigger('error')

    expect(wrapper.find('.form-error').text()).toContain('Failed to load avatar image')
  })

  it('shows avatar placeholder when no avatar URL', () => {
    const wrapper = mount(OrganizationSettings, {
      props: {
        ...defaultProps,
        organization: {
          ...mockOrganization,
          avatar_url: ''
        }
      }
    })

    expect(wrapper.find('.avatar-placeholder').exists()).toBe(true)
    expect(wrapper.find('.avatar-placeholder').text()).toBe('T')
  })

  it('disables form inputs when loading', () => {
    const wrapper = mount(OrganizationSettings, {
      props: {
        ...defaultProps,
        loading: true
      }
    })

    expect(wrapper.find('#name').attributes('disabled')).toBeDefined()
    expect(wrapper.find('#display_name').attributes('disabled')).toBeDefined()
    expect(wrapper.find('#description').attributes('disabled')).toBeDefined()
  })
})
