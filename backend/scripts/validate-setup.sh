#!/bin/bash

# Govnogit - Setup Validation Script
# This script validates that all components are properly configured

set -e

echo "🔍 Validating Govnogit setup..."
echo ""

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
check_command "docker"
check_command "docker-compose"
check_command "make"
check_command "git"

echo ""
echo "📄 Checking configuration files..."
check_file "Dockerfile"
check_file ".dockerignore"
check_file "docker-compose.yml"
check_file "docker-compose.dev.yml"
check_file "docker-compose.prod.yml"
check_file "Makefile"
check_file ".golangci.yml"
check_file ".env.example"

echo ""
echo "🗂️ Checking directory structure..."
check_directory "static"
check_directory "templates"
check_directory "database"
check_directory "handlers"
check_directory "models"
check_directory "middleware"
check_directory "services"
check_directory "e2e-tests"
check_directory ".github/workflows"
check_directory "nginx"
check_directory "scripts"

echo ""
echo "🐳 Checking Docker configuration..."
check_file "nginx/nginx.conf"
check_file "nginx/conf.d/govnogit.conf"
check_file "database/init.sql"

echo ""
echo "📊 Checking CI/CD configuration..."
check_file ".github/workflows/ci.yml"

echo ""
echo "🧪 Running basic validation tests..."

# Test Go build
if make build >/dev/null 2>&1; then
    echo -e "${GREEN}✅${NC} Go build successful"
    ((PASSED++))
else
    echo -e "${RED}❌${NC} Go build failed"
    ((FAILED++))
fi

# Test Go modules
if go mod verify >/dev/null 2>&1; then
    echo -e "${GREEN}✅${NC} Go modules verified"
    ((PASSED++))
else
    echo -e "${RED}❌${NC} Go module verification failed"
    ((FAILED++))
fi

# Check if binary was created
if [ -f "govnogit" ]; then
    echo -e "${GREEN}✅${NC} Binary created successfully"
    ((PASSED++))
    
    # Clean up
    rm -f govnogit
else
    echo -e "${RED}❌${NC} Binary was not created"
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
else
    echo -e "${YELLOW}ℹ️${NC}  .env file not created (copy from .env.example)"
fi

echo ""
echo "📊 Setup Validation Summary"
echo "=========================="
echo -e "Passed: ${GREEN}$PASSED${NC}"
echo -e "Failed: ${RED}$FAILED${NC}"
echo "Total:  $((PASSED + FAILED))"
echo ""

if [ $FAILED -eq 0 ]; then
    echo -e "${GREEN}🎉 All checks passed! Your setup is ready.${NC}"
    echo ""
    echo "🚀 Next steps:"
    echo "   1. Copy .env.example to .env and configure variables"
    echo "   2. Run: make docker-compose-up"
    echo "   3. Access the application at http://localhost:8080"
    echo ""
    echo "🔧 Useful commands:"
    echo "   make help                 # Show all available commands"
    echo "   make docker-compose-up    # Start all services"
    echo "   make logs                # View application logs"
    echo "   make db-shell            # Connect to database"
    echo "   make health-check        # Check application health"
    exit 0
else
    echo -e "${RED}❌ Some checks failed. Please fix the issues above.${NC}"
    echo ""
    echo "🔧 Common solutions:"
    echo "   - Install missing prerequisites"
    echo "   - Run: ./scripts/setup-volumes.sh"
    echo "   - Check file permissions"
    echo "   - Verify Docker is running"
    exit 1
fi