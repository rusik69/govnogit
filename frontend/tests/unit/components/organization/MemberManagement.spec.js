import { mount } from '@vue/test-utils'
import MemberManagement from '@/components/organization/MemberManagement.vue'

describe('MemberManagement.vue', () => {
  const mockOrganization = {
    id: 1,
    name: 'test-org',
    display_name: 'Test Organization'
  }

  const mockMembers = [
    {
      id: 1,
      user: {
        id: 1,
        username: 'owner',
        full_name: 'Organization Owner',
        email: 'owner@example.com',
        avatar_url: null
      },
      role: 'owner',
      joined_at: '2023-01-01T00:00:00Z',
      invited_by: null
    },
    {
      id: 2,
      user: {
        id: 2,
        username: 'developer',
        full_name: 'Developer User',
        email: 'dev@example.com',
        avatar_url: null
      },
      role: 'developer',
      joined_at: '2023-06-01T00:00:00Z',
      invited_by: 1
    }
  ]

  const mockInvitations = [
    {
      id: 1,
      email: 'pending@example.com',
      role: 'developer',
      created_at: '2023-12-01T00:00:00Z',
      expires_at: '2023-12-08T00:00:00Z',
      invited_by: 1
    }
  ]

  const defaultProps = {
    organization: mockOrganization,
    members: mockMembers,
    invitations: mockInvitations,
    userRole: 'owner',
    currentUserId: 1
  }

  it('renders member management interface correctly', () => {
    const wrapper = mount(MemberManagement, {
      props: defaultProps
    })

    expect(wrapper.find('h1').text()).toBe('Team Members')
    expect(wrapper.text()).toContain('Members (2)')
    expect(wrapper.text()).toContain('Pending Invitations (1)')
  })

  it('displays members correctly', () => {
    const wrapper = mount(MemberManagement, {
      props: defaultProps
    })

    expect(wrapper.text()).toContain('Organization Owner')
    expect(wrapper.text()).toContain('@owner')
    expect(wrapper.text()).toContain('owner@example.com')
    expect(wrapper.text()).toContain('Developer User')
    expect(wrapper.text()).toContain('@developer')
  })

  it('shows invite button for privileged users', () => {
    const wrapper = mount(MemberManagement, {
      props: {
        ...defaultProps,
        userRole: 'admin'
      }
    })

    const buttons = wrapper.findAll('button')
    const inviteButton = buttons.find(btn => btn.text().includes('Invite Member'))
    expect(inviteButton).toBeTruthy()
  })

  it('hides invite button for non-privileged users', () => {
    const wrapper = mount(MemberManagement, {
      props: {
        ...defaultProps,
        userRole: 'developer'
      }
    })

    const buttons = wrapper.findAll('button')
    const inviteButton = buttons.find(btn => btn.text().includes('Invite Member'))
    expect(inviteButton).toBeFalsy()
  })

  it('filters members by search query', async () => {
    const wrapper = mount(MemberManagement, {
      props: defaultProps
    })

    await wrapper.find('.search-input').setValue('developer')

    expect(wrapper.text()).toContain('Developer User')
    expect(wrapper.text()).not.toContain('Organization Owner')
  })

  it('filters members by role', async () => {
    const wrapper = mount(MemberManagement, {
      props: defaultProps
    })

    await wrapper.find('.role-filter').setValue('owner')

    expect(wrapper.text()).toContain('Organization Owner')
    expect(wrapper.text()).not.toContain('Developer User')
  })

  it('shows role select for members that can be managed', () => {
    const wrapper = mount(MemberManagement, {
      props: defaultProps
    })

    const memberItems = wrapper.findAll('.member-item')

    // Owner should have role select for developer member
    expect(memberItems[1].find('.role-select').exists()).toBe(true)

    // Owner should not have role select for themselves (only owner)
    expect(memberItems[0].find('.role-select').exists()).toBe(false)
  })

  it('shows remove button for removable members', () => {
    const wrapper = mount(MemberManagement, {
      props: defaultProps
    })

    const memberItems = wrapper.findAll('.member-item')

    // Should show remove button for developer
    expect(memberItems[1].find('button:contains("Remove")').exists()).toBe(true)
  })

  it('opens invite modal when invite button is clicked', async () => {
    const wrapper = mount(MemberManagement, {
      props: defaultProps
    })

    await wrapper.find('button:contains("Invite Member")').trigger('click')

    expect(wrapper.find('.modal-overlay').exists()).toBe(true)
    expect(wrapper.text()).toContain('Invite Member')
  })

  it('validates invite form correctly', async () => {
    const wrapper = mount(MemberManagement, {
      props: defaultProps
    })

    await wrapper.find('button:contains("Invite Member")').trigger('click')
    await wrapper.find('#invite_email').setValue('invalid-email')
    await wrapper.find('button:contains("Send Invitation")').trigger('click')

    expect(wrapper.find('.form-error').text()).toContain('Please enter a valid email address')
  })

  it('prevents inviting existing members', async () => {
    const wrapper = mount(MemberManagement, {
      props: defaultProps
    })

    await wrapper.find('button:contains("Invite Member")').trigger('click')
    await wrapper.find('#invite_email').setValue('owner@example.com')
    await wrapper.find('#invite_role').setValue('developer')
    await wrapper.find('button:contains("Send Invitation")').trigger('click')

    expect(wrapper.find('.form-error').text()).toContain('This user is already a member')
  })

  it('prevents duplicate invitations', async () => {
    const wrapper = mount(MemberManagement, {
      props: defaultProps
    })

    await wrapper.find('button:contains("Invite Member")').trigger('click')
    await wrapper.find('#invite_email').setValue('pending@example.com')
    await wrapper.find('#invite_role').setValue('developer')
    await wrapper.find('button:contains("Send Invitation")').trigger('click')

    expect(wrapper.find('.form-error').text()).toContain('An invitation has already been sent to this email')
  })

  it('emits invite event when form is valid', async () => {
    const wrapper = mount(MemberManagement, {
      props: defaultProps
    })

    await wrapper.find('button:contains("Invite Member")').trigger('click')
    await wrapper.find('#invite_email').setValue('new@example.com')
    await wrapper.find('#invite_role').setValue('developer')
    await wrapper.find('button:contains("Send Invitation")').trigger('click')

    expect(wrapper.emitted('invite-member')).toBeTruthy()
    expect(wrapper.emitted('invite-member')[0][0]).toEqual({
      email: 'new@example.com',
      role: 'developer',
      message: ''
    })
  })

  it('emits role change event when role is updated', async () => {
    const wrapper = mount(MemberManagement, {
      props: defaultProps
    })

    const roleSelect = wrapper.find('.role-select')
    await roleSelect.setValue('maintainer')

    expect(wrapper.emitted('update-member-role')).toBeTruthy()
    expect(wrapper.emitted('update-member-role')[0][0]).toEqual({
      memberId: 2,
      userId: 2,
      role: 'maintainer'
    })
  })

  it('shows remove confirmation modal', async () => {
    const wrapper = mount(MemberManagement, {
      props: defaultProps
    })

    await wrapper.find('button:contains("Remove")').trigger('click')

    expect(wrapper.find('.modal-overlay').exists()).toBe(true)
    expect(wrapper.text()).toContain('Remove Member')
    expect(wrapper.text()).toContain('Developer User')
  })

  it('displays pending invitations correctly', () => {
    const wrapper = mount(MemberManagement, {
      props: defaultProps
    })

    expect(wrapper.text()).toContain('pending@example.com')
    expect(wrapper.text()).toContain('developer')
    expect(wrapper.find('button:contains("Resend")').exists()).toBe(true)
    expect(wrapper.find('button:contains("Cancel")').exists()).toBe(true)
  })

  it('emits resend invitation event', async () => {
    const wrapper = mount(MemberManagement, {
      props: defaultProps
    })

    await wrapper.find('button:contains("Resend")').trigger('click')

    expect(wrapper.emitted('resend-invitation')).toBeTruthy()
    expect(wrapper.emitted('resend-invitation')[0][0]).toBe(1)
  })

  it('emits cancel invitation event', async () => {
    const wrapper = mount(MemberManagement, {
      props: defaultProps
    })

    await wrapper.find('button:contains("Cancel")').trigger('click')

    expect(wrapper.emitted('cancel-invitation')).toBeTruthy()
    expect(wrapper.emitted('cancel-invitation')[0][0]).toBe(1)
  })

  it('shows loading spinner when loading', () => {
    const wrapper = mount(MemberManagement, {
      props: {
        ...defaultProps,
        loading: true
      }
    })

    expect(wrapper.findComponent({ name: 'LoadingSpinner' }).exists()).toBe(true)
  })

  it('shows empty state when no members', () => {
    const wrapper = mount(MemberManagement, {
      props: {
        ...defaultProps,
        members: [],
        invitations: []
      }
    })

    expect(wrapper.text()).toContain('No members found')
  })

  it('formats dates correctly', () => {
    const wrapper = mount(MemberManagement, {
      props: defaultProps
    })

    expect(wrapper.text()).toContain('Joined Jan 1, 2023')
  })
})
