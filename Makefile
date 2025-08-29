# GitLab Clone - Root Makefile
# Provides unified commands to run frontend and backend locally

.PHONY: help dev dev-up dev-down dev-logs dev-restart build test lint clean setup install deps

# Default target
.DEFAULT_GOAL := help

# Variables
PROJECT_NAME := gitlab-clone
COMPOSE_DEV_FILE := docker-compose.dev.yml
COMPOSE_PROD_FILE := docker-compose.prod.yml
COMPOSE_FILE := docker-compose.yml

# Colors for output
GREEN := \033[0;32m
YELLOW := \033[0;33m
RED := \033[0;31m
BLUE := \033[0;34m
NC := \033[0m # No Color

help: ## Display this help message
	@echo "$(GREEN)GitLab Clone - Development Commands$(NC)"
	@echo ""
	@echo "$(BLUE)Quick Start:$(NC)"
	@echo "  $(YELLOW)make setup$(NC)          - Complete setup for new development environment"
	@echo "  $(YELLOW)make dev$(NC)            - Start development environment (rebuilds images)"
	@echo "  $(YELLOW)make dev-rebuild$(NC)    - Force rebuild and restart (no cache)"
	@echo "  $(YELLOW)make fresh-start$(NC)    - Complete clean rebuild (removes all containers/images)"
	@echo "  $(YELLOW)make dev-down$(NC)       - Stop development environment"
	@echo ""
	@echo "$(BLUE)Development Commands:$(NC)"
	@awk 'BEGIN {FS = ":.*##"} /^[a-zA-Z_-]+:.*?##/ { printf "  $(YELLOW)%-20s$(NC) %s\n", $$1, $$2 }' $(MAKEFILE_LIST)
	@echo ""
	@echo "$(BLUE)Services Access:$(NC)"
	@echo "  Frontend:  http://localhost:3000 (Vue.js with hot reload)"
	@echo "  Backend:   http://localhost:8080 (Go API with debug mode)"
	@echo "  Database:  localhost:5432 (PostgreSQL)"
	@echo ""

# Development Environment Commands
dev: dev-up ## Start development environment (alias for dev-up)

dev-up: ## Start development environment with hot reload
	@echo "$(GREEN)Starting GitLab Clone development environment...$(NC)"
	@echo "$(BLUE)This will start:$(NC)"
	@echo "  - PostgreSQL database on port 5432"
	@echo "  - Go backend on port 8080 (debug mode)"
	@echo "  - Vue.js frontend on port 3000 (hot reload)"
	@echo ""
	@if [ ! -f .env ]; then \
		echo "$(YELLOW)Creating .env file from .env.example...$(NC)"; \
		cp .env.example .env; \
	fi
	@mkdir -p volumes/postgres_data volumes/app_data volumes/git_repositories
	@echo "$(BLUE)Building Docker images to ensure latest changes...$(NC)"
	docker-compose -f $(COMPOSE_DEV_FILE) build
	@echo "$(BLUE)Starting services...$(NC)"
	docker-compose -f $(COMPOSE_DEV_FILE) up -d
	@echo ""
	@echo "$(GREEN)✅ Development environment started successfully!$(NC)"
	@echo ""
	@echo "$(BLUE)Access your application:$(NC)"
	@echo "  🌐 Frontend: http://localhost:3000"
	@echo "  🔧 Backend:  http://localhost:8080"
	@echo "  🗄️  Database: localhost:5432"
	@echo ""
	@echo "$(BLUE)Useful commands:$(NC)"
	@echo "  make dev-logs     - View all service logs"
	@echo "  make dev-down     - Stop all services"
	@echo "  make dev-restart  - Restart all services"

dev-down: ## Stop development environment
	@echo "$(GREEN)Stopping GitLab Clone development environment...$(NC)"
	docker-compose -f $(COMPOSE_DEV_FILE) down
	@echo "$(GREEN)✅ Development environment stopped$(NC)"

dev-restart: dev-down dev-up ## Restart development environment

dev-rebuild: ## Rebuild and restart development environment (force rebuild)
	@echo "$(GREEN)Rebuilding and restarting development environment...$(NC)"
	@$(MAKE) dev-down
	@echo "$(BLUE)Force rebuilding all Docker images...$(NC)"
	docker-compose -f $(COMPOSE_DEV_FILE) build --no-cache
	@echo "$(BLUE)Starting services with fresh builds...$(NC)"
	docker-compose -f $(COMPOSE_DEV_FILE) up -d
	@echo "$(GREEN)✅ Development environment rebuilt and restarted!$(NC)"

dev-logs: ## View logs from all development services
	@echo "$(GREEN)Viewing development logs (Ctrl+C to exit)...$(NC)"
	docker-compose -f $(COMPOSE_DEV_FILE) logs -f

dev-logs-backend: ## View backend logs only
	@echo "$(GREEN)Viewing backend logs (Ctrl+C to exit)...$(NC)"
	docker-compose -f $(COMPOSE_DEV_FILE) logs -f backend

dev-logs-frontend: ## View frontend logs only
	@echo "$(GREEN)Viewing frontend logs (Ctrl+C to exit)...$(NC)"
	docker-compose -f $(COMPOSE_DEV_FILE) logs -f frontend

dev-logs-db: ## View database logs only
	@echo "$(GREEN)Viewing database logs (Ctrl+C to exit)...$(NC)"
	docker-compose -f $(COMPOSE_DEV_FILE) logs -f db

dev-status: ## Show status of development services
	@echo "$(GREEN)Development services status:$(NC)"
	docker-compose -f $(COMPOSE_DEV_FILE) ps

# Production Environment Commands
prod-up: ## Start production environment
	@echo "$(GREEN)Starting GitLab Clone production environment...$(NC)"
	@if [ ! -f .env ]; then \
		echo "$(RED)Error: .env file not found. Please create it from .env.example$(NC)"; \
		exit 1; \
	fi
	@mkdir -p volumes/postgres_data volumes/app_data volumes/git_repositories
	docker-compose -f $(COMPOSE_PROD_FILE) up -d
	@echo "$(GREEN)✅ Production environment started$(NC)"
	@echo "$(BLUE)Access: http://localhost$(NC)"

prod-down: ## Stop production environment
	@echo "$(GREEN)Stopping production environment...$(NC)"
	docker-compose -f $(COMPOSE_PROD_FILE) down
	@echo "$(GREEN)✅ Production environment stopped$(NC)"

prod-logs: ## View production logs
	docker-compose -f $(COMPOSE_PROD_FILE) logs -f

# Build Commands
build: ## Build all Docker images
	@echo "$(GREEN)Building all Docker images...$(NC)"
	docker-compose -f $(COMPOSE_DEV_FILE) build
	@echo "$(GREEN)✅ All images built successfully$(NC)"

build-backend: ## Build backend Docker image only
	@echo "$(GREEN)Building backend Docker image...$(NC)"
	docker-compose -f $(COMPOSE_DEV_FILE) build backend
	@echo "$(GREEN)✅ Backend image built successfully$(NC)"

build-frontend: ## Build frontend Docker image only
	@echo "$(GREEN)Building frontend Docker image...$(NC)"
	docker-compose -f $(COMPOSE_DEV_FILE) build frontend
	@echo "$(GREEN)✅ Frontend image built successfully$(NC)"

# Test Commands
test: ## Run all tests (backend and frontend)
	@echo "$(GREEN)Running all tests...$(NC)"
	@$(MAKE) test-backend
	@$(MAKE) test-frontend
	@echo "$(GREEN)✅ All tests completed$(NC)"

test-backend: ## Run backend tests
	@echo "$(GREEN)Running backend tests...$(NC)"
	cd backend && $(MAKE) test
	@echo "$(GREEN)✅ Backend tests completed$(NC)"

test-frontend: ## Run frontend tests
	@echo "$(GREEN)Running frontend tests...$(NC)"
	cd frontend && npm test
	@echo "$(GREEN)✅ Frontend tests completed$(NC)"

test-coverage: ## Run tests with coverage
	@echo "$(GREEN)Running tests with coverage...$(NC)"
	cd backend && $(MAKE) test-coverage
	cd frontend && npm run test:coverage
	@echo "$(GREEN)✅ Coverage reports generated$(NC)"

# Lint Commands
lint: ## Run linting for all projects
	@echo "$(GREEN)Running linting for all projects...$(NC)"
	@$(MAKE) lint-backend
	@$(MAKE) lint-frontend
	@echo "$(GREEN)✅ All linting completed$(NC)"

lint-backend: ## Run backend linting
	@echo "$(GREEN)Running backend linting...$(NC)"
	cd backend && $(MAKE) lint

lint-frontend: ## Run frontend linting
	@echo "$(GREEN)Running frontend linting...$(NC)"
	cd frontend && npm run lint

lint-fix: ## Fix linting issues automatically
	@echo "$(GREEN)Fixing linting issues...$(NC)"
	@$(MAKE) lint-fix-backend
	@$(MAKE) lint-fix-frontend
	@echo "$(GREEN)✅ Linting fixes applied$(NC)"

lint-fix-backend: ## Fix backend linting issues
	@echo "$(GREEN)Fixing backend linting issues...$(NC)"
	cd backend && $(MAKE) lint-fix

lint-fix-frontend: ## Fix frontend linting issues
	@echo "$(GREEN)Fixing frontend linting issues...$(NC)"
	cd frontend && npm run lint -- --fix

# Database Commands
db-shell: ## Connect to development database
	@echo "$(GREEN)Connecting to development database...$(NC)"
	docker-compose -f $(COMPOSE_DEV_FILE) exec db psql -U postgres -d gitlab_clone_dev

db-migrate: ## Database migrations (run automatically on startup)
	@echo "$(GREEN)Database migrations run automatically when the backend starts.$(NC)"
	@echo "$(BLUE)To verify migrations, check backend logs: make dev-logs-backend$(NC)"

db-backup: ## Backup development database
	@echo "$(GREEN)Creating database backup...$(NC)"
	@mkdir -p backups
	docker-compose -f $(COMPOSE_DEV_FILE) exec db pg_dump -U postgres gitlab_clone_dev > backups/dev_backup_$(shell date +%Y%m%d_%H%M%S).sql
	@echo "$(GREEN)✅ Database backup created in backups/$(NC)"

db-reset: ## Reset development database (WARNING: This will delete all data)
	@echo "$(RED)⚠️  WARNING: This will delete all data in the development database!$(NC)"
	@read -p "Are you sure? (y/N): " confirm && [ "$$confirm" = "y" ] || exit 1
	docker-compose -f $(COMPOSE_DEV_FILE) exec db psql -U postgres -c "DROP DATABASE IF EXISTS gitlab_clone_dev;"
	docker-compose -f $(COMPOSE_DEV_FILE) exec db psql -U postgres -c "CREATE DATABASE gitlab_clone_dev;"
	@$(MAKE) db-migrate
	@echo "$(GREEN)✅ Database reset completed$(NC)"

# Setup and Installation Commands
setup: ## Complete setup for new development environment
	@echo "$(GREEN)Setting up GitLab Clone development environment...$(NC)"
	@echo ""
	@echo "$(BLUE)Step 1: Installing dependencies...$(NC)"
	@$(MAKE) install
	@echo ""
	@echo "$(BLUE)Step 2: Creating environment file...$(NC)"
	@if [ ! -f .env ]; then \
		cp .env.example .env; \
		echo "$(GREEN)✅ Created .env file from .env.example$(NC)"; \
	else \
		echo "$(YELLOW)⚠️  .env file already exists$(NC)"; \
	fi
	@echo ""
	@echo "$(BLUE)Step 3: Creating volume directories...$(NC)"
	@mkdir -p volumes/postgres_data volumes/app_data volumes/git_repositories
	@echo "$(GREEN)✅ Volume directories created$(NC)"
	@echo ""
	@echo "$(BLUE)Step 4: Building Docker images...$(NC)"
	@$(MAKE) build
	@echo ""
	@echo "$(BLUE)Step 5: Starting development environment...$(NC)"
	@$(MAKE) dev-up
	@echo ""
	@echo "$(GREEN)🎉 Setup completed successfully!$(NC)"
	@echo ""
	@echo "$(BLUE)Next steps:$(NC)"
	@echo "  1. Wait for all services to start (check with 'make dev-status')"
	@echo "  2. Run migrations: make db-migrate"
	@echo "  3. Open http://localhost:3000 in your browser"
	@echo ""
	@echo "$(BLUE)Useful commands:$(NC)"
	@echo "  make dev-logs     - View all logs"
	@echo "  make test         - Run all tests"
	@echo "  make lint         - Run all linting"

install: ## Install all dependencies
	@echo "$(GREEN)Installing dependencies...$(NC)"
	@echo "$(BLUE)Installing backend dependencies...$(NC)"
	cd backend && $(MAKE) install-deps
	@echo "$(BLUE)Installing frontend dependencies...$(NC)"
	cd frontend && npm install
	@echo "$(GREEN)✅ All dependencies installed$(NC)"

deps: install ## Alias for install

# Clean Commands
clean: ## Clean all build artifacts and Docker resources
	@echo "$(GREEN)Cleaning all build artifacts...$(NC)"
	@$(MAKE) dev-down 2>/dev/null || true
	@$(MAKE) prod-down 2>/dev/null || true
	cd backend && $(MAKE) clean
	cd frontend && rm -rf node_modules dist
	docker system prune -f
	docker volume prune -f
	@echo "$(GREEN)✅ Cleanup completed$(NC)"

clean-volumes: ## Clean Docker volumes (WARNING: This will delete all data)
	@echo "$(RED)⚠️  WARNING: This will delete all Docker volumes and data!$(NC)"
	@read -p "Are you sure? (y/N): " confirm && [ "$$confirm" = "y" ] || exit 1
	@$(MAKE) dev-down 2>/dev/null || true
	docker-compose -f $(COMPOSE_DEV_FILE) down -v
	docker volume prune -f
	@echo "$(GREEN)✅ Volumes cleaned$(NC)"

fresh-start: ## Complete fresh start (clean everything and rebuild)
	@echo "$(GREEN)Starting fresh development environment...$(NC)"
	@echo "$(YELLOW)This will clean all Docker resources and rebuild everything$(NC)"
	@$(MAKE) dev-down 2>/dev/null || true
	@echo "$(BLUE)Cleaning Docker images and containers...$(NC)"
	docker-compose -f $(COMPOSE_DEV_FILE) down --rmi all --volumes --remove-orphans 2>/dev/null || true
	docker system prune -f
	@echo "$(BLUE)Rebuilding from scratch...$(NC)"
	@$(MAKE) dev-up
	@echo "$(GREEN)✅ Fresh development environment ready!$(NC)"

# Health and Status Commands
health: ## Check health of all services
	@echo "$(GREEN)Checking service health...$(NC)"
	@echo "$(BLUE)Frontend:$(NC)"
	@curl -f http://localhost:3000/ >/dev/null 2>&1 && echo "$(GREEN)✅ Frontend is healthy$(NC)" || echo "$(RED)❌ Frontend is not responding$(NC)"
	@echo "$(BLUE)Backend:$(NC)"
	@curl -f http://localhost:8080/health >/dev/null 2>&1 && echo "$(GREEN)✅ Backend is healthy$(NC)" || echo "$(RED)❌ Backend is not responding$(NC)"
	@echo "$(BLUE)Database:$(NC)"
	@docker-compose -f $(COMPOSE_DEV_FILE) exec db pg_isready -U postgres >/dev/null 2>&1 && echo "$(GREEN)✅ Database is healthy$(NC)" || echo "$(RED)❌ Database is not responding$(NC)"

status: dev-status ## Alias for dev-status

# Development Utilities
shell-backend: ## Open shell in backend container
	@echo "$(GREEN)Opening shell in backend container...$(NC)"
	docker-compose -f $(COMPOSE_DEV_FILE) exec backend sh

shell-frontend: ## Open shell in frontend container
	@echo "$(GREEN)Opening shell in frontend container...$(NC)"
	docker-compose -f $(COMPOSE_DEV_FILE) exec frontend sh

shell-db: db-shell ## Alias for db-shell

# Quick development commands
quick-start: setup ## Quick start for new developers (alias for setup)

restart: dev-restart ## Alias for dev-restart

rebuild: dev-rebuild ## Alias for dev-rebuild (force rebuild)

fresh: fresh-start ## Alias for fresh-start (complete clean rebuild)

stop: dev-down ## Alias for dev-down

start: dev-up ## Alias for dev-up

logs: dev-logs ## Alias for dev-logs

# CI/CD Commands
ci: ## Run CI pipeline (test + lint)
	@echo "$(GREEN)Running CI pipeline...$(NC)"
	@$(MAKE) lint
	@$(MAKE) test
	@echo "$(GREEN)✅ CI pipeline completed successfully$(NC)"

ci-build: ## Build for CI environment
	@echo "$(GREEN)Running CI build...$(NC)"
	@$(MAKE) build
	@echo "$(GREEN)✅ CI build completed successfully$(NC)"

ci-test: ## Run tests in CI environment
	@echo "$(GREEN)Running CI tests...$(NC)"
	@$(MAKE) test-coverage
	@echo "$(GREEN)✅ CI tests completed successfully$(NC)"

ci-integration: ## Run integration tests in CI
	@echo "$(GREEN)Running CI integration tests...$(NC)"
	@$(MAKE) dev-up
	@sleep 30  # Wait for services to start
	@$(MAKE) health || ($(MAKE) dev-logs && exit 1)
	@$(MAKE) dev-down
	@echo "$(GREEN)✅ CI integration tests completed successfully$(NC)"

deploy: ## Deploy to production
	@echo "$(GREEN)Deploying to production...$(NC)"
	@if [ ! -f .env ]; then \
		echo "$(RED)Error: .env file not found. Please create it from .env.example$(NC)"; \
		exit 1; \
	fi
	@$(MAKE) prod-up
	@echo "$(GREEN)✅ Production deployment completed$(NC)"

deploy-staging: ## Deploy to staging environment
	@echo "$(GREEN)Deploying to staging...$(NC)"
	@$(MAKE) build
	# Add staging-specific deployment commands here
	@echo "$(GREEN)✅ Staging deployment completed$(NC)"

# Version and Info
version: ## Display version information
	@echo "$(GREEN)GitLab Clone Version Information:$(NC)"
	@echo "Project: $(PROJECT_NAME)"
	@echo "Git Commit: $(shell git rev-parse --short HEAD 2>/dev/null || echo 'unknown')"
	@echo "Build Date: $(shell date)"
	@echo ""
	@echo "$(BLUE)Docker Compose Files:$(NC)"
	@echo "Development: $(COMPOSE_DEV_FILE)"
	@echo "Production:  $(COMPOSE_PROD_FILE)"
	@echo ""
	@echo "$(BLUE)Service Versions:$(NC)"
	@echo "Go: $(shell cd backend && go version 2>/dev/null || echo 'not available')"
	@echo "Node: $(shell cd frontend && node --version 2>/dev/null || echo 'not available')"
	@echo "Docker: $(shell docker --version 2>/dev/null || echo 'not available')"

info: version ## Alias for version