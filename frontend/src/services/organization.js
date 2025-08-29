import api, { handleApiError } from './api'

class OrganizationService {
  async getOrganizations(params = {}) {
    try {
      const response = await api.get('/api/organizations', { params })
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const apiError = handleApiError(error)
      return {
        success: false,
        error: apiError.message,
        data: []
      }
    }
  }

  async getOrganization(id) {
    try {
      const response = await api.get(`/api/organizations/${id}`)
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const apiError = handleApiError(error)
      return {
        success: false,
        error: apiError.message
      }
    }
  }

  async createOrganization(organizationData) {
    try {
      const response = await api.post('/api/organizations', organizationData)
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const apiError = handleApiError(error)
      return {
        success: false,
        error: apiError.message
      }
    }
  }

  async updateOrganization(id, organizationData) {
    try {
      const response = await api.put(`/api/organizations/${id}`, organizationData)
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const apiError = handleApiError(error)
      return {
        success: false,
        error: apiError.message
      }
    }
  }

  async deleteOrganization(id) {
    try {
      await api.delete(`/api/organizations/${id}`)
      return {
        success: true
      }
    } catch (error) {
      const apiError = handleApiError(error)
      return {
        success: false,
        error: apiError.message
      }
    }
  }

  async getOrganizationMembers(id) {
    try {
      const response = await api.get(`/api/organizations/${id}/members`)
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const apiError = handleApiError(error)
      return {
        success: false,
        error: apiError.message,
        data: []
      }
    }
  }

  async searchMembers(organizationId, filters = {}) {
    try {
      const params = new URLSearchParams()

      if (filters.query) params.append('query', filters.query)
      if (filters.role) params.append('role', filters.role)
      if (filters.limit) params.append('limit', filters.limit)
      if (filters.offset) params.append('offset', filters.offset)

      const response = await api.get(`/api/organizations/${organizationId}/members/search?${params.toString()}`)
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const apiError = handleApiError(error)
      return {
        success: false,
        error: apiError.message,
        data: []
      }
    }
  }

  async inviteMember(organizationId, invitationData) {
    try {
      const response = await api.post(`/api/organizations/${organizationId}/invitations`, invitationData)
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const apiError = handleApiError(error)
      return {
        success: false,
        error: apiError.message
      }
    }
  }

  async updateMemberRole(organizationId, memberId, role) {
    try {
      const response = await api.put(`/api/organizations/${organizationId}/members/${memberId}/role`, { role })
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const apiError = handleApiError(error)
      return {
        success: false,
        error: apiError.message
      }
    }
  }

  async removeMember(organizationId, memberId) {
    try {
      await api.delete(`/api/organizations/${organizationId}/members/${memberId}`)
      return {
        success: true
      }
    } catch (error) {
      const apiError = handleApiError(error)
      return {
        success: false,
        error: apiError.message
      }
    }
  }

  async getOrganizationInvitations(id) {
    try {
      const response = await api.get(`/api/organizations/${id}/invitations`)
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const apiError = handleApiError(error)
      return {
        success: false,
        error: apiError.message,
        data: []
      }
    }
  }

  async cancelInvitation(organizationId, invitationId) {
    try {
      await api.delete(`/api/organizations/invitations/${invitationId}`)
      return {
        success: true
      }
    } catch (error) {
      const apiError = handleApiError(error)
      return {
        success: false,
        error: apiError.message
      }
    }
  }

  async acceptInvitation(token) {
    try {
      const response = await api.post(`/api/invitations/${token}/accept`)
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const apiError = handleApiError(error)
      return {
        success: false,
        error: apiError.message
      }
    }
  }

  async getInvitationDetails(token) {
    try {
      const response = await api.get(`/api/invitations/${token}`)
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const apiError = handleApiError(error)
      return {
        success: false,
        error: apiError.message
      }
    }
  }

  async getOrganizationRepositories(id, params = {}) {
    try {
      const response = await api.get(`/api/organizations/${id}/repositories`, { params })
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const apiError = handleApiError(error)
      return {
        success: false,
        error: apiError.message,
        data: []
      }
    }
  }

  async getOrganizationStats(id) {
    try {
      const response = await api.get(`/api/organizations/${id}/statistics`)
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const apiError = handleApiError(error)
      return {
        success: false,
        error: apiError.message
      }
    }
  }

  async getUserOrganizations() {
    try {
      const response = await api.get('/api/organizations')
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const apiError = handleApiError(error)
      return {
        success: false,
        error: apiError.message,
        data: []
      }
    }
  }
}

export default new OrganizationService()
