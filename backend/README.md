# Govnogit Backend

This is the backend service for the Govnogit project, built with Go and following the [Standard Go Project Layout](https://github.com/golang-standards/project-layout).

> **📖 For complete documentation**, see the main [README.md](../README.md) in the project root.

## Quick Start

### Development
```bash
# Start development environment
make dev

# Run tests
make test

# Build application
make build
```

### Docker
```bash
# Build and start with Docker Compose
make docker-compose-up

# View logs
make docker-compose-logs-backend
```

## Project Structure

```
backend/
├── cmd/server/          # Main application entry point
├── internal/            # Private application code
│   ├── database/        # Database layer and migrations
│   ├── handlers/        # HTTP handlers (API & Web)
│   ├── middleware/      # HTTP middleware
│   ├── models/          # Data models and structures
│   └── services/        # Business logic services
├── pkg/auth/            # Public authentication utilities
├── static/              # Static web assets (CSS, JS)
├── templates/           # HTML templates
├── e2e-tests/           # End-to-end test suite
└── scripts/             # Build and deployment scripts
```

## Key Features

- **REST API**: Complete JSON API for Git repository management
- **Web Interface**: Server-side rendered HTML interface
- **Git HTTP Protocol**: Full Git clone/push/pull support
- **User Management**: Multi-role authentication and authorization
- **Organization Support**: Team collaboration features
- **Docker Ready**: Production-ready containerization

## Available Make Commands

### Development
```bash
make dev                 # Start development environment
make dev-logs           # View development logs
make dev-restart        # Restart development services
make health             # Check service health
```

### Testing
```bash
make test               # Run all tests
make test-coverage      # Generate coverage reports
make test-e2e           # Run end-to-end tests
make lint               # Run linting
```

### Database
```bash
make db-shell           # Connect to database shell
make db-migrate         # Run database migrations
make db-backup          # Create database backup
make db-reset           # Reset database (⚠️ destructive)
```

### Docker Operations
```bash
make docker-build       # Build Docker image
make docker-compose-up  # Start all services
make docker-compose-down # Stop all services
```

## API Endpoints

### Core Endpoints
- `GET /health` - Health check
- `GET /` - Web interface
- `POST /auth/login` - Authentication
- `GET /api/repositories` - Repository listing
- `GET /git/:owner/:repo.git/*` - Git HTTP protocol

### Admin Endpoints
- `GET /api/admin/users` - User management
- `GET /api/admin/statistics` - System analytics
- `POST /api/admin/users/bulk` - Bulk operations

## Module Structure

```go
// Import structure
import (
    "github.com/rusik69/govnogit/internal/handlers"
    "github.com/rusik69/govnogit/internal/services"
    "github.com/rusik69/govnogit/internal/models"
    "github.com/rusik69/govnogit/pkg/auth"
)
```

## Configuration

Key environment variables:

```bash
# Database
DB_DRIVER=postgres
DB_HOST=localhost
DB_PASSWORD=your-password
DB_NAME=govnogit

# Authentication
JWT_SECRET=your-secret-key

# Server
GIN_MODE=debug
PORT=8080
```

See `.env.example` for all available options.

## Testing

The backend includes comprehensive testing:

- **Unit Tests**: `*_test.go` files alongside source code
- **Integration Tests**: API endpoint testing
- **E2E Tests**: Complete user workflow testing in `e2e-tests/`

## Development Guidelines

1. **Standard Go Layout**: Follow established project structure
2. **Testing**: Maintain high test coverage (90%+ goal)
3. **Error Handling**: Use proper error handling patterns
4. **Documentation**: Document all public APIs
5. **Security**: Follow security best practices

## Contributing

1. Fork the repository
2. Create a feature branch
3. Write tests for new functionality
4. Run `make test lint` before submitting
5. Submit a pull request

For detailed information on architecture, deployment, user management, and more, see the main [project documentation](../README.md).