import repositoryService from '@/services/repository'
import api from '@/services/api'

// Mock the API module
jest.mock('@/services/api')

describe('Repository Service', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('getRepositories', () => {
    test('fetches repositories successfully', async () => {
      const mockData = [
        { id: 1, name: 'repo1', visibility: 'public' },
        { id: 2, name: 'repo2', visibility: 'private' }
      ]
      api.get.mockResolvedValue({ data: mockData })

      const result = await repositoryService.getRepositories()

      expect(result.success).toBe(true)
      expect(result.data).toEqual(mockData)
      expect(api.get).toHaveBeenCalledWith('/repositories')
    })

    test('fetches repositories with query parameters', async () => {
      const mockData = [{ id: 1, name: 'filtered-repo' }]
      api.get.mockResolvedValue({ data: mockData })

      const params = {
        search: 'test',
        visibility: 'public',
        language: 'JavaScript',
        sort: 'name',
        order: 'asc'
      }

      const result = await repositoryService.getRepositories(params)

      expect(result.success).toBe(true)
      expect(result.data).toEqual(mockData)
      expect(api.get).toHaveBeenCalledWith(
        '/repositories?search=test&visibility=public&language=JavaScript&sort=name&order=asc'
      )
    })

    test('handles API error', async () => {
      const mockError = new Error('Network error')
      api.get.mockRejectedValue(mockError)

      const result = await repositoryService.getRepositories()

      expect(result.success).toBe(false)
      expect(result.error).toBeDefined()
      expect(result.data).toEqual([])
    })
  })

  describe('createRepository', () => {
    test('creates repository successfully', async () => {
      const mockRepo = { id: 1, name: 'new-repo', visibility: 'private' }
      api.post.mockResolvedValue({ data: mockRepo })

      const repoData = {
        name: 'new-repo',
        description: 'Test repo',
        visibility: 'private',
        initializeWithReadme: true,
        gitignoreTemplate: 'Node',
        licenseTemplate: 'mit',
        defaultBranch: 'main'
      }

      const result = await repositoryService.createRepository(repoData)

      expect(result.success).toBe(true)
      expect(result.data).toEqual(mockRepo)
      expect(api.post).toHaveBeenCalledWith('/repositories', {
        name: 'new-repo',
        description: 'Test repo',
        visibility: 'private',
        initialize_with_readme: true,
        gitignore_template: 'Node',
        license_template: 'mit',
        default_branch: 'main'
      })
    })

    test('handles API error during creation', async () => {
      const mockError = new Error('Validation error')
      api.post.mockRejectedValue(mockError)

      const result = await repositoryService.createRepository({
        name: 'test-repo'
      })

      expect(result.success).toBe(false)
      expect(result.error).toBeDefined()
    })
  })

  describe('getRepository', () => {
    test('fetches single repository successfully', async () => {
      const mockRepo = { id: 1, name: 'test-repo', description: 'Test' }
      api.get.mockResolvedValue({ data: mockRepo })

      const result = await repositoryService.getRepository(1)

      expect(result.success).toBe(true)
      expect(result.data).toEqual(mockRepo)
      expect(api.get).toHaveBeenCalledWith('/repositories/1')
    })

    test('handles error when repository not found', async () => {
      const mockError = new Error('Not found')
      api.get.mockRejectedValue(mockError)

      const result = await repositoryService.getRepository(999)

      expect(result.success).toBe(false)
      expect(result.error).toBeDefined()
    })
  })

  describe('updateRepository', () => {
    test('updates repository successfully', async () => {
      const mockUpdatedRepo = { id: 1, name: 'updated-repo', description: 'Updated' }
      api.put.mockResolvedValue({ data: mockUpdatedRepo })

      const updateData = {
        name: 'updated-repo',
        description: 'Updated',
        visibility: 'public'
      }

      const result = await repositoryService.updateRepository(1, updateData)

      expect(result.success).toBe(true)
      expect(result.data).toEqual(mockUpdatedRepo)
      expect(api.put).toHaveBeenCalledWith('/repositories/1', updateData)
    })

    test('removes undefined values from payload', async () => {
      const mockUpdatedRepo = { id: 1, name: 'test-repo' }
      api.put.mockResolvedValue({ data: mockUpdatedRepo })

      const updateData = {
        name: 'test-repo',
        description: undefined,
        visibility: 'public'
      }

      const result = await repositoryService.updateRepository(1, updateData)

      expect(result.success).toBe(true)
      expect(api.put).toHaveBeenCalledWith('/repositories/1', {
        name: 'test-repo',
        visibility: 'public'
      })
    })
  })

  describe('deleteRepository', () => {
    test('deletes repository successfully', async () => {
      api.delete.mockResolvedValue()

      const result = await repositoryService.deleteRepository(1)

      expect(result.success).toBe(true)
      expect(api.delete).toHaveBeenCalledWith('/repositories/1')
    })

    test('handles error during deletion', async () => {
      const mockError = new Error('Delete failed')
      api.delete.mockRejectedValue(mockError)

      const result = await repositoryService.deleteRepository(1)

      expect(result.success).toBe(false)
      expect(result.error).toBeDefined()
    })
  })

  describe('cloneRepository', () => {
    test('clones repository successfully', async () => {
      const mockResponse = { message: 'Cloned successfully', path: '/path/to/repo' }
      api.post.mockResolvedValue({ data: mockResponse })

      const result = await repositoryService.cloneRepository(1)

      expect(result.success).toBe(true)
      expect(result.data).toEqual(mockResponse)
      expect(api.post).toHaveBeenCalledWith('/repositories/1/clone', {})
    })

    test('clones repository to specific path', async () => {
      const mockResponse = { message: 'Cloned successfully', path: '/custom/path' }
      api.post.mockResolvedValue({ data: mockResponse })

      const result = await repositoryService.cloneRepository(1, '/custom/path')

      expect(result.success).toBe(true)
      expect(api.post).toHaveBeenCalledWith('/repositories/1/clone', {
        target_path: '/custom/path'
      })
    })
  })

  describe('searchRepositories', () => {
    test('searches repositories successfully', async () => {
      const mockResults = [{ id: 1, name: 'search-result' }]
      api.get.mockResolvedValue({ data: mockResults })

      const result = await repositoryService.searchRepositories('test query')

      expect(result.success).toBe(true)
      expect(result.data).toEqual(mockResults)
      expect(api.get).toHaveBeenCalledWith('/repositories/search?q=test+query')
    })

    test('searches with filters', async () => {
      const mockResults = [{ id: 1, name: 'filtered-result' }]
      api.get.mockResolvedValue({ data: mockResults })

      const filters = {
        visibility: 'public',
        language: 'JavaScript',
        sort: 'stars',
        order: 'desc'
      }

      const result = await repositoryService.searchRepositories('test', filters)

      expect(result.success).toBe(true)
      expect(api.get).toHaveBeenCalledWith(
        '/repositories/search?q=test&visibility=public&language=JavaScript&sort=stars&order=desc'
      )
    })
  })

  describe('getCloneUrl', () => {
    const mockRepository = {
      name: 'test-repo',
      owner: 'testuser'
    }

    beforeAll(() => {
      // Mock window.location
      delete window.location
      window.location = {
        origin: 'https://git.example.com',
        hostname: 'git.example.com'
      }
    })

    test('generates HTTPS clone URL', () => {
      const url = repositoryService.getCloneUrl(mockRepository, 'https')
      expect(url).toBe('https://git.example.com/testuser/test-repo.git')
    })

    test('generates SSH clone URL', () => {
      const url = repositoryService.getCloneUrl(mockRepository, 'ssh')
      expect(url).toBe('git@git.example.com:testuser/test-repo.git')
    })

    test('defaults to HTTPS when protocol not specified', () => {
      const url = repositoryService.getCloneUrl(mockRepository)
      expect(url).toBe('https://git.example.com/testuser/test-repo.git')
    })
  })

  describe('validateRepositoryName', () => {
    test('returns error for empty name', () => {
      const errors = repositoryService.validateRepositoryName('')
      expect(errors).toContain('Repository name is required')
    })

    test('returns error for whitespace-only name', () => {
      const errors = repositoryService.validateRepositoryName('   ')
      expect(errors).toContain('Repository name is required')
    })

    test('returns error for too long name', () => {
      const longName = 'a'.repeat(101)
      const errors = repositoryService.validateRepositoryName(longName)
      expect(errors).toContain('Repository name cannot be longer than 100 characters')
    })

    test('returns error for invalid characters', () => {
      const errors = repositoryService.validateRepositoryName('invalid@name')
      expect(errors).toContain('Repository name can only contain letters, numbers, dots, hyphens, and underscores')
    })

    test('returns error for names starting with special characters', () => {
      const errors = repositoryService.validateRepositoryName('.invalid')
      expect(errors).toContain('Repository name cannot start or end with dots, hyphens, or underscores')
    })

    test('returns error for names ending with special characters', () => {
      const errors = repositoryService.validateRepositoryName('invalid-')
      expect(errors).toContain('Repository name cannot start or end with dots, hyphens, or underscores')
    })

    test('returns error for reserved names', () => {
      const errors = repositoryService.validateRepositoryName('api')
      expect(errors).toContain('"api" is a reserved name and cannot be used')
    })

    test('returns empty array for valid names', () => {
      expect(repositoryService.validateRepositoryName('valid-repo')).toEqual([])
      expect(repositoryService.validateRepositoryName('my_project')).toEqual([])
      expect(repositoryService.validateRepositoryName('project.2024')).toEqual([])
      expect(repositoryService.validateRepositoryName('test123')).toEqual([])
    })

    test('handles case-insensitive reserved names', () => {
      const errors = repositoryService.validateRepositoryName('API')
      expect(errors).toContain('"API" is a reserved name and cannot be used')
    })
  })

  describe('getRepositoryFiles', () => {
    test('fetches repository files successfully', async () => {
      const mockFiles = [
        { name: 'README.md', type: 'file' },
        { name: 'src', type: 'directory' }
      ]
      api.get.mockResolvedValue({ data: mockFiles })

      const result = await repositoryService.getRepositoryFiles(1)

      expect(result.success).toBe(true)
      expect(result.data).toEqual(mockFiles)
      expect(api.get).toHaveBeenCalledWith('/repositories/1/files')
    })

    test('fetches files with path and branch parameters', async () => {
      const mockFiles = [{ name: 'index.js', type: 'file' }]
      api.get.mockResolvedValue({ data: mockFiles })

      const result = await repositoryService.getRepositoryFiles(1, 'src', 'develop')

      expect(result.success).toBe(true)
      expect(api.get).toHaveBeenCalledWith('/repositories/1/files?path=src&branch=develop')
    })
  })

  describe('getRepositoryCommits', () => {
    test('fetches repository commits successfully', async () => {
      const mockCommits = [
        { id: 'abc123', message: 'Initial commit', author: 'testuser' },
        { id: 'def456', message: 'Add feature', author: 'testuser' }
      ]
      api.get.mockResolvedValue({ data: mockCommits })

      const result = await repositoryService.getRepositoryCommits(1)

      expect(result.success).toBe(true)
      expect(result.data).toEqual(mockCommits)
      expect(api.get).toHaveBeenCalledWith('/repositories/1/commits')
    })

    test('fetches commits with branch and limit parameters', async () => {
      const mockCommits = [{ id: 'abc123', message: 'Test commit' }]
      api.get.mockResolvedValue({ data: mockCommits })

      const result = await repositoryService.getRepositoryCommits(1, 'develop', 10)

      expect(result.success).toBe(true)
      expect(api.get).toHaveBeenCalledWith('/repositories/1/commits?branch=develop&limit=10')
    })
  })

  describe('getRepositoryBranches', () => {
    test('fetches repository branches successfully', async () => {
      const mockBranches = [
        { name: 'main', default: true },
        { name: 'develop', default: false }
      ]
      api.get.mockResolvedValue({ data: mockBranches })

      const result = await repositoryService.getRepositoryBranches(1)

      expect(result.success).toBe(true)
      expect(result.data).toEqual(mockBranches)
      expect(api.get).toHaveBeenCalledWith('/repositories/1/branches')
    })
  })
})
