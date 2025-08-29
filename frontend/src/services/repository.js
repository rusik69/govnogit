import api, { handleApiError } from './api'

const REPOSITORY_ENDPOINTS = {
  LIST: '/api/repositories',
  CREATE: '/api/repositories',
  GET: (id) => `/api/repositories/${id}`,
  UPDATE: (id) => `/api/repositories/${id}`,
  DELETE: (id) => `/api/repositories/${id}`,
  CLONE: (id) => `/api/repositories/${id}/clone`,
  FILES: (id) => `/api/repositories/${id}/files`,
  COMMITS: (id) => `/api/repositories/${id}/commits`,
  BRANCHES: (id) => `/api/repositories/${id}/branches`,
  SEARCH: '/api/repositories/search',
  SEARCH_USERS: '/api/users/search',
  STATS: (id) => `/api/repositories/${id}/stats`,
  COLLABORATORS: (id) => `/api/repositories/${id}/collaborators`,
  SETTINGS: (id) => `/api/repositories/${id}/settings`,
  TRANSFER: (id) => `/api/repositories/${id}/transfer`,
  PERMISSIONS: (id) => `/api/repositories/${id}/permissions`
}

class RepositoryService {
  async getRepositories(params = {}) {
    try {
      const queryParams = new URLSearchParams()

      if (params.search) queryParams.append('search', params.search)
      if (params.visibility) queryParams.append('visibility', params.visibility)
      if (params.language) queryParams.append('language', params.language)
      if (params.sort) queryParams.append('sort', params.sort)
      if (params.order) queryParams.append('order', params.order)
      if (params.page) queryParams.append('page', params.page)
      if (params.limit) queryParams.append('limit', params.limit)

      const url = queryParams.toString()
        ? `${REPOSITORY_ENDPOINTS.LIST}?${queryParams.toString()}`
        : REPOSITORY_ENDPOINTS.LIST

      const response = await api.get(url)
      return {
        success: true,
        data: response.data.repositories || []
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message,
        data: []
      }
    }
  }

  async createRepository(repositoryData) {
    try {
      const payload = {
        name: repositoryData.name.trim(),
        description: repositoryData.description?.trim() || '',
        visibility: repositoryData.visibility || 'private',
        initialize_with_readme: repositoryData.initializeWithReadme || false,
        gitignore_template: repositoryData.gitignoreTemplate || '',
        license_template: repositoryData.licenseTemplate || '',
        default_branch: repositoryData.defaultBranch || 'main',
        owner_type: repositoryData.ownerType || 'user'
      }

      // Add organization owner if specified
      if (repositoryData.ownerType === 'organization' && repositoryData.ownerId) {
        payload.owner_id = repositoryData.ownerId
      }

      const response = await api.post(REPOSITORY_ENDPOINTS.CREATE, payload)
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message
      }
    }
  }

  async getRepository(id) {
    try {
      const response = await api.get(REPOSITORY_ENDPOINTS.GET(id))
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message
      }
    }
  }

  async updateRepository(id, updateData) {
    try {
      const payload = {
        name: updateData.name?.trim(),
        description: updateData.description?.trim(),
        visibility: updateData.visibility,
        default_branch: updateData.defaultBranch,
        archived: updateData.archived
      }

      // Remove undefined values
      Object.keys(payload).forEach(key =>
        payload[key] === undefined && delete payload[key]
      )

      const response = await api.put(REPOSITORY_ENDPOINTS.UPDATE(id), payload)
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message
      }
    }
  }

  async deleteRepository(id) {
    try {
      await api.delete(REPOSITORY_ENDPOINTS.DELETE(id))
      return {
        success: true
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message
      }
    }
  }

  async cloneRepository(id, targetPath = null) {
    try {
      const payload = targetPath ? { target_path: targetPath } : {}
      const response = await api.post(REPOSITORY_ENDPOINTS.CLONE(id), payload)
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message
      }
    }
  }

  async getRepositoryFiles(id, path = '', ref = 'HEAD') {
    try {
      const params = new URLSearchParams()
      if (path) params.append('path', path)
      if (ref) params.append('ref', ref)

      const url = `/api/repositories/${id}/tree?${params.toString()}`

      const response = await api.get(url)
      return {
        success: true,
        data: response.data.files || []
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message,
        data: []
      }
    }
  }

  async getRepositoryFileContent(id, filePath, ref = 'HEAD') {
    try {
      const params = new URLSearchParams()
      params.append('path', filePath)
      if (ref) params.append('ref', ref)

      const url = `/api/repositories/${id}/content?${params.toString()}`

      const response = await api.get(url)
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message
      }
    }
  }

  async getRepositoryCommits(id, limit = 20, offset = 0, path = null) {
    try {
      const params = new URLSearchParams()
      if (limit) params.append('limit', limit)
      if (offset) params.append('offset', offset)
      if (path) params.append('path', path)

      const url = `/api/repositories/${id}/commits?${params.toString()}`

      const response = await api.get(url)
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message,
        data: { commits: [], total: 0, has_more: false }
      }
    }
  }

  async getRepositoryCommit(id, commitHash) {
    try {
      const url = `/api/repositories/${id}/commits/${commitHash}`
      const response = await api.get(url)
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message
      }
    }
  }

  async getRepositoryCommitDiff(id, commitHash) {
    try {
      const url = `/api/repositories/${id}/commits/${commitHash}/diff`
      const response = await api.get(url)
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message
      }
    }
  }

  async getRepositoryBranches(id) {
    try {
      const response = await api.get(REPOSITORY_ENDPOINTS.BRANCHES(id))
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message,
        data: []
      }
    }
  }

  async searchRepositories(filters = {}) {
    try {
      const params = new URLSearchParams()

      if (filters.query) params.append('query', filters.query)
      if (filters.owner_type) params.append('owner_type', filters.owner_type)
      if (filters.owner_id) params.append('owner_id', filters.owner_id)
      if (filters.visibility) params.append('visibility', filters.visibility)
      if (filters.is_private !== undefined) params.append('is_private', filters.is_private)
      if (filters.is_archived !== undefined) params.append('is_archived', filters.is_archived)
      if (filters.language) params.append('language', filters.language)
      if (filters.created_after) params.append('created_after', filters.created_after)
      if (filters.created_before) params.append('created_before', filters.created_before)
      if (filters.updated_after) params.append('updated_after', filters.updated_after)
      if (filters.updated_before) params.append('updated_before', filters.updated_before)
      if (filters.min_size) params.append('min_size', filters.min_size)
      if (filters.max_size) params.append('max_size', filters.max_size)
      if (filters.sort_by) params.append('sort_by', filters.sort_by)
      if (filters.sort_order) params.append('sort_order', filters.sort_order)
      if (filters.limit) params.append('limit', filters.limit)
      if (filters.offset) params.append('offset', filters.offset)

      const response = await api.get(`/api/repositories/search?${params.toString()}`)
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message,
        data: []
      }
    }
  }

  async getRepositoryStats(id) {
    try {
      const response = await api.get(REPOSITORY_ENDPOINTS.STATS(id))
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message
      }
    }
  }

  async getRepositoryCollaborators(id) {
    try {
      const response = await api.get(REPOSITORY_ENDPOINTS.COLLABORATORS(id))
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message,
        data: []
      }
    }
  }

  async addCollaborator(id, username, permission = 'read') {
    try {
      const response = await api.post(REPOSITORY_ENDPOINTS.COLLABORATORS(id), {
        username,
        permission
      })
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message
      }
    }
  }

  async removeCollaborator(id, username) {
    try {
      await api.delete(`${REPOSITORY_ENDPOINTS.COLLABORATORS(id)}/${username}`)
      return {
        success: true
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message
      }
    }
  }

  async getRepositorySettings(id) {
    try {
      const response = await api.get(REPOSITORY_ENDPOINTS.SETTINGS(id))
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message
      }
    }
  }

  async updateRepositorySettings(id, settings) {
    try {
      const response = await api.put(REPOSITORY_ENDPOINTS.SETTINGS(id), settings)
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message
      }
    }
  }

  getCloneUrl(repository, protocol = 'https') {
    const baseUrl = window.location.origin
    const repoPath = `${repository.owner}/${repository.name}`

    if (protocol === 'ssh') {
      const hostname = window.location.hostname
      return `git@${hostname}:${repoPath}.git`
    }

    return `${baseUrl}/${repoPath}.git`
  }

  async transferRepository(id, transferData) {
    try {
      const payload = {
        target_type: transferData.targetType,
        target_id: transferData.targetId
      }

      if (transferData.targetUsername) {
        payload.target_username = transferData.targetUsername
      }

      const response = await api.post(REPOSITORY_ENDPOINTS.TRANSFER(id), payload)
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message
      }
    }
  }

  async getRepositoryPermissions(id) {
    try {
      const response = await api.get(REPOSITORY_ENDPOINTS.PERMISSIONS(id))
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message
      }
    }
  }

  async searchUsers(query) {
    try {
      const params = new URLSearchParams()
      params.append('q', query)
      params.append('limit', '10')

      const response = await api.get(`${REPOSITORY_ENDPOINTS.SEARCH_USERS}?${params.toString()}`)
      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message,
        data: []
      }
    }
  }

  async getOrganizationRepositories(organizationId, params = {}) {
    try {
      const queryParams = new URLSearchParams()

      if (params.search) queryParams.append('search', params.search)
      if (params.visibility) queryParams.append('visibility', params.visibility)
      if (params.sort) queryParams.append('sort', params.sort)
      if (params.order) queryParams.append('order', params.order)
      if (params.page) queryParams.append('page', params.page)
      if (params.limit) queryParams.append('limit', params.limit)

      const url = queryParams.toString()
        ? `/api/organizations/${organizationId}/repositories?${queryParams.toString()}`
        : `/api/organizations/${organizationId}/repositories`

      const response = await api.get(url)
      return {
        success: true,
        data: response.data.repositories || []
      }
    } catch (error) {
      const errorInfo = handleApiError(error)
      return {
        success: false,
        error: errorInfo.message,
        data: []
      }
    }
  }

  validateRepositoryName(name) {
    const errors = []

    if (!name || name.trim() === '') {
      errors.push('Repository name is required')
      return errors
    }

    const trimmedName = name.trim()

    if (trimmedName.length < 1) {
      errors.push('Repository name cannot be empty')
    }

    if (trimmedName.length > 100) {
      errors.push('Repository name cannot be longer than 100 characters')
    }

    // Repository name pattern: alphanumeric, hyphens, underscores, dots
    if (!/^[a-zA-Z0-9._-]+$/.test(trimmedName)) {
      errors.push('Repository name can only contain letters, numbers, dots, hyphens, and underscores')
    }

    // Cannot start or end with special characters
    if (/^[._-]|[._-]$/.test(trimmedName)) {
      errors.push('Repository name cannot start or end with dots, hyphens, or underscores')
    }

    // Reserved names
    const reservedNames = [
      'api', 'admin', 'www', 'mail', 'ftp', 'ssh', 'git',
      '.', '..', '.git', '.gitignore', '.gitmodules'
    ]

    if (reservedNames.includes(trimmedName.toLowerCase())) {
      errors.push(`"${trimmedName}" is a reserved name and cannot be used`)
    }

    return errors
  }
}

const repositoryService = new RepositoryService()

export default repositoryService
