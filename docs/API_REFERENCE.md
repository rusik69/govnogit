# User Management API Reference

## Overview

This document provides comprehensive API documentation for the User Management System. All endpoints use JSON for request and response bodies unless otherwise specified.

## Base URL

```
Production: https://api.yourapp.com
Development: http://localhost:8080/api
```

## Authentication

Most endpoints require authentication using JWT tokens. Include the token in the Authorization header:

```
Authorization: Bearer <your-jwt-token>
```

## Response Format

All API responses follow a consistent format:

### Success Response
```json
{
  "success": true,
  "data": {
    // Response data
  },
  "message": "Operation completed successfully"
}
```

### Error Response
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human readable error message",
    "details": {
      // Additional error details
    }
  }
}
```

## Status Codes

- `200` - Success
- `201` - Created
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `409` - Conflict
- `422` - Validation Error
- `429` - Too Many Requests
- `500` - Internal Server Error

## Authentication Endpoints

### Login

Authenticate a user and receive a JWT token.

```http
POST /auth/login
```

**Request Body:**
```json
{
  "username": "string",
  "password": "string"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "refresh_token": "eyJhbGciOiJIUzI1NiIs...",
    "expires_in": 86400,
    "user": {
      "id": 1,
      "username": "johndoe",
      "email": "john@example.com",
      "full_name": "John Doe",
      "role": "user",
      "active": true,
      "created_at": "2024-01-15T10:30:00Z",
      "updated_at": "2024-01-15T10:30:00Z"
    }
  }
}
```

### Logout

Invalidate the current JWT token.

```http
POST /auth/logout
```

**Headers:**
```
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "message": "Logged out successfully"
}
```

### Refresh Token

Get a new JWT token using a refresh token.

```http
POST /auth/refresh
```

**Request Body:**
```json
{
  "refresh_token": "eyJhbGciOiJIUzI1NiIs..."
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "expires_in": 86400
  }
}
```

### Forgot Password

Request a password reset email.

```http
POST /auth/forgot-password
```

**Request Body:**
```json
{
  "email": "john@example.com"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Password reset email sent"
}
```

### Reset Password

Reset password using a reset token.

```http
POST /auth/reset-password
```

**Request Body:**
```json
{
  "token": "reset-token-here",
  "password": "newpassword123"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Password reset successfully"
}
```

## User Management Endpoints

### Get Current User Profile

Get the profile of the currently authenticated user.

```http
GET /users/profile
```

**Headers:**
```
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "username": "johndoe",
    "email": "john@example.com",
    "full_name": "John Doe",
    "bio": "Software developer",
    "location": "San Francisco, CA",
    "website": "https://johndoe.dev",
    "avatar_url": "https://example.com/avatars/1.jpg",
    "role": "user",
    "active": true,
    "created_at": "2024-01-15T10:30:00Z",
    "updated_at": "2024-01-15T10:30:00Z"
  }
}
```

### Update Current User Profile

Update the profile of the currently authenticated user.

```http
PUT /users/profile
```

**Headers:**
```
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "full_name": "John Smith",
  "bio": "Senior Software Developer",
  "location": "New York, NY",
  "website": "https://johnsmith.dev"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "username": "johndoe",
    "email": "john@example.com",
    "full_name": "John Smith",
    "bio": "Senior Software Developer",
    "location": "New York, NY",
    "website": "https://johnsmith.dev",
    "avatar_url": "https://example.com/avatars/1.jpg",
    "role": "user",
    "active": true,
    "created_at": "2024-01-15T10:30:00Z",
    "updated_at": "2024-01-16T14:20:00Z"
  }
}
```

### Change Password

Change the password of the currently authenticated user.

```http
PUT /users/password
```

**Headers:**
```
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "current_password": "oldpassword123",
  "new_password": "newpassword456"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Password changed successfully"
}
```

## Admin User Management Endpoints

### List Users

Get a paginated list of all users (admin only).

```http
GET /admin/users
```

**Headers:**
```
Authorization: Bearer <admin-token>
```

**Query Parameters:**
- `page` (integer, optional): Page number (default: 1)
- `limit` (integer, optional): Items per page (default: 20, max: 100)
- `search` (string, optional): Search by username, email, or full name
- `role` (string, optional): Filter by role (user, admin, root)
- `active` (boolean, optional): Filter by active status
- `sort` (string, optional): Sort field (username, email, created_at)
- `order` (string, optional): Sort order (asc, desc)

**Response:**
```json
{
  "success": true,
  "data": {
    "users": [
      {
        "id": 1,
        "username": "johndoe",
        "email": "john@example.com",
        "full_name": "John Doe",
        "role": "user",
        "active": true,
        "created_at": "2024-01-15T10:30:00Z",
        "last_login": "2024-01-16T09:15:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 150,
      "pages": 8
    }
  }
}
```

### Create User

Create a new user (admin only).

```http
POST /admin/users
```

**Headers:**
```
Authorization: Bearer <admin-token>
```

**Request Body:**
```json
{
  "username": "newuser",
  "email": "newuser@example.com",
  "password": "securepassword123",
  "full_name": "New User",
  "role": "user",
  "active": true
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 151,
    "username": "newuser",
    "email": "newuser@example.com",
    "full_name": "New User",
    "role": "user",
    "active": true,
    "created_at": "2024-01-16T15:30:00Z",
    "updated_at": "2024-01-16T15:30:00Z"
  }
}
```

### Get User

Get details of a specific user (admin only).

```http
GET /admin/users/{id}
```

**Headers:**
```
Authorization: Bearer <admin-token>
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "username": "johndoe",
    "email": "john@example.com",
    "full_name": "John Doe",
    "bio": "Software developer",
    "location": "San Francisco, CA",
    "website": "https://johndoe.dev",
    "avatar_url": "https://example.com/avatars/1.jpg",
    "role": "user",
    "active": true,
    "created_at": "2024-01-15T10:30:00Z",
    "updated_at": "2024-01-15T10:30:00Z",
    "last_login": "2024-01-16T09:15:00Z",
    "organizations": [
      {
        "id": 1,
        "name": "acme-corp",
        "display_name": "ACME Corporation",
        "role": "developer"
      }
    ]
  }
}
```

### Update User

Update a specific user (admin only).

```http
PUT /admin/users/{id}
```

**Headers:**
```
Authorization: Bearer <admin-token>
```

**Request Body:**
```json
{
  "full_name": "Updated Name",
  "role": "admin",
  "active": false
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "username": "johndoe",
    "email": "john@example.com",
    "full_name": "Updated Name",
    "role": "admin",
    "active": false,
    "created_at": "2024-01-15T10:30:00Z",
    "updated_at": "2024-01-16T16:00:00Z"
  }
}
```

### Delete User

Delete a specific user (admin only).

```http
DELETE /admin/users/{id}
```

**Headers:**
```
Authorization: Bearer <admin-token>
```

**Response:**
```json
{
  "success": true,
  "message": "User deleted successfully"
}
```

## Organization Management Endpoints

### List Organizations

Get a list of organizations accessible to the current user.

```http
GET /organizations
```

**Headers:**
```
Authorization: Bearer <token>
```

**Query Parameters:**
- `page` (integer, optional): Page number (default: 1)
- `limit` (integer, optional): Items per page (default: 20)
- `search` (string, optional): Search by name or display name
- `member` (boolean, optional): Filter organizations where user is a member

**Response:**
```json
{
  "success": true,
  "data": {
    "organizations": [
      {
        "id": 1,
        "name": "acme-corp",
        "display_name": "ACME Corporation",
        "description": "Software development company",
        "avatar_url": "https://example.com/org-avatars/1.jpg",
        "website": "https://acme.com",
        "location": "New York, NY",
        "visibility": "public",
        "member_count": 25,
        "repository_count": 50,
        "user_role": "developer",
        "created_at": "2024-01-10T08:00:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 5,
      "pages": 1
    }
  }
}
```

### Create Organization

Create a new organization.

```http
POST /organizations
```

**Headers:**
```
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "name": "new-org",
  "display_name": "New Organization",
  "description": "A new organization for collaboration",
  "website": "https://neworg.com",
  "location": "San Francisco, CA",
  "visibility": "public"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 26,
    "name": "new-org",
    "display_name": "New Organization",
    "description": "A new organization for collaboration",
    "website": "https://neworg.com",
    "location": "San Francisco, CA",
    "visibility": "public",
    "member_count": 1,
    "repository_count": 0,
    "user_role": "owner",
    "created_at": "2024-01-16T17:00:00Z",
    "updated_at": "2024-01-16T17:00:00Z"
  }
}
```

### Get Organization

Get details of a specific organization.

```http
GET /organizations/{id}
```

**Headers:**
```
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "name": "acme-corp",
    "display_name": "ACME Corporation",
    "description": "Software development company",
    "avatar_url": "https://example.com/org-avatars/1.jpg",
    "website": "https://acme.com",
    "location": "New York, NY",
    "visibility": "public",
    "member_count": 25,
    "repository_count": 50,
    "user_role": "developer",
    "created_at": "2024-01-10T08:00:00Z",
    "updated_at": "2024-01-15T12:00:00Z",
    "settings": {
      "member_visibility": "members",
      "repository_creation": "members",
      "default_repository_visibility": "private"
    }
  }
}
```

### Update Organization

Update an organization (requires admin role in organization).

```http
PUT /organizations/{id}
```

**Headers:**
```
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "display_name": "Updated Corporation Name",
  "description": "Updated description",
  "website": "https://updated-acme.com",
  "location": "Los Angeles, CA"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "name": "acme-corp",
    "display_name": "Updated Corporation Name",
    "description": "Updated description",
    "website": "https://updated-acme.com",
    "location": "Los Angeles, CA",
    "visibility": "public",
    "member_count": 25,
    "repository_count": 50,
    "user_role": "admin",
    "created_at": "2024-01-10T08:00:00Z",
    "updated_at": "2024-01-16T17:30:00Z"
  }
}
```

### Delete Organization

Delete an organization (requires owner role).

```http
DELETE /organizations/{id}
```

**Headers:**
```
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "message": "Organization deleted successfully"
}
```

## Organization Member Management

### List Organization Members

Get a list of organization members.

```http
GET /organizations/{id}/members
```

**Headers:**
```
Authorization: Bearer <token>
```

**Query Parameters:**
- `page` (integer, optional): Page number (default: 1)
- `limit` (integer, optional): Items per page (default: 20)
- `role` (string, optional): Filter by role (owner, admin, developer, viewer)

**Response:**
```json
{
  "success": true,
  "data": {
    "members": [
      {
        "user_id": 1,
        "username": "johndoe",
        "full_name": "John Doe",
        "email": "john@example.com",
        "avatar_url": "https://example.com/avatars/1.jpg",
        "role": "owner",
        "joined_at": "2024-01-10T08:00:00Z"
      },
      {
        "user_id": 2,
        "username": "janedoe",
        "full_name": "Jane Doe",
        "email": "jane@example.com",
        "avatar_url": "https://example.com/avatars/2.jpg",
        "role": "developer",
        "joined_at": "2024-01-12T10:30:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 25,
      "pages": 2
    }
  }
}
```

### Send Organization Invitation

Send an invitation to join the organization.

```http
POST /organizations/{id}/invitations
```

**Headers:**
```
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "email": "newmember@example.com",
  "role": "developer",
  "message": "Welcome to our organization!"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 123,
    "email": "newmember@example.com",
    "role": "developer",
    "message": "Welcome to our organization!",
    "token": "invitation-token-here",
    "expires_at": "2024-01-23T17:00:00Z",
    "created_at": "2024-01-16T17:00:00Z"
  }
}
```

### Accept Organization Invitation

Accept an organization invitation.

```http
POST /organizations/invitations/accept
```

**Request Body:**
```json
{
  "token": "invitation-token-here"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "organization": {
      "id": 1,
      "name": "acme-corp",
      "display_name": "ACME Corporation"
    },
    "role": "developer"
  }
}
```

### Update Member Role

Update a member's role in the organization.

```http
PUT /organizations/{id}/members/{user_id}
```

**Headers:**
```
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "role": "admin"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "user_id": 2,
    "username": "janedoe",
    "full_name": "Jane Doe",
    "role": "admin",
    "joined_at": "2024-01-12T10:30:00Z",
    "updated_at": "2024-01-16T18:00:00Z"
  }
}
```

### Remove Organization Member

Remove a member from the organization.

```http
DELETE /organizations/{id}/members/{user_id}
```

**Headers:**
```
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "message": "Member removed successfully"
}
```

## Repository Management Endpoints

### List Repositories

Get a list of repositories accessible to the current user.

```http
GET /repositories
```

**Headers:**
```
Authorization: Bearer <token>
```

**Query Parameters:**
- `page` (integer, optional): Page number (default: 1)
- `limit` (integer, optional): Items per page (default: 20)
- `search` (string, optional): Search by name or description
- `owner_type` (string, optional): Filter by owner type (user, organization)
- `owner_id` (integer, optional): Filter by owner ID
- `visibility` (string, optional): Filter by visibility (public, private)

**Response:**
```json
{
  "success": true,
  "data": {
    "repositories": [
      {
        "id": 1,
        "name": "awesome-project",
        "description": "An awesome project",
        "owner_type": "organization",
        "owner_id": 1,
        "owner_name": "acme-corp",
        "visibility": "public",
        "default_branch": "main",
        "created_at": "2024-01-12T14:00:00Z",
        "updated_at": "2024-01-16T10:30:00Z",
        "permissions": {
          "read": true,
          "write": true,
          "admin": false
        }
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 50,
      "pages": 3
    }
  }
}
```

### Create Repository

Create a new repository.

```http
POST /repositories
```

**Headers:**
```
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "name": "new-project",
  "description": "A new project repository",
  "owner_type": "organization",
  "owner_id": 1,
  "visibility": "private",
  "initialize": true,
  "gitignore_template": "Go",
  "license_template": "MIT"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 51,
    "name": "new-project",
    "description": "A new project repository",
    "owner_type": "organization",
    "owner_id": 1,
    "owner_name": "acme-corp",
    "visibility": "private",
    "default_branch": "main",
    "created_at": "2024-01-16T18:30:00Z",
    "updated_at": "2024-01-16T18:30:00Z",
    "permissions": {
      "read": true,
      "write": true,
      "admin": true
    }
  }
}
```

### Get Repository

Get details of a specific repository.

```http
GET /repositories/{id}
```

**Headers:**
```
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "name": "awesome-project",
    "description": "An awesome project",
    "owner_type": "organization",
    "owner_id": 1,
    "owner_name": "acme-corp",
    "visibility": "public",
    "default_branch": "main",
    "clone_url": "https://git.example.com/acme-corp/awesome-project.git",
    "ssh_url": "git@git.example.com:acme-corp/awesome-project.git",
    "created_at": "2024-01-12T14:00:00Z",
    "updated_at": "2024-01-16T10:30:00Z",
    "permissions": {
      "read": true,
      "write": true,
      "admin": false
    },
    "statistics": {
      "size": 1024000,
      "commits": 156,
      "branches": 3,
      "tags": 5
    }
  }
}
```

### Update Repository

Update a repository.

```http
PUT /repositories/{id}
```

**Headers:**
```
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "description": "Updated project description",
  "visibility": "public",
  "default_branch": "develop"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "name": "awesome-project",
    "description": "Updated project description",
    "owner_type": "organization",
    "owner_id": 1,
    "owner_name": "acme-corp",
    "visibility": "public",
    "default_branch": "develop",
    "created_at": "2024-01-12T14:00:00Z",
    "updated_at": "2024-01-16T19:00:00Z",
    "permissions": {
      "read": true,
      "write": true,
      "admin": true
    }
  }
}
```

### Transfer Repository

Transfer repository ownership.

```http
PUT /repositories/{id}/transfer
```

**Headers:**
```
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "owner_type": "user",
  "owner_id": 5
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "name": "awesome-project",
    "description": "Updated project description",
    "owner_type": "user",
    "owner_id": 5,
    "owner_name": "newowner",
    "visibility": "public",
    "default_branch": "develop",
    "created_at": "2024-01-12T14:00:00Z",
    "updated_at": "2024-01-16T19:15:00Z",
    "permissions": {
      "read": true,
      "write": false,
      "admin": false
    }
  }
}
```

### Delete Repository

Delete a repository.

```http
DELETE /repositories/{id}
```

**Headers:**
```
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "message": "Repository deleted successfully"
}
```

## Admin System Endpoints

### Get System Statistics

Get system-wide statistics (admin only).

```http
GET /admin/stats
```

**Headers:**
```
Authorization: Bearer <admin-token>
```

**Response:**
```json
{
  "success": true,
  "data": {
    "users": {
      "total": 150,
      "active": 142,
      "new_this_week": 8,
      "new_this_month": 23
    },
    "organizations": {
      "total": 25,
      "active": 24,
      "new_this_month": 3
    },
    "repositories": {
      "total": 300,
      "public": 180,
      "private": 120,
      "new_this_week": 12
    },
    "system": {
      "uptime": "5d 12h 30m",
      "version": "1.0.0",
      "environment": "production"
    }
  }
}
```

### Get System Health

Get system health status (admin only).

```http
GET /admin/health
```

**Headers:**
```
Authorization: Bearer <admin-token>
```

**Response:**
```json
{
  "success": true,
  "data": {
    "status": "healthy",
    "timestamp": "2024-01-16T19:30:00Z",
    "services": {
      "database": {
        "status": "healthy",
        "response_time": "2ms",
        "connections": 15
      },
      "redis": {
        "status": "healthy",
        "response_time": "1ms",
        "memory_usage": "45MB"
      },
      "storage": {
        "status": "healthy",
        "disk_usage": "32%",
        "available_space": "500GB"
      }
    },
    "metrics": {
      "cpu_usage": "45%",
      "memory_usage": "68%",
      "load_average": 1.25
    }
  }
}
```

### Get Audit Logs

Get system audit logs (admin only).

```http
GET /admin/audit-logs
```

**Headers:**
```
Authorization: Bearer <admin-token>
```

**Query Parameters:**
- `page` (integer, optional): Page number (default: 1)
- `limit` (integer, optional): Items per page (default: 50)
- `user_id` (integer, optional): Filter by user ID
- `action` (string, optional): Filter by action type
- `resource` (string, optional): Filter by resource
- `from` (string, optional): Start date (ISO 8601)
- `to` (string, optional): End date (ISO 8601)

**Response:**
```json
{
  "success": true,
  "data": {
    "logs": [
      {
        "id": 1001,
        "timestamp": "2024-01-16T19:25:00Z",
        "user_id": 1,
        "username": "admin",
        "action": "user.create",
        "resource": "user:151",
        "details": {
          "created_user": "newuser",
          "role": "user"
        },
        "ip_address": "192.168.1.100",
        "user_agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)..."
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 50,
      "total": 2500,
      "pages": 50
    }
  }
}
```

## Error Codes

### Authentication Errors
- `AUTH_INVALID_CREDENTIALS` - Invalid username or password
- `AUTH_TOKEN_EXPIRED` - JWT token has expired
- `AUTH_TOKEN_INVALID` - JWT token is invalid or malformed
- `AUTH_INSUFFICIENT_PERMISSIONS` - User lacks required permissions

### Validation Errors
- `VALIDATION_REQUIRED_FIELD` - Required field is missing
- `VALIDATION_INVALID_EMAIL` - Email format is invalid
- `VALIDATION_PASSWORD_WEAK` - Password doesn't meet requirements
- `VALIDATION_USERNAME_TAKEN` - Username is already in use
- `VALIDATION_EMAIL_TAKEN` - Email is already in use

### Resource Errors
- `RESOURCE_NOT_FOUND` - Requested resource doesn't exist
- `RESOURCE_CONFLICT` - Resource already exists or conflicts
- `RESOURCE_FORBIDDEN` - Access to resource is forbidden

### System Errors
- `SYSTEM_DATABASE_ERROR` - Database operation failed
- `SYSTEM_INTERNAL_ERROR` - Internal server error
- `SYSTEM_RATE_LIMITED` - Too many requests

## Rate Limiting

API endpoints are rate limited to prevent abuse:

- **Authentication endpoints**: 5 requests per minute per IP
- **General API endpoints**: 100 requests per hour per user
- **Admin endpoints**: 200 requests per hour per admin user

Rate limit headers are included in responses:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1642363200
```

## Webhooks

The system supports webhooks for real-time notifications of events:

### Webhook Events
- `user.created` - New user created
- `user.updated` - User profile updated
- `user.deleted` - User deleted
- `organization.created` - New organization created
- `organization.updated` - Organization updated
- `organization.member_added` - Member added to organization
- `organization.member_removed` - Member removed from organization
- `repository.created` - New repository created
- `repository.updated` - Repository updated
- `repository.transferred` - Repository ownership transferred
- `repository.deleted` - Repository deleted

### Webhook Configuration

Webhooks can be configured through the admin interface or API:

```http
POST /admin/webhooks
```

**Request Body:**
```json
{
  "url": "https://your-app.com/webhooks/gitlab-clone",
  "events": ["user.created", "organization.created"],
  "secret": "your-webhook-secret",
  "active": true
}
```

### Webhook Payload

All webhook payloads follow this format:

```json
{
  "event": "user.created",
  "timestamp": "2024-01-16T20:00:00Z",
  "data": {
    "user": {
      "id": 152,
      "username": "newuser",
      "email": "newuser@example.com",
      "role": "user"
    }
  }
}
```

## SDKs and Libraries

Official SDKs are available for popular programming languages:

- **JavaScript/Node.js**: `npm install gitlab-clone-api`
- **Python**: `pip install gitlab-clone-api`
- **Go**: `go get github.com/yourorg/gitlab-clone-api-go`
- **PHP**: `composer require yourorg/gitlab-clone-api`

### JavaScript SDK Example

```javascript
import { GitLabCloneAPI } from 'gitlab-clone-api';

const api = new GitLabCloneAPI({
  baseURL: 'https://api.yourapp.com',
  token: 'your-jwt-token'
});

// Get current user
const user = await api.users.getProfile();

// Create organization
const org = await api.organizations.create({
  name: 'my-org',
  display_name: 'My Organization'
});

// List repositories
const repos = await api.repositories.list({
  owner_type: 'organization',
  owner_id: org.id
});
```

For more examples and detailed SDK documentation, visit the [SDK Documentation](https://docs.yourapp.com/sdks).