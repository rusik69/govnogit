import { describe, it, expect, vi, beforeEach } from 'vitest'
import adminService from '@/services/admin'
import organizationService from '@/services/organization'
import repositoryService from '@/services/repository'
import api from '@/services/api'

// Mock the api module
vi.mock('@/services/api')

describe('Search Services', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Admin Service - User Search', () => {
    it('should search users with basic filters', async () => {
      const mockResponse = {
        data: {
          users: [
            {
              id: 1,
              username: 'testuser',
              email: 'test@example.com',
              full_name: 'Test User',
              role: 'user',
              is_active: true,
              repository_count: 5,
              organization_count: 2
            }
          ],
          total: 1,
          page: 1,
          page_size: 20,
          total_pages: 1
        }
      }

      api.get.mockResolvedValue(mockResponse)

      const params = {
        query: 'test',
        role: 'user',
        is_active: true,
        limit: 20,
        offset: 0
      }

      const result = await adminService.searchUsers(params)

      expect(api.get).toHaveBeenCalledWith('/admin/users/search', { params })
      expect(result).toEqual(mockResponse.data)
    })

    it('should search users with advanced filters', async () => {
      const mockResponse = {
        data: {
          users: [],
          total: 0,
          page: 1,
          page_size: 20,
          total_pages: 0
        }
      }

      api.get.mockResolvedValue(mockResponse)

      const params = {
        query: 'developer',
        location: 'San Francisco',
        has_repositories: true,
        has_organizations: false,
        created_after: '2023-01-01',
        created_before: '2023-12-31',
        sort_by: 'username',
        sort_order: 'asc',
        limit: 10,
        offset: 20
      }

      const result = await adminService.searchUsers(params)

      expect(api.get).toHaveBeenCalledWith('/admin/users/search', { params })
      expect(result).toEqual(mockResponse.data)
    })

    it('should handle search errors gracefully', async () => {
      const mockError = new Error('Search failed')
      api.get.mockRejectedValue(mockError)

      await expect(adminService.searchUsers({})).rejects.toThrow('Search failed')
    })
  })

  describe('Admin Service - Organization Search', () => {
    it('should search organizations with filters', async () => {
      const mockResponse = {
        data: {
          organizations: [
            {
              id: 1,
              name: 'test-org',
              display_name: 'Test Organization',
              description: 'A test organization',
              location: 'San Francisco, CA',
              member_count: 5,
              repository_count: 10,
              owner_name: 'Test Owner'
            }
          ],
          total: 1,
          page: 1,
          page_size: 20,
          total_pages: 1
        }
      }

      api.get.mockResolvedValue(mockResponse)

      const params = {
        query: 'test',
        location: 'San Francisco',
        is_active: true,
        min_members: 1,
        max_members: 10,
        has_repositories: true,
        sort_by: 'name',
        sort_order: 'asc',
        limit: 20,
        offset: 0
      }

      const result = await adminService.searchOrganizations(params)

      expect(api.get).toHaveBeenCalledWith('/admin/organizations/search', { params })
      expect(result).toEqual(mockResponse.data)
    })
  })

  describe('Organization Service - Member Search', () => {
    it('should search organization members', async () => {
      const mockResponse = {
        data: {
          members: [
            {
              id: 1,
              organization_id: 1,
              user_id: 1,
              role: 'admin',
              joined_at: '2023-01-01T00:00:00Z',
              user: {
                id: 1,
                username: 'testuser',
                email: 'test@example.com',
                full_name: 'Test User',
                avatar_url: '',
                is_active: true
              }
            }
          ],
          total: 1,
          page: 1,
          page_size: 20,
          total_pages: 1
        }
      }

      api.get.mockResolvedValue(mockResponse)

      const organizationId = 1
      const filters = {
        query: 'test',
        role: 'admin',
        limit: 20,
        offset: 0
      }

      const result = await organizationService.searchMembers(organizationId, filters)

      expect(api.get).toHaveBeenCalledWith(
        `/organizations/${organizationId}/members/search?query=test&role=admin&limit=20&offset=0`
      )
      expect(result.success).toBe(true)
      expect(result.data).toEqual(mockResponse.data)
    })

    it('should handle member search errors', async () => {
      const mockError = {
        response: {
          status: 403,
          data: { message: 'Insufficient permissions' }
        }
      }

      api.get.mockRejectedValue(mockError)

      const result = await organizationService.searchMembers(1, {})

      expect(result.success).toBe(false)
      expect(result.error).toBe('Access forbidden')
    })
  })

  describe('Repository Service - Repository Search', () => {
    it('should search repositories with advanced filters', async () => {
      const mockResponse = {
        data: {
          repositories: [
            {
              id: 1,
              name: 'test-repo',
              description: 'A test repository',
              owner_id: 1,
              owner_type: 'user',
              visibility: 'public',
              is_private: false,
              is_archived: false,
              created_at: '2023-01-01T00:00:00Z',
              updated_at: '2023-01-02T00:00:00Z'
            }
          ],
          total: 1,
          page: 1,
          page_size: 20,
          total_pages: 1
        }
      }

      api.get.mockResolvedValue(mockResponse)

      const filters = {
        query: 'test',
        owner_type: 'user',
        owner_id: 1,
        visibility: 'public',
        is_private: false,
        is_archived: false,
        language: 'javascript',
        created_after: '2023-01-01',
        created_before: '2023-12-31',
        updated_after: '2023-01-01',
        updated_before: '2023-12-31',
        min_size: 1000,
        max_size: 10000000,
        sort_by: 'name',
        sort_order: 'asc',
        limit: 20,
        offset: 0
      }

      const result = await repositoryService.searchRepositories(filters)

      expect(api.get).toHaveBeenCalledWith(
        '/api/repositories/search?' +
        'query=test&owner_type=user&owner_id=1&visibility=public&is_private=false&' +
        'is_archived=false&language=javascript&created_after=2023-01-01&' +
        'created_before=2023-12-31&updated_after=2023-01-01&updated_before=2023-12-31&' +
        'min_size=1000&max_size=10000000&sort_by=name&sort_order=asc&limit=20&offset=0'
      )
      expect(result.success).toBe(true)
      expect(result.data).toEqual(mockResponse.data)
    })

    it('should handle empty search filters', async () => {
      const mockResponse = {
        data: {
          repositories: [],
          total: 0,
          page: 1,
          page_size: 20,
          total_pages: 0
        }
      }

      api.get.mockResolvedValue(mockResponse)

      const result = await repositoryService.searchRepositories({})

      expect(api.get).toHaveBeenCalledWith('/api/repositories/search?')
      expect(result.success).toBe(true)
      expect(result.data).toEqual(mockResponse.data)
    })

    it('should handle repository search errors', async () => {
      const mockError = {
        response: {
          status: 500,
          data: { message: 'Internal server error' }
        }
      }

      api.get.mockRejectedValue(mockError)

      const result = await repositoryService.searchRepositories({ query: 'test' })

      expect(result.success).toBe(false)
      expect(result.error).toBe('Server error. Please try again later.')
    })
  })

  describe('Search Parameter Handling', () => {
    it('should properly encode URL parameters', async () => {
      const mockResponse = { data: { users: [], total: 0 } }
      api.get.mockResolvedValue(mockResponse)

      const params = {
        query: 'test user with spaces',
        location: 'San Francisco, CA',
        created_after: '2023-01-01'
      }

      await adminService.searchUsers(params)

      expect(api.get).toHaveBeenCalledWith('/admin/users/search', { params })
    })

    it('should handle undefined and null values in filters', async () => {
      const mockResponse = { data: { repositories: [], total: 0 } }
      api.get.mockResolvedValue(mockResponse)

      const filters = {
        query: 'test',
        owner_type: undefined,
        owner_id: null,
        visibility: 'public',
        is_private: false
      }

      await repositoryService.searchRepositories(filters)

      // Should only include defined values in the query string
      expect(api.get).toHaveBeenCalledWith(
        '/api/repositories/search?query=test&visibility=public&is_private=false'
      )
    })
  })

  describe('Pagination and Sorting', () => {
    it('should handle pagination parameters correctly', async () => {
      const mockResponse = {
        data: {
          users: [],
          total: 100,
          page: 3,
          page_size: 20,
          total_pages: 5
        }
      }

      api.get.mockResolvedValue(mockResponse)

      const params = {
        limit: 20,
        offset: 40, // Page 3
        sort_by: 'username',
        sort_order: 'desc'
      }

      const result = await adminService.searchUsers(params)

      expect(result.page).toBe(3)
      expect(result.total_pages).toBe(5)
      expect(result.total).toBe(100)
    })

    it('should handle different sort options', async () => {
      const mockResponse = { data: { organizations: [], total: 0 } }
      api.get.mockResolvedValue(mockResponse)

      const sortOptions = [
        { sort_by: 'name', sort_order: 'asc' },
        { sort_by: 'created_at', sort_order: 'desc' },
        { sort_by: 'member_count', sort_order: 'desc' }
      ]

      for (const sortOption of sortOptions) {
        await adminService.searchOrganizations(sortOption)
        expect(api.get).toHaveBeenCalledWith('/admin/organizations/search', { params: sortOption })
      }
    })
  })
})
