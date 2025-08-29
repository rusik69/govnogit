# Govnogit - Makefile
# Provides build, test, lint, and deployment targets

.PHONY: help build test test-verbose test-coverage lint fmt vet clean run dev docker docker-build docker-run docker-compose-up docker-compose-down deploy install-deps install-linter migrate e2e-tests

# Default target
.DEFAULT_GOAL := help

# Variables
APP_NAME := govnogit
BINARY_NAME := govnogit
BUILD_DIR := build
GO_FILES := $(shell find . -name '*.go' -not -path './vendor/*' -not -path './e2e-tests/*')
DOCKER_IMAGE := $(APP_NAME):latest
DOCKER_COMPOSE_FILE := docker-compose.yml
MIGRATION_DIR := ./database/migrations

# Colors for output
GREEN := \033[0;32m
YELLOW := \033[0;33m
RED := \033[0;31m
NC := \033[0m # No Color

help: ## Display this help message
	@echo "$(GREEN)Govnogit - Available Commands:$(NC)"
	@echo ""
	@awk 'BEGIN {FS = ":.*##"} /^[a-zA-Z_-]+:.*?##/ { printf "  $(YELLOW)%-20s$(NC) %s\n", $$1, $$2 }' $(MAKEFILE_LIST)
	@echo ""
	@echo "$(GREEN)Docker Commands:$(NC)"
	@echo "  $(YELLOW)docker-build$(NC)        Build Docker image"
	@echo "  $(YELLOW)docker-run$(NC)          Run Docker container"
	@echo "  $(YELLOW)docker-compose-up$(NC)   Start all services with docker-compose"
	@echo "  $(YELLOW)docker-compose-down$(NC) Stop all services"
	@echo ""
	@echo "$(GREEN)Development Commands:$(NC)"
	@echo "  $(YELLOW)dev-show-password$(NC)   Show root user credentials for development"
	@echo ""

install-deps: ## Install Go dependencies
	@echo "$(GREEN)Installing Go dependencies...$(NC)"
	go mod download
	go mod tidy

install-linter: ## Install golangci-lint
	@echo "$(GREEN)Installing golangci-lint...$(NC)"
	@which golangci-lint > /dev/null || curl -sSfL https://raw.githubusercontent.com/golangci/golangci-lint/master/install.sh | sh -s -- -b $(go env GOPATH)/bin v1.54.2

build: install-deps ## Build the application
	@echo "$(GREEN)Building $(APP_NAME)...$(NC)"
	mkdir -p $(BUILD_DIR)
	go build -o $(BUILD_DIR)/$(BINARY_NAME) ./cmd/server
	@echo "$(GREEN)Build completed: $(BUILD_DIR)/$(BINARY_NAME)$(NC)"

fmt: ## Format Go code
	@echo "$(GREEN)Formatting Go code...$(NC)"
	go fmt ./...

vet: ## Run go vet
	@echo "$(GREEN)Running go vet...$(NC)"
	go vet ./...

lint: install-linter fmt vet ## Run all linting checks
	@echo "$(GREEN)Running golangci-lint...$(NC)"
	golangci-lint run --timeout=5m
	@echo "$(GREEN)Linting completed successfully!$(NC)"

lint-fix: install-linter fmt vet ## Fix linting issues automatically
	@echo "$(GREEN)Running golangci-lint with auto-fix...$(NC)"
	golangci-lint run --no-config --fix --timeout=5m --issues-exit-code=0
	@echo "$(GREEN)Linting fixes applied successfully!$(NC)"

test: ## Run all tests
	@echo "$(GREEN)Running tests...$(NC)"
	go test ./...

test-verbose: ## Run tests with verbose output
	@echo "$(GREEN)Running tests (verbose)...$(NC)"
	go test -v ./...

test-coverage: ## Run tests with coverage report
	@echo "$(GREEN)Running tests with coverage...$(NC)"
	go test -coverprofile=coverage.out ./...
	go tool cover -html=coverage.out -o coverage.html
	@echo "$(GREEN)Coverage report generated: coverage.html$(NC)"

e2e-tests: ## Run end-to-end tests
	@echo "$(GREEN)Running end-to-end tests...$(NC)"
	cd e2e-tests && npm install && npm test

clean: ## Clean build artifacts
	@echo "$(GREEN)Cleaning build artifacts...$(NC)"
	rm -rf $(BUILD_DIR)
	rm -f coverage.out coverage.html
	rm -rf dist/
	docker system prune -f
	@echo "$(GREEN)Clean completed$(NC)"

run: build ## Build and run the application
	@echo "$(GREEN)Starting $(APP_NAME)...$(NC)"
	./$(BUILD_DIR)/$(BINARY_NAME)

dev: ## Run in development mode with live reload
	@echo "$(GREEN)Starting development server...$(NC)"
	@which air > /dev/null || (echo "$(RED)Installing air for live reload...$(NC)" && go install github.com/cosmtrek/air@latest)
	air

migrate: ## Run database migrations
	@echo "$(GREEN)Running database migrations...$(NC)"
	go run . -migrate
	@echo "$(GREEN)Migrations completed$(NC)"

# Docker targets
docker-build: ## Build Docker images (backend and frontend)
	@echo "$(GREEN)Building Docker images...$(NC)"
	cd .. && docker-compose build
	@echo "$(GREEN)Docker images built successfully$(NC)"

docker-build-backend: ## Build backend Docker image only
	@echo "$(GREEN)Building backend Docker image: $(DOCKER_IMAGE)$(NC)"
	docker build -t $(DOCKER_IMAGE) .
	@echo "$(GREEN)Backend Docker image built successfully$(NC)"

docker-build-frontend: ## Build frontend Docker image only
	@echo "$(GREEN)Building frontend Docker image...$(NC)"
	cd ../frontend && docker build -t govnogit-frontend:latest .
	@echo "$(GREEN)Frontend Docker image built successfully$(NC)"

docker-run: docker-build-backend ## Run backend container only
	@echo "$(GREEN)Running backend Docker container...$(NC)"
	docker run -p 8080:8080 --name $(APP_NAME)-container $(DOCKER_IMAGE)

docker-compose-build: ## Build services with docker-compose
	@echo "$(GREEN)Building services with docker-compose...$(NC)"
	cd .. && docker-compose build

docker-compose-up: ## Start all services with docker-compose (frontend + backend + db)
	@echo "$(GREEN)Starting all services with docker-compose...$(NC)"
	cd .. && docker-compose up -d
	@echo "$(GREEN)Services started:$(NC)"
	@echo "  Frontend: http://localhost:3000"
	@echo "  Backend:  http://localhost:8080"
	@echo "  Database: localhost:5432"

docker-compose-up-dev: ## Start development environment
	@echo "$(GREEN)Starting development environment...$(NC)"
	cd .. && docker-compose -f docker-compose.dev.yml up -d
	@echo "$(GREEN)Development services started:$(NC)"
	@echo "  Frontend: http://localhost:3000 (with hot reload)"
	@echo "  Backend:  http://localhost:8080 (debug mode)"
	@echo "  Database: localhost:5432"

docker-compose-up-prod: ## Start production environment with proxy
	@echo "$(GREEN)Starting production environment...$(NC)"
	cd .. && docker-compose -f docker-compose.prod.yml --profile production up -d
	@echo "$(GREEN)Production services started:$(NC)"
	@echo "  Application: http://localhost (via nginx proxy)"
	@echo "  SSL: https://localhost (if configured)"

docker-compose-down: ## Stop all services
	@echo "$(GREEN)Stopping all services...$(NC)"
	cd .. && docker-compose down
	@echo "$(GREEN)All services stopped$(NC)"

docker-compose-down-dev: ## Stop development services
	@echo "$(GREEN)Stopping development services...$(NC)"
	cd .. && docker-compose -f docker-compose.dev.yml down
	@echo "$(GREEN)Development services stopped$(NC)"

docker-compose-down-prod: ## Stop production services
	@echo "$(GREEN)Stopping production services...$(NC)"
	cd .. && docker-compose -f docker-compose.prod.yml down
	@echo "$(GREEN)Production services stopped$(NC)"

docker-compose-logs: ## View docker-compose logs
	cd .. && docker-compose logs -f

docker-compose-logs-backend: ## View backend logs
	cd .. && docker-compose logs -f backend

docker-compose-logs-frontend: ## View frontend logs
	cd .. && docker-compose logs -f frontend

docker-compose-restart: docker-compose-down docker-compose-up ## Restart all services

# CI/CD targets
ci-test: install-deps lint test ## Run CI tests (lint + test)
	@echo "$(GREEN)CI tests completed successfully!$(NC)"

ci-build: install-deps build ## CI build target
	@echo "$(GREEN)CI build completed successfully!$(NC)"

ci-e2e: docker-compose-up e2e-tests docker-compose-down ## Run E2E tests in CI
	@echo "$(GREEN)CI E2E tests completed!$(NC)"

deploy-staging: docker-compose-build ## Deploy to staging environment
	@echo "$(GREEN)Deploying to staging...$(NC)"
	docker-compose -f docker-compose.staging.yml up -d
	@echo "$(GREEN)Staging deployment completed$(NC)"

deploy-production: docker-compose-build ## Deploy to production environment
	@echo "$(GREEN)Deploying to production...$(NC)"
	docker-compose -f docker-compose.prod.yml up -d
	@echo "$(GREEN)Production deployment completed$(NC)"

# Development utilities
logs: ## View application logs
	@echo "$(GREEN)Viewing application logs...$(NC)"
	docker-compose -f $(DOCKER_COMPOSE_FILE) logs -f app

db-shell: ## Connect to database shell
	@echo "$(GREEN)Connecting to database...$(NC)"
	docker-compose -f $(DOCKER_COMPOSE_FILE) exec db psql -U postgres -d govnogit

db-backup: ## Backup database
	@echo "$(GREEN)Creating database backup...$(NC)"
	mkdir -p backups
	docker-compose -f $(DOCKER_COMPOSE_FILE) exec db pg_dump -U postgres govnogit > backups/backup_$(shell date +%Y%m%d_%H%M%S).sql
	@echo "$(GREEN)Database backup completed$(NC)"

db-restore: ## Restore database (usage: make db-restore BACKUP_FILE=backup.sql)
	@echo "$(GREEN)Restoring database from $(BACKUP_FILE)...$(NC)"
	docker-compose -f $(DOCKER_COMPOSE_FILE) exec -T db psql -U postgres govnogit < $(BACKUP_FILE)
	@echo "$(GREEN)Database restore completed$(NC)"

dev-show-password: ## Show root user credentials for development
	@echo "$(GREEN)Development Root User Credentials:$(NC)"
	@echo "$(YELLOW)Querying database for root user...$(NC)"
	@cd .. && docker-compose -f docker-compose.dev.yml exec db psql -U postgres -d govnogit_dev -t -c "SELECT 'Username: ' || username, 'Email: ' || email FROM users WHERE role = 'root' ORDER BY created_at LIMIT 1;" 2>/dev/null || echo "$(RED)Error: Could not connect to database or no root user found$(NC)"
	@echo "$(YELLOW)Password: root123 (set via ROOT_PASSWORD environment variable)$(NC)"
	@echo "$(YELLOW)Access the app at: http://localhost:3000$(NC)"

# Health checks
health-check: ## Check application health
	@echo "$(GREEN)Checking application health...$(NC)"
	@curl -f http://localhost:8080/health || (echo "$(RED)Application is not healthy$(NC)" && exit 1)
	@echo "$(GREEN)Application is healthy!$(NC)"

# Security
security-scan: ## Run security scan with gosec
	@echo "$(GREEN)Running security scan...$(NC)"
	@which gosec > /dev/null || go install github.com/securecodewarrior/gosec/v2/cmd/gosec@latest
	gosec ./...
	@echo "$(GREEN)Security scan completed$(NC)"

# Performance
benchmark: ## Run benchmark tests
	@echo "$(GREEN)Running benchmark tests...$(NC)"
	go test -bench=. -benchmem ./...

# Documentation
docs: ## Generate documentation
	@echo "$(GREEN)Generating documentation...$(NC)"
	@which godoc > /dev/null || go install golang.org/x/tools/cmd/godoc@latest
	godoc -http=:6060
	@echo "$(GREEN)Documentation server started at http://localhost:6060$(NC)"

# Version and release
version: ## Display version information
	@echo "$(GREEN)$(APP_NAME) Build Information:$(NC)"
	@echo "Binary: $(BINARY_NAME)"
	@echo "Go Version: $(shell go version)"
	@echo "Git Commit: $(shell git rev-parse --short HEAD 2>/dev/null || echo 'unknown')"
	@echo "Build Date: $(shell date)"

# Complete setup for new development environment
setup-dev: install-deps install-linter docker-compose-up migrate ## Complete development environment setup
	@echo "$(GREEN)Development environment setup completed!$(NC)"
	@echo "$(GREEN)Access the application at http://localhost:8080$(NC)"

# Complete CI/CD pipeline
ci-pipeline: ci-test ci-build ci-e2e ## Complete CI/CD pipeline
	@echo "$(GREEN)CI/CD pipeline completed successfully!$(NC)"