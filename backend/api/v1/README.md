# API v1

This directory contains API specifications and documentation for version 1 of the Govnogit API.

## Structure

- `openapi.yaml` - OpenAPI 3.0 specification
- `schemas/` - JSON schemas for request/response models
- `examples/` - Example requests and responses

## API Endpoints

### Authentication
- `POST /auth/register` - Register a new user
- `POST /auth/login` - Login user

### Repositories
- `GET /api/repositories` - List user repositories
- `POST /api/repositories` - Create new repository
- `GET /api/repositories/{id}` - Get repository details
- `DELETE /api/repositories/{id}` - Delete repository

### Git Operations
- `GET /git/{owner}/{repo}/info/refs` - Git info/refs
- `POST /git/{owner}/{repo}/git-upload-pack` - Git upload-pack
- `POST /git/{owner}/{repo}/git-receive-pack` - Git receive-pack

### Repository Browsing
- `GET /api/repositories/{id}/tree` - Get file tree
- `GET /api/repositories/{id}/content` - Get file content
- `GET /api/repositories/{id}/commits` - Get commit history
- `GET /api/repositories/{id}/commits/{commit}` - Get commit details