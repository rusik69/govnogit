#!/bin/bash

# GitLab Clone - Unified Setup Validation Script
# This script validates that all components are properly configured
# for both frontend and backend in the unified Docker setup

set -e

echo "🔍 Validating GitLab Clone unified setup..."
echo ""

# Navigate to project root
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$PROJECT_ROOT"

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Counters
PASSED=0
FAILED=0

# Function to check if command exists
check_command() {
    if command -v $1 >/dev/null 2>&1; then
        echo -e "${GREEN}✅${NC} $1 is installed"
        ((PASSED++))
    else
        echo -e "${RED}❌${NC} $1 is not installed"
        ((FAILED++))
    fi
}

# Function to check if file exists
check_file() {
    if [ -f "$1" ]; then
        echo -e "${GREEN}✅${NC} $1 exists"
        ((PASSED++))
    else
        echo -e "${RED}❌${NC} $1 is missing"
        ((FAILED++))
    fi
}

# Function to check if directory exists
check_directory() {
    if [ -d "$1" ]; then
        echo -e "${GREEN}✅${NC} $1 directory exists"
        ((PASSED++))
    else
        echo -e "${RED}❌${NC} $1 directory is missing"
        ((FAILED++))
    fi
}

echo "📋 Checking prerequisites..."
check_command "go"
check_command "node"
check_command "npm"
check_command "docker"
check_command "docker-compose"
check_command "make"
check_command "git"

echo ""
echo "📄 Checking unified configuration files..."
check_file "docker-compose.yml"
check_file "docker-compose.dev.yml"
check_file "docker-compose.prod.yml"
check_file ".env.example"

echo ""
echo "🏗️ Checking backend structure..."
check_directory "backend"
check_file "backend/Dockerfile"
check_file "backend/.dockerignore"
check_file "backend/Makefile"
check_file "backend/.golangci.yml"
check_file "backend/main.go"
check_file "backend/go.mod"

echo ""
echo "🎨 Checking frontend structure..."
check_directory "frontend"
check_file "frontend/Dockerfile"
check_file "frontend/Dockerfile.dev"
check_file "frontend/.dockerignore"
check_file "frontend/nginx.conf"
check_file "frontend/package.json"
check_directory "frontend/src"

echo ""
echo "🗂️ Checking shared directory structure..."
check_directory "nginx"
check_directory "nginx/conf.d"
check_directory "scripts"
check_directory ".github/workflows"

echo ""
echo "🐳 Checking Docker configuration..."
check_file "nginx/nginx.conf"
check_file "nginx/conf.d/gitlab-clone-unified.conf"
check_file "backend/database/init.sql"

echo ""
echo "📊 Checking CI/CD configuration..."
check_file ".github/workflows/ci.yml"

echo ""
echo "🧪 Running validation tests..."

# Test backend build
echo -n "Testing backend build... "
if (cd backend && make build >/dev/null 2>&1); then
    echo -e "${GREEN}✅${NC} Backend build successful"
    ((PASSED++))
    # Clean up
    rm -f backend/gitlab-clone
else
    echo -e "${RED}❌${NC} Backend build failed"
    ((FAILED++))
fi

# Test frontend dependencies
echo -n "Testing frontend dependencies... "
if [ -d "frontend/node_modules" ]; then
    echo -e "${GREEN}✅${NC} Frontend dependencies installed"
    ((PASSED++))
else
    echo -e "${YELLOW}⚠️${NC}  Frontend dependencies not installed (run: cd frontend && npm install)"
fi

# Test Docker Compose files
echo -n "Testing docker-compose configuration... "
if docker-compose config >/dev/null 2>&1; then
    echo -e "${GREEN}✅${NC} Docker Compose configuration valid"
    ((PASSED++))
else
    echo -e "${RED}❌${NC} Docker Compose configuration invalid"
    ((FAILED++))
fi

# Test development docker-compose
echo -n "Testing development docker-compose... "
if docker-compose -f docker-compose.dev.yml config >/dev/null 2>&1; then
    echo -e "${GREEN}✅${NC} Development Docker Compose valid"
    ((PASSED++))
else
    echo -e "${RED}❌${NC} Development Docker Compose invalid"
    ((FAILED++))
fi

# Test production docker-compose
echo -n "Testing production docker-compose... "
if docker-compose -f docker-compose.prod.yml config >/dev/null 2>&1; then
    echo -e "${GREEN}✅${NC} Production Docker Compose valid"
    ((PASSED++))
else
    echo -e "${RED}❌${NC} Production Docker Compose invalid"
    ((FAILED++))
fi

echo ""
echo "📁 Checking volume directories..."
VOLUME_DIRS=(
    "volumes/postgres_data"
    "volumes/app_data" 
    "volumes/git_repositories"
)

for dir in "${VOLUME_DIRS[@]}"; do
    check_directory "$dir"
done

echo ""
echo "🔐 Checking environment configuration..."
if [ -f ".env" ]; then
    echo -e "${GREEN}✅${NC} .env file exists"
    ((PASSED++))
    
    # Check for required variables
    if grep -q "JWT_SECRET=" .env; then
        echo -e "${GREEN}✅${NC} JWT_SECRET configured"
        ((PASSED++))
    else
        echo -e "${YELLOW}⚠️${NC}  JWT_SECRET not configured in .env"
    fi
    
    if grep -q "DB_PASSWORD=" .env; then
        echo -e "${GREEN}✅${NC} DB_PASSWORD configured"
        ((PASSED++))
    else
        echo -e "${YELLOW}⚠️${NC}  DB_PASSWORD not configured in .env"
    fi
else
    echo -e "${YELLOW}ℹ️${NC}  .env file not created (copy from .env.example)"
fi

echo ""
echo "🌐 Checking service integration..."

# Check if backend templates exist (for hybrid rendering)
if [ -d "backend/templates" ]; then
    echo -e "${GREEN}✅${NC} Backend templates available for SSR"
    ((PASSED++))
fi

# Check if frontend has API service configuration
if [ -f "frontend/src/services/api.js" ]; then
    echo -e "${GREEN}✅${NC} Frontend API service configured"
    ((PASSED++))
fi

echo ""
echo "📊 Setup Validation Summary"
echo "=========================="
echo -e "Passed: ${GREEN}$PASSED${NC}"
echo -e "Failed: ${RED}$FAILED${NC}"
echo "Total:  $((PASSED + FAILED))"
echo ""

if [ $FAILED -eq 0 ]; then
    echo -e "${GREEN}🎉 All checks passed! Your unified setup is ready.${NC}"
    echo ""
    echo "🚀 Next steps:"
    echo "   1. Copy .env.example to .env and configure variables"
    echo "   2. Install frontend dependencies: cd frontend && npm install"
    echo "   3. Choose your environment:"
    echo ""
    echo "   Development (hot reload):"
    echo "     docker-compose -f docker-compose.dev.yml up -d"
    echo "     or: cd backend && make docker-compose-up-dev"
    echo ""
    echo "   Production:"
    echo "     docker-compose up -d"
    echo "     or: cd backend && make docker-compose-up"
    echo ""
    echo "🔧 Useful commands:"
    echo "   cd backend && make help              # Show all available commands"
    echo "   docker-compose logs -f               # View all service logs"
    echo "   docker-compose logs -f frontend      # View frontend logs"
    echo "   docker-compose logs -f backend       # View backend logs"
    echo "   docker-compose ps                    # Check service status"
    echo ""
    echo "📊 Access points:"
    echo "   Frontend: http://localhost:3000"
    echo "   Backend:  http://localhost:8080"
    echo "   Database: localhost:5432"
    exit 0
else
    echo -e "${RED}❌ Some checks failed. Please fix the issues above.${NC}"
    echo ""
    echo "🔧 Common solutions:"
    echo "   - Install missing prerequisites (Node.js, Docker, etc.)"
    echo "   - Run: ./scripts/setup-volumes.sh"
    echo "   - Install frontend deps: cd frontend && npm install"
    echo "   - Check Docker is running: docker ps"
    echo "   - Verify file permissions"
    exit 1
fi