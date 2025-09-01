# GitHub Actions Workflows

This project uses simplified GitHub Actions workflows for CI/CD.

## Workflows

### 🔄 CI/CD (`ci.yml`)
**Triggers:** Push to `main`/`develop`, PRs to `main`

**Jobs:**
- **test-and-build**: Installs dependencies, runs linting, tests (backend & frontend), builds, and runs integration tests
- **security**: Runs security scans (only on PRs)
- **release**: Builds and pushes Docker images to registry (only on main branch)

**Key features:**
- Uses project Makefile commands (`make install`, `make lint`, `make test`, etc.)
- PostgreSQL service for testing
- Docker layer caching for faster builds
- Coverage reporting to Codecov

### 🚀 Deploy (`deploy.yml`)
**Triggers:** Manual dispatch

**Features:**
- Choose deployment environment (staging/production)
- Pulls latest images from registry
- Uses Makefile deployment commands
- Runs health checks after deployment

## What was simplified?

**Before:** 3 complex workflows with 600+ lines total
- Separate build, CI, and backend CI workflows
- Complex matrix builds for multiple Go/Node versions
- Duplicate job definitions
- Complex deployment pipelines
- Performance tests, vulnerability scans, etc.

**After:** 2 focused workflows with 170 lines total
- Single main CI/CD workflow
- Simple manual deployment workflow
- Consolidated jobs that run efficiently
- Focus on essential testing and deployment

## Benefits

✅ **Faster CI runs** - Single job instead of 8+ parallel jobs
✅ **Easier maintenance** - One place to update dependencies/versions
✅ **Lower resource usage** - No redundant builds or tests
✅ **Simpler debugging** - Fewer jobs to troubleshoot
✅ **Uses existing Makefile** - Leverages project build tools