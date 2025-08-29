# Architecture Documentation

## Overview

The Govnogit backend is built using a layered architecture following Go best practices and the Standard Go Project Layout.

## Architecture Layers

```
┌─────────────────────────────────────────────────────────────┐
│                    HTTP Layer (Handlers)                    │
├─────────────────────────────────────────────────────────────┤
│                   Middleware Layer                          │
├─────────────────────────────────────────────────────────────┤
│                   Service Layer                             │
├─────────────────────────────────────────────────────────────┤
│                   Model Layer                               │
├─────────────────────────────────────────────────────────────┤
│                   Database Layer                            │
└─────────────────────────────────────────────────────────────┘
```

### HTTP Layer (`internal/handlers`)
- **Responsibility**: Handle HTTP requests and responses
- **Components**: REST API handlers, Git HTTP protocol handlers, Web handlers
- **Dependencies**: Service layer, Middleware layer

### Middleware Layer (`internal/middleware`)
- **Responsibility**: Cross-cutting concerns (authentication, logging, CORS)
- **Components**: JWT authentication, Git authentication, request logging
- **Dependencies**: Auth utilities, Database layer

### Service Layer (`internal/services`)
- **Responsibility**: Business logic and orchestration
- **Components**: Git operations, Repository management, User management
- **Dependencies**: Model layer, External Git commands

### Model Layer (`internal/models`)
- **Responsibility**: Data structures and domain models
- **Components**: User model, Repository model, Data validation
- **Dependencies**: None (pure data structures)

### Database Layer (`internal/database`)
- **Responsibility**: Data persistence and migrations
- **Components**: Connection management, Migrations, Query utilities
- **Dependencies**: Database drivers (PostgreSQL, SQLite)

## Package Dependencies

```
cmd/server
├── internal/config
├── internal/handlers
│   ├── internal/middleware
│   ├── internal/services
│   ├── internal/models
│   └── pkg/auth
├── internal/database
└── pkg/auth
    └── internal/models
```

## Design Principles

### 1. Dependency Inversion
- Higher-level modules don't depend on lower-level modules
- Both depend on abstractions (interfaces)

### 2. Single Responsibility
- Each package has a single, well-defined responsibility
- Clear separation of concerns

### 3. Interface Segregation
- Small, focused interfaces
- Clients depend only on methods they use

### 4. Encapsulation
- Internal packages hide implementation details
- Public APIs are minimal and well-defined

## Data Flow

### 1. HTTP Request Flow
```
HTTP Request → Middleware → Handler → Service → Model → Database
```

### 2. Git Protocol Flow
```
Git Client → Git HTTP Handler → Git Auth Middleware → Git Service → File System
```

### 3. Authentication Flow
```
Login Request → Auth Handler → User Service → Database → JWT Token
Protected Request → Auth Middleware → JWT Validation → Handler
```

## Configuration Management

Configuration is centralized in the `internal/config` package:
- Environment variable parsing
- Default value handling
- Type-safe configuration access

## Error Handling

- Structured error responses
- Error wrapping for context
- Centralized error logging
- HTTP status code mapping

## Security Considerations

### Authentication
- JWT-based authentication
- Secure password hashing (bcrypt)
- Token expiration and refresh

### Authorization
- Role-based access control
- Repository ownership validation
- Git operation permissions

### Input Validation
- Request payload validation
- SQL injection prevention
- Path traversal protection

## Testing Strategy

### Unit Tests
- Test individual functions and methods
- Mock external dependencies
- Focus on business logic

### Integration Tests
- Test component interactions
- Use test database
- Validate API contracts

### End-to-End Tests
- Test complete user workflows
- Use Docker containers
- Validate system behavior

## Performance Considerations

### Database
- Connection pooling
- Query optimization
- Index usage

### Caching
- In-memory caching for frequently accessed data
- Redis for distributed caching (future)

### Git Operations
- Efficient Git command execution
- Streaming for large repositories
- Background processing for heavy operations

## Monitoring and Observability

### Logging
- Structured logging (JSON format)
- Request/response logging
- Error tracking

### Metrics
- HTTP request metrics
- Database query metrics
- Git operation metrics

### Health Checks
- Application health endpoint
- Database connectivity check
- Dependency health validation