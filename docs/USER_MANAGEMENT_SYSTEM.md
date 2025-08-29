# User Management System Documentation

## Overview

The User Management System provides comprehensive user authentication, authorization, and organization management capabilities for the GitLab clone application. This system supports multi-tenant architecture with role-based access control, audit logging, and security features.

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [User Management](#user-management)
3. [Organization Management](#organization-management)
4. [Repository Ownership](#repository-ownership)
5. [Permission System](#permission-system)
6. [Admin Dashboard](#admin-dashboard)
7. [Security Features](#security-features)
8. [API Reference](#api-reference)
9. [Configuration](#configuration)
10. [Troubleshooting](#troubleshooting)

## Architecture Overview

### System Components

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   Backend       │    │   Database      │
│   (Vue.js)      │◄──►│   (Go)          │◄──►│   (PostgreSQL)  │
│                 │    │                 │    │                 │
│ - Admin UI      │    │ - REST API      │    │ - User Data     │
│ - User Profile  │    │ - Auth Service  │    │ - Organizations │
│ - Organizations │    │ - Permissions   │    │ - Repositories  │
│ - Repositories  │    │ - Audit Logs    │    │ - Audit Logs    │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

### Key Features

- **Multi-tenant Architecture**: Support for organizations with isolated resources
- **Role-based Access Control**: Granular permissions for different user roles
- **Audit Logging**: Complete audit trail of all administrative actions
- **Security**: JWT authentication, CSRF protection, input validation
- **Scalability**: Designed to handle multiple organizations and thousands of users

## User Management

### User Roles

The system supports the following user roles with increasing privileges:

1. **User** (`user`)
   - Basic user account
   - Can create personal repositories
   - Can be invited to organizations

2. **Admin** (`admin`)
   - Can manage users and organizations
   - Access to admin dashboard
   - Can view system statistics and audit logs

3. **Root** (`root`)
   - System administrator with full access
   - Can manage all users and organizations
   - Access to system settings and configuration

### User Lifecycle

#### 1. User Creation

Users can be created through:
- Self-registration (if enabled)
- Admin invitation
- Root user creation

```javascript
// Create user via API
POST /api/users
{
  "username": "johndoe",
  "email": "john@example.com",
  "password": "securepassword123",
  "full_name": "John Doe",
  "role": "user"
}
```

#### 2. User Authentication

The system uses JWT-based authentication:

```javascript
// Login
POST /api/auth/login
{
  "username": "johndoe",
  "password": "securepassword123"
}

// Response
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": 1,
    "username": "johndoe",
    "email": "john@example.com",
    "role": "user"
  }
}
```

#### 3. Profile Management

Users can update their profiles:

```javascript
// Update profile
PUT /api/users/profile
{
  "full_name": "John Smith",
  "bio": "Software developer",
  "location": "San Francisco, CA",
  "website": "https://johnsmith.dev"
}
```

### User Search and Management

Administrators can search and manage users:

```javascript
// Search users
GET /api/admin/users?search=john&role=user&page=1&limit=20

// Update user
PUT /api/admin/users/1
{
  "role": "admin",
  "active": true
}

// Deactivate user
DELETE /api/admin/users/1
```

## Organization Management

### Organization Structure

Organizations provide a way to group users and repositories:

```
Organization
├── Members (with roles)
│   ├── Owner
│   ├── Admin
│   ├── Developer
│   └── Viewer
├── Repositories
├── Settings
└── Audit Logs
```

### Organization Roles

1. **Owner** (`owner`)
   - Full control over organization
   - Can delete organization
   - Can manage all members and repositories

2. **Admin** (`admin`)
   - Can manage members and repositories
   - Can modify organization settings
   - Cannot delete organization

3. **Developer** (`developer`)
   - Can create and manage repositories
   - Can view organization members
   - Limited administrative access

4. **Viewer** (`viewer`)
   - Read-only access to public repositories
   - Can view organization information
   - Cannot modify anything

### Creating Organizations

```javascript
// Create organization
POST /api/organizations
{
  "name": "acme-corp",
  "display_name": "ACME Corporation",
  "description": "Software development company",
  "website": "https://acme.com",
  "location": "New York, NY"
}
```

### Member Management

#### Inviting Members

```javascript
// Send invitation
POST /api/organizations/1/invitations
{
  "email": "developer@example.com",
  "role": "developer",
  "message": "Welcome to our organization!"
}
```

#### Managing Members

```javascript
// List members
GET /api/organizations/1/members

// Update member role
PUT /api/organizations/1/members/2
{
  "role": "admin"
}

// Remove member
DELETE /api/organizations/1/members/2
```

### Organization Settings

Organizations can be configured with various settings:

```javascript
// Update organization settings
PUT /api/organizations/1/settings
{
  "visibility": "public",
  "member_visibility": "members",
  "repository_creation": "members",
  "default_repository_visibility": "private"
}
```

## Repository Ownership

### Ownership Types

Repositories can be owned by:

1. **Users**: Personal repositories
2. **Organizations**: Shared repositories within an organization

### Repository Creation

```javascript
// Create user-owned repository
POST /api/repositories
{
  "name": "my-project",
  "description": "Personal project",
  "owner_type": "user",
  "owner_id": 1,
  "visibility": "public"
}

// Create organization-owned repository
POST /api/repositories
{
  "name": "team-project",
  "description": "Team collaboration project",
  "owner_type": "organization",
  "owner_id": 1,
  "visibility": "private"
}
```

### Repository Transfer

Repositories can be transferred between users and organizations:

```javascript
// Transfer repository
PUT /api/repositories/1/transfer
{
  "owner_type": "organization",
  "owner_id": 2
}
```

### Access Control

Repository access is controlled by:
- Repository visibility (public/private)
- Owner permissions
- Organization membership and roles
- Explicit collaborator permissions

## Permission System

### Permission Model

The system uses a hierarchical permission model:

```
Root User
├── System Administration
├── All Organizations
└── All Repositories

Admin User
├── User Management
├── Organization Management
└── System Monitoring

Organization Owner
├── Organization Settings
├── Member Management
└── All Organization Repositories

Organization Admin
├── Member Management
└── Repository Management

Organization Developer
├── Repository Creation
└── Own Repository Management

Organization Viewer
└── Read Access to Public Repositories
```

### Permission Checks

Permissions are checked at multiple levels:

1. **Route Level**: Middleware checks user authentication and basic permissions
2. **Resource Level**: Service layer checks specific resource permissions
3. **Action Level**: Fine-grained permissions for specific actions

```go
// Example permission check
func (s *UserService) UpdateUser(userID int, updates UserUpdates, requester *User) error {
    // Check if requester can modify users
    if !s.permissionService.CanManageUsers(requester) {
        return ErrInsufficientPermissions
    }
    
    // Check if requester can modify this specific user
    if !s.permissionService.CanModifyUser(requester, userID) {
        return ErrInsufficientPermissions
    }
    
    // Perform update
    return s.repository.UpdateUser(userID, updates)
}
```

## Admin Dashboard

### Dashboard Features

The admin dashboard provides:

1. **System Overview**
   - User statistics
   - Organization statistics
   - Repository statistics
   - System health metrics

2. **User Management**
   - User list with search and filtering
   - User creation and editing
   - Role management
   - Account activation/deactivation

3. **Organization Management**
   - Organization list and details
   - Member management
   - Repository overview
   - Settings management

4. **System Monitoring**
   - Audit logs
   - Security events
   - Performance metrics
   - Error tracking

### Accessing the Dashboard

```javascript
// Navigate to admin dashboard
// URL: /admin

// Check admin access
GET /api/admin/access
// Returns 200 if user has admin access, 403 otherwise
```

### Dashboard API Endpoints

```javascript
// Get system statistics
GET /api/admin/stats
{
  "users": {
    "total": 150,
    "active": 142,
    "new_this_month": 23
  },
  "organizations": {
    "total": 25,
    "active": 24
  },
  "repositories": {
    "total": 300,
    "public": 180,
    "private": 120
  }
}

// Get audit logs
GET /api/admin/audit-logs?page=1&limit=50&user_id=1&action=user.create

// Get system health
GET /api/admin/health
{
  "status": "healthy",
  "services": {
    "database": "healthy",
    "redis": "healthy",
    "storage": "healthy"
  },
  "uptime": "5d 12h 30m"
}
```

## Security Features

### Authentication Security

1. **Password Requirements**
   - Minimum 8 characters
   - Must contain letters and numbers
   - Special characters recommended

2. **JWT Tokens**
   - Secure token generation
   - Configurable expiration
   - Refresh token support

3. **Session Management**
   - Secure session cookies
   - Session timeout
   - Concurrent session limits

### Authorization Security

1. **Role-based Access Control**
   - Hierarchical role system
   - Granular permissions
   - Resource-level access control

2. **Organization Isolation**
   - Multi-tenant security
   - Data isolation between organizations
   - Cross-organization access prevention

### Input Validation and Sanitization

1. **Server-side Validation**
   - All inputs validated
   - SQL injection prevention
   - XSS protection

2. **Rate Limiting**
   - Login attempt limiting
   - API rate limiting
   - DDoS protection

### Audit and Monitoring

1. **Audit Logging**
   - All administrative actions logged
   - User activity tracking
   - Security event logging

2. **Security Monitoring**
   - Failed login tracking
   - Suspicious activity detection
   - Real-time alerts

## API Reference

### Authentication Endpoints

```
POST   /api/auth/login           # User login
POST   /api/auth/logout          # User logout
POST   /api/auth/refresh         # Refresh JWT token
POST   /api/auth/forgot-password # Password reset request
POST   /api/auth/reset-password  # Password reset confirmation
```

### User Management Endpoints

```
GET    /api/users/profile        # Get current user profile
PUT    /api/users/profile        # Update current user profile
GET    /api/admin/users          # List all users (admin)
POST   /api/admin/users          # Create new user (admin)
GET    /api/admin/users/:id      # Get user details (admin)
PUT    /api/admin/users/:id      # Update user (admin)
DELETE /api/admin/users/:id      # Delete user (admin)
```

### Organization Endpoints

```
GET    /api/organizations        # List organizations
POST   /api/organizations        # Create organization
GET    /api/organizations/:id    # Get organization details
PUT    /api/organizations/:id    # Update organization
DELETE /api/organizations/:id    # Delete organization

GET    /api/organizations/:id/members     # List members
POST   /api/organizations/:id/invitations # Send invitation
PUT    /api/organizations/:id/members/:uid # Update member role
DELETE /api/organizations/:id/members/:uid # Remove member
```

### Repository Endpoints

```
GET    /api/repositories         # List repositories
POST   /api/repositories         # Create repository
GET    /api/repositories/:id     # Get repository details
PUT    /api/repositories/:id     # Update repository
DELETE /api/repositories/:id     # Delete repository
PUT    /api/repositories/:id/transfer # Transfer ownership
```

### Admin Endpoints

```
GET    /api/admin/stats          # System statistics
GET    /api/admin/health         # System health
GET    /api/admin/audit-logs     # Audit logs
GET    /api/admin/users          # User management
GET    /api/admin/organizations  # Organization management
```

## Configuration

### Environment Variables

```bash
# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=gitlab_clone
DB_USER=postgres
DB_PASSWORD=password

# JWT Configuration
JWT_SECRET=your-secret-key
JWT_EXPIRATION=24h
JWT_REFRESH_EXPIRATION=7d

# Server Configuration
SERVER_PORT=8080
SERVER_HOST=0.0.0.0

# Security Configuration
BCRYPT_COST=12
RATE_LIMIT_REQUESTS=100
RATE_LIMIT_WINDOW=1h

# Email Configuration (for invitations)
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USERNAME=noreply@example.com
SMTP_PASSWORD=smtp-password
```

### Application Configuration

```yaml
# config/app.yaml
app:
  name: "GitLab Clone"
  version: "1.0.0"
  environment: "production"

security:
  password_min_length: 8
  session_timeout: "24h"
  max_login_attempts: 5
  lockout_duration: "15m"

features:
  user_registration: true
  email_verification: true
  organization_creation: true
  public_repositories: true

limits:
  max_organizations_per_user: 10
  max_repositories_per_organization: 100
  max_members_per_organization: 50
```

## Troubleshooting

### Common Issues

#### 1. Authentication Problems

**Issue**: Users cannot log in
**Solutions**:
- Check database connectivity
- Verify JWT secret configuration
- Check password hash compatibility
- Review rate limiting settings

```bash
# Check user account status
SELECT id, username, active, locked_until FROM users WHERE username = 'problematic_user';

# Reset user password
UPDATE users SET password_hash = '$2a$12$...' WHERE username = 'user';
```

#### 2. Permission Errors

**Issue**: Users getting "Access Denied" errors
**Solutions**:
- Verify user role assignments
- Check organization membership
- Review permission configuration
- Check audit logs for permission changes

```bash
# Check user permissions
SELECT u.username, u.role, om.role as org_role 
FROM users u 
LEFT JOIN organization_members om ON u.id = om.user_id 
WHERE u.id = 123;
```

#### 3. Organization Issues

**Issue**: Organization creation or management problems
**Solutions**:
- Check organization limits
- Verify user permissions
- Review organization settings
- Check for naming conflicts

```bash
# Check organization status
SELECT id, name, active, created_at FROM organizations WHERE name = 'problematic_org';

# Check organization members
SELECT u.username, om.role FROM organization_members om 
JOIN users u ON om.user_id = u.id 
WHERE om.organization_id = 123;
```

### Monitoring and Debugging

#### Health Checks

```bash
# Check system health
curl http://localhost:8080/health

# Check database connectivity
curl http://localhost:8080/api/admin/health
```

#### Log Analysis

```bash
# Check application logs
tail -f logs/app.log | grep ERROR

# Check audit logs
curl -H "Authorization: Bearer $TOKEN" \
  "http://localhost:8080/api/admin/audit-logs?action=error"
```

#### Performance Monitoring

```bash
# Check system metrics
curl http://localhost:8080/metrics

# Monitor database performance
SELECT query, calls, total_time, mean_time 
FROM pg_stat_statements 
ORDER BY total_time DESC 
LIMIT 10;
```

### Support and Maintenance

#### Regular Maintenance Tasks

1. **Database Maintenance**
   - Regular backups
   - Index optimization
   - Statistics updates

2. **Security Updates**
   - Dependency updates
   - Security patches
   - Certificate renewals

3. **Performance Monitoring**
   - Resource usage tracking
   - Query performance analysis
   - Error rate monitoring

#### Backup and Recovery

```bash
# Database backup
pg_dump -h localhost -U postgres gitlab_clone > backup_$(date +%Y%m%d).sql

# Configuration backup
tar -czf config_backup_$(date +%Y%m%d).tar.gz config/ .env

# Full system backup
rsync -av --exclude 'logs/' --exclude 'tmp/' ./ /backup/gitlab_clone/
```

For additional support, please refer to the project documentation or contact the development team.