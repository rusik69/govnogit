# Govnogit

A comprehensive Git repository management system built with Go backend, providing both modern web interface and complete REST API for Git repository management, user administration, and collaborative development.

## 📋 Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Quick Start](#quick-start)
- [Architecture](#architecture)
- [Development](#development)
- [Production Deployment](#production-deployment)
- [User Management](#user-management)
- [API Reference](#api-reference)
- [Docker & CI/CD](#docker--cicd)
- [Testing](#testing)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)

## Overview

Govnogit is a modern, self-hosted Git repository management system that provides:

- **Multi-role user management** with comprehensive admin capabilities
- **Organization-based collaboration** with flexible team structures
- **Complete Git HTTP protocol support** for seamless integration
- **Responsive web interface** with file browsing and syntax highlighting
- **Comprehensive REST API** for automation and integration
- **Docker-first deployment** with production-ready configurations

### Project Structure

```
govnogit/
├── backend/                    # Go backend (Standard Go Project Layout)
│   ├── cmd/server/            # Main application entry point
│   ├── internal/              # Private application code
│   │   ├── config/           # Configuration management
│   │   ├── database/         # Database layer and migrations
│   │   ├── handlers/         # HTTP handlers (API & Web)
│   │   ├── middleware/       # HTTP middleware
│   │   ├── models/           # Data models and structures
│   │   └── services/         # Business logic services
│   ├── pkg/auth/             # Public authentication utilities
│   ├── static/               # Static web assets (CSS, JS)
│   ├── templates/            # HTML templates
│   ├── e2e-tests/           # End-to-end test suite
│   ├── scripts/             # Build and deployment scripts
│   └── volumes/             # Docker volume mounts
├── frontend/                   # Vue.js frontend (optional)
├── nginx/                     # Nginx configuration
├── .github/workflows/         # CI/CD pipelines
└── docs/                      # Additional documentation
```

## Features

### 🔐 Authentication & Security
- JWT-based authentication with refresh tokens
- Multi-role user system (root, admin, user)
- Rate limiting and brute force protection
- CSRF and XSS protection
- Audit logging for compliance

### 👥 User Management
- User registration and profile management
- Organization creation and membership
- Role-based access control (RBAC)
- Admin dashboard with analytics
- Bulk operations and user lifecycle management

### 📁 Repository Management
- Git repository creation and management
- File browsing with syntax highlighting hints
- Commit history and diff viewing
- Branch and tag management
- Repository transfer between users/organizations

### 🔄 Git Protocol Support
- Full Git HTTP protocol implementation
- Clone, fetch, and push operations
- Git authentication integration
- Large file handling
- Hook system support

### 🌐 Web Interface
- Responsive, modern UI design
- File browser with breadcrumb navigation
- Repository dashboard and statistics
- User and organization management
- Mobile-friendly interface

### 🐳 DevOps Ready
- Docker containerization
- Docker Compose orchestration
- CI/CD pipeline with GitHub Actions
- Automated testing and security scanning
- Production deployment scripts

## Quick Start

### Prerequisites
- Docker and Docker Compose
- Make (optional, for convenience commands)

### Development Setup

1. **Clone and setup**
   ```bash
   git clone <repository-url>
   cd govnogit
   make setup
   ```

2. **Access the application**
   - Web Interface: http://localhost:8080
   - API Endpoints: http://localhost:8080/api
   - Database: localhost:5432

### Production Setup

1. **Configure environment**
   ```bash
   cp .env.example .env
   # Edit .env with production settings
   ```

2. **Deploy with Docker**
   ```bash
   make prod-up
   ```

3. **Access**
   - Application: http://localhost (via Nginx proxy)

## Architecture

### Backend Components

#### Core Services
- **Authentication Service**: JWT management and user sessions
- **User Service**: User CRUD operations and profile management
- **Organization Service**: Team and collaboration management
- **Repository Service**: Git repository operations and metadata
- **Git Service**: Native Git command integration
- **Permission Service**: Role-based access control

#### Data Layer
- **PostgreSQL**: Primary database for application data
- **File System**: Git repository storage
- **Redis**: Optional caching layer

#### API Layer
- **REST API**: JSON API for programmatic access
- **Web Interface**: HTML templates with Go server-side rendering
- **Git HTTP**: Standard Git protocol endpoints

### Security Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Client        │    │   Nginx         │    │   Application   │
│   (Browser/Git) │◄──►│   (Proxy)       │◄──►│   (Go Backend)  │
└─────────────────┘    └─────────────────┘    └─────────────────┘
        │                       │                       │
        │              ┌─────────────────┐              │
        │              │   Rate Limit    │              │
        │              │   SSL/TLS       │              │
        │              │   CORS          │              │
        └──────────────┴─────────────────┘              │
                                                        │
                               ┌─────────────────┐      │
                               │   Database      │◄─────┘
                               │   (PostgreSQL)  │
                               └─────────────────┘
```

## Development

### Development Environment

#### Local Development
```bash
# Start development environment
make dev

# View logs
make dev-logs

# Run tests
make test

# Database operations
make db-shell       # Connect to database
make db-migrate     # Run migrations
make db-backup      # Create backup
```

#### Development with Docker
```bash
# Start with hot reload
docker-compose -f docker-compose.dev.yml up -d

# View service status
docker-compose ps

# View logs
docker-compose logs -f backend
```

### Code Organization

#### Backend Structure
```go
// Import structure
import (
    "github.com/rusik69/govnogit/internal/handlers"
    "github.com/rusik69/govnogit/internal/services"
    "github.com/rusik69/govnogit/internal/models"
    "github.com/rusik69/govnogit/pkg/auth"
)
```

#### Adding New Features
1. Create models in `internal/models/`
2. Implement services in `internal/services/`
3. Add handlers in `internal/handlers/`
4. Create tests alongside code
5. Update API documentation

### Testing Strategy

#### Test Types
- **Unit Tests**: Individual component testing (90%+ coverage goal)
- **Integration Tests**: API endpoint testing
- **End-to-End Tests**: Complete user workflows
- **Security Tests**: Vulnerability assessment
- **Performance Tests**: Load and stress testing

#### Running Tests
```bash
# All tests
make test

# Specific test types
make test-backend      # Backend unit tests
make test-integration  # API integration tests
make test-e2e          # End-to-end tests
make test-security     # Security tests

# With coverage
make test-coverage
```

## Production Deployment

### Docker Production Setup

#### Environment Configuration
```bash
# Required environment variables
DB_PASSWORD=your-secure-database-password
JWT_SECRET=your-cryptographically-secure-jwt-secret
REDIS_PASSWORD=your-redis-password

# Optional but recommended
GIN_MODE=release
LOG_LEVEL=info
MAX_UPLOAD_SIZE=100MB
SESSION_TIMEOUT=24h
```

#### Deployment Commands
```bash
# Production deployment
make prod-up

# With custom configuration
docker-compose -f docker-compose.prod.yml up -d

# Health check
make health-check
```

#### SSL/TLS Setup
```bash
# Generate certificates (example with Let's Encrypt)
certbot certonly --webroot -w /var/www/html -d your-domain.com

# Configure in .env
SSL_CERT_PATH=/path/to/cert.pem
SSL_KEY_PATH=/path/to/privkey.pem
```

### Scaling and Performance

#### Horizontal Scaling
```yaml
# docker-compose.yml
services:
  backend:
    deploy:
      replicas: 3
    # Load balancer configuration
```

#### Performance Optimization
- Database connection pooling
- Redis caching layer
- Nginx static file serving
- CDN integration for assets
- Database query optimization

### Monitoring and Observability

#### Health Checks
- `GET /health` - Application health
- `GET /health/db` - Database connectivity
- `GET /health/git` - Git operations
- Docker container health checks

#### Logging
- Structured JSON logging
- Error tracking and alerting
- Access logs with Nginx
- Audit logs for security events

## User Management

### User Roles and Permissions

#### Role Hierarchy
1. **Root User**: Complete system access and configuration
2. **Admin User**: User and organization management
3. **Regular User**: Personal repositories and organization participation

#### Organization Roles
- **Owner**: Full organization control
- **Admin**: Administrative access
- **Maintainer**: Repository and member management
- **Developer**: Repository contribution
- **Guest**: Read-only access

### Admin Dashboard Features

#### User Management
```bash
# Admin API examples
GET    /api/admin/users              # List users
POST   /api/admin/users              # Create user
PUT    /api/admin/users/:id          # Update user
DELETE /api/admin/users/:id          # Delete user
POST   /api/admin/users/bulk         # Bulk operations
```

#### Organization Management
```bash
# Organization API examples
GET    /api/admin/organizations      # List organizations
GET    /api/admin/organizations/:id  # Organization details
PUT    /api/admin/organizations/:id  # Update organization
DELETE /api/admin/organizations/:id  # Delete organization
```

#### System Analytics
- User registration trends
- Repository creation statistics
- Storage usage metrics
- Active user analytics
- Organization growth tracking

### Security Features

#### Authentication Security
- bcrypt password hashing
- JWT with secure secrets
- Session timeout management
- Failed login rate limiting
- Password complexity requirements

#### Authorization Security
- Role-based access control (RBAC)
- Resource-level permissions
- Organization membership validation
- API endpoint protection
- Git operation authentication

## API Reference

### Authentication Endpoints

#### User Authentication
```bash
# Login
POST /auth/login
{
  "username": "user",
  "password": "password"
}

# Register
POST /auth/register
{
  "username": "newuser",
  "email": "user@example.com",
  "password": "password",
  "full_name": "Full Name"
}

# Refresh Token
POST /auth/refresh
Authorization: Bearer <refresh-token>

# Logout
POST /auth/logout
Authorization: Bearer <access-token>
```

### Repository API

#### Repository Operations
```bash
# List repositories
GET /api/repositories
Authorization: Bearer <token>

# Create repository
POST /api/repositories
{
  "name": "my-repo",
  "description": "My repository",
  "owner_type": "user",
  "visibility": "public"
}

# Get repository details
GET /api/repositories/:id
Authorization: Bearer <token>

# Update repository
PUT /api/repositories/:id
{
  "description": "Updated description",
  "visibility": "private"
}

# Delete repository
DELETE /api/repositories/:id
Authorization: Bearer <token>
```

#### Repository Content
```bash
# Browse files
GET /api/repositories/:id/tree?ref=main&path=/src
Authorization: Bearer <token>

# Get file content
GET /api/repositories/:id/content?ref=main&path=README.md
Authorization: Bearer <token>

# Commit history
GET /api/repositories/:id/commits?ref=main&limit=20
Authorization: Bearer <token>

# Commit diff
GET /api/repositories/:id/commits/:commit/diff
Authorization: Bearer <token>
```

### Git HTTP Protocol

#### Standard Git Operations
```bash
# Git clone
git clone http://localhost:8080/git/user/repo.git

# With authentication
git clone http://username:token@localhost:8080/git/user/repo.git

# Git push
git push origin main

# Git fetch
git fetch origin
```

### Admin API

#### User Management
```bash
# List users (admin only)
GET /api/admin/users?role=user&status=active&limit=20
Authorization: Bearer <admin-token>

# Create user (admin only)
POST /api/admin/users
{
  "username": "newuser",
  "email": "user@example.com",
  "password": "password",
  "role": "user"
}

# Update user status
PATCH /api/admin/users/:id/status
{
  "status": "inactive"
}

# Bulk operations
POST /api/admin/users/bulk
{
  "action": "update_status",
  "user_ids": [1, 2, 3],
  "status": "inactive"
}
```

#### System Statistics
```bash
# System overview
GET /api/admin/statistics
Authorization: Bearer <admin-token>

# User analytics
GET /api/admin/analytics/users?period=30d
Authorization: Bearer <admin-token>

# Repository statistics
GET /api/admin/analytics/repositories?period=7d
Authorization: Bearer <admin-token>
```

## Docker & CI/CD

### Docker Configuration

#### Multi-Container Architecture
- **PostgreSQL**: Database with persistent volumes
- **Backend**: Go application container
- **Nginx**: Reverse proxy and load balancer
- **Redis**: Optional caching layer

#### Container Configuration
```yaml
# docker-compose.yml (simplified)
services:
  db:
    image: postgres:15-alpine
    volumes:
      - postgres_data:/var/lib/postgresql/data
    environment:
      POSTGRES_DB: govnogit
      POSTGRES_PASSWORD: ${DB_PASSWORD}

  backend:
    build: .
    ports:
      - "8080:8080"
    depends_on:
      - db
    environment:
      DB_HOST: db
      JWT_SECRET: ${JWT_SECRET}

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    depends_on:
      - backend
```

#### Development vs Production

##### Development Environment
```bash
# Hot reload, debug mode, port exposure
docker-compose -f docker-compose.dev.yml up -d
```

##### Production Environment
```bash
# Optimized, secured, proxied
docker-compose -f docker-compose.prod.yml up -d
```

### CI/CD Pipeline

#### GitHub Actions Workflow
1. **Code Quality**: Linting, formatting, security scanning
2. **Testing**: Unit tests, integration tests, e2e tests
3. **Build**: Docker image creation and caching
4. **Security**: Vulnerability scanning and SARIF reports
5. **Deployment**: Automated staging and production deployment

#### Quality Gates
- Minimum 80% code coverage
- All security scans pass
- All tests pass
- No high-severity vulnerabilities

#### Branch Strategy
- **main**: Production deployments
- **develop**: Integration branch
- **feature/***: Feature development

## Testing

### Testing Framework

#### Backend Testing (Go)
- **Unit Tests**: Go testing package + testify
- **Integration Tests**: Database and API testing
- **Performance Tests**: Benchmarking and profiling

```go
// Example unit test
func TestUserService_CreateUser(t *testing.T) {
    userService := NewUserService(mockDB)
    userData := &models.User{
        Username: "testuser",
        Email:    "test@example.com",
    }

    result, err := userService.CreateUser(userData)

    assert.NoError(t, err)
    assert.Equal(t, userData.Username, result.Username)
}
```

#### End-to-End Testing (Playwright)
- **Browser Automation**: Complete user workflows
- **API Testing**: HTTP endpoint validation
- **Security Testing**: Vulnerability assessment

```javascript
// Example E2E test
test('user can create repository', async ({ page }) => {
  await page.goto('/login');
  await page.fill('[name="username"]', 'testuser');
  await page.fill('[name="password"]', 'password');
  await page.click('button[type="submit"]');
  
  await page.goto('/repositories/new');
  await page.fill('[name="name"]', 'test-repo');
  await page.click('button[type="submit"]');
  
  expect(page.url()).toContain('/repositories/');
});
```

### Security Testing

#### Vulnerability Assessment
- SQL injection prevention
- XSS attack mitigation
- CSRF protection
- Authentication bypass testing
- Authorization escalation testing

#### Performance Testing
- Load testing with concurrent users
- Stress testing with resource limits
- Memory leak detection
- Database performance optimization

### Test Execution

```bash
# Complete test suite
make test-all

# Individual test types
make test-unit         # Unit tests
make test-integration  # Integration tests
make test-e2e          # End-to-end tests
make test-security     # Security tests
make test-performance  # Performance tests

# With coverage reporting
make test-coverage
```

## Troubleshooting

### Common Issues

#### Database Connection Issues
```bash
# Check database status
make dev-status
docker-compose logs db

# Reset database
make db-reset

# Manual connection test
docker-compose exec db psql -U postgres -d govnogit
```

#### Authentication Problems
```bash
# Check JWT configuration
echo $JWT_SECRET

# Verify token storage
# Browser DevTools > Application > Local Storage

# Test login endpoint
curl -X POST http://localhost:8080/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"user","password":"password"}'
```

#### Git Operation Issues
```bash
# Test Git HTTP endpoints
curl -X GET http://localhost:8080/git/user/repo.git/info/refs

# Check repository permissions
curl -X GET http://localhost:8080/api/repositories/1 \
  -H "Authorization: Bearer $TOKEN"

# Verify Git service
docker-compose exec backend which git
```

#### Performance Issues
```bash
# Check resource usage
docker stats

# Database performance
docker-compose exec db pg_stat_activity

# Application metrics
curl http://localhost:8080/health
```

### Debug Techniques

#### Application Debugging
```bash
# Enable debug mode
export GIN_MODE=debug
export LOG_LEVEL=debug

# View detailed logs
make dev-logs

# Database query logging
export DB_LOG_LEVEL=debug
```

#### Network Debugging
```bash
# Test connectivity
docker-compose exec backend ping db
docker-compose exec backend curl http://localhost:8080/health

# Check port bindings
docker-compose ps
lsof -i :8080
```

### Maintenance Tasks

#### Regular Maintenance
```bash
# Weekly tasks
make db-backup
docker system prune -f

# Monthly tasks
go mod tidy
docker-compose pull
docker-compose build --no-cache

# Security updates
make security-scan
make update-dependencies
```

## Contributing

### Development Process

1. **Fork and clone** the repository
2. **Create feature branch**: `git checkout -b feature/amazing-feature`
3. **Make changes** following code standards
4. **Add tests** for new functionality
5. **Run quality checks**: `make test lint`
6. **Commit changes**: `git commit -am 'Add amazing feature'`
7. **Push branch**: `git push origin feature/amazing-feature`
8. **Submit pull request**

### Code Standards

#### Go Code Style
- Follow standard Go conventions
- Use `gofmt` and `golangci-lint`
- Write comprehensive tests
- Document public APIs

#### Commit Messages
```
type(scope): brief description

Detailed explanation of changes made and why.

Closes #123
```

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`

### Development Environment Setup

```bash
# Complete development setup
make dev-setup

# Install development tools
make install-dev-tools

# Pre-commit hooks
make install-hooks
```

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

- **Documentation**: Check this README and inline code comments
- **Issues**: GitHub Issues for bug reports and feature requests
- **Discussions**: GitHub Discussions for questions and community support
- **Security**: Security issues should be reported privately