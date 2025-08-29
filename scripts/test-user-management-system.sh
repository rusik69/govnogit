#!/bin/bash

# Comprehensive User Management System Test Script
# This script runs all tests and validates the complete user management system

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_DIR="$PROJECT_ROOT/backend"
FRONTEND_DIR="$PROJECT_ROOT/frontend"
E2E_DIR="$PROJECT_ROOT/backend/e2e-tests"
TEST_RESULTS_DIR="$PROJECT_ROOT/test-results"

# Test status tracking
TESTS_PASSED=0
TESTS_FAILED=0
TOTAL_TESTS=0

# Create test results directory
mkdir -p "$TEST_RESULTS_DIR"

# Function to print colored output
print_status() {
    local color=$1
    local message=$2
    echo -e "${color}${message}${NC}"
}

# Function to run a test and capture results
run_test() {
    local test_name=$1
    local test_command=$2
    local test_dir=${3:-$PROJECT_ROOT}
    
    print_status $BLUE "Running: $test_name"
    TOTAL_TESTS=$((TOTAL_TESTS + 1))
    
    if (cd "$test_dir" && eval "$test_command") > "$TEST_RESULTS_DIR/${test_name// /_}.log" 2>&1; then
        print_status $GREEN "✓ $test_name - PASSED"
        TESTS_PASSED=$((TESTS_PASSED + 1))
        return 0
    else
        print_status $RED "✗ $test_name - FAILED"
        TESTS_FAILED=$((TESTS_FAILED + 1))
        echo "  Log: $TEST_RESULTS_DIR/${test_name// /_}.log"
        return 1
    fi
}

# Function to check prerequisites
check_prerequisites() {
    print_status $BLUE "Checking prerequisites..."
    
    # Check if Docker is running
    if ! docker info >/dev/null 2>&1; then
        print_status $RED "Docker is not running. Please start Docker."
        exit 1
    fi
    
    # Check if required tools are installed
    local required_tools=("make" "go" "node" "npm")
    for tool in "${required_tools[@]}"; do
        if ! command -v $tool >/dev/null 2>&1; then
            print_status $RED "$tool is not installed or not in PATH"
            exit 1
        fi
    done
    
    print_status $GREEN "Prerequisites check passed"
}

# Function to setup test environment
setup_test_environment() {
    print_status $BLUE "Setting up test environment..."
    
    # Clean up any existing containers
    docker-compose -f "$PROJECT_ROOT/docker-compose.yml" down -v >/dev/null 2>&1 || true
    
    # Build and start services
    cd "$PROJECT_ROOT"
    if ! docker-compose up -d --build; then
        print_status $RED "Failed to start services"
        exit 1
    fi
    
    # Wait for services to be ready
    print_status $YELLOW "Waiting for services to be ready..."
    sleep 10
    
    # Check if backend is responding
    local max_attempts=30
    local attempt=1
    while [ $attempt -le $max_attempts ]; do
        if curl -s http://localhost:8080/api/health >/dev/null 2>&1; then
            print_status $GREEN "Backend service is ready"
            break
        fi
        
        if [ $attempt -eq $max_attempts ]; then
            print_status $RED "Backend service failed to start within timeout"
            docker-compose logs backend
            exit 1
        fi
        
        print_status $YELLOW "Waiting for backend... (attempt $attempt/$max_attempts)"
        sleep 2
        attempt=$((attempt + 1))
    done
    
    print_status $GREEN "Test environment setup completed"
}

# Function to run backend tests
run_backend_tests() {
    print_status $BLUE "Running backend tests..."
    
    # Unit tests
    run_test "Backend Unit Tests" "make test" "$BACKEND_DIR"
    
    # Integration tests
    run_test "Backend Integration Tests" "make test-integration" "$BACKEND_DIR"
    
    # Security tests
    run_test "Backend Security Tests" "make test-security" "$BACKEND_DIR"
    
    print_status $GREEN "Backend tests completed"
}

# Function to run frontend tests
run_frontend_tests() {
    print_status $BLUE "Running frontend tests..."
    
    # Install dependencies if needed
    if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
        print_status $YELLOW "Installing frontend dependencies..."
        run_test "Frontend Dependencies Install" "npm install" "$FRONTEND_DIR"
    fi
    
    # Unit tests
    run_test "Frontend Unit Tests" "npm run test:unit" "$FRONTEND_DIR"
    
    # Integration tests
    run_test "Frontend Integration Tests" "npm run test:integration" "$FRONTEND_DIR"
    
    # Linting
    run_test "Frontend Linting" "npm run lint" "$FRONTEND_DIR"
    
    print_status $GREEN "Frontend tests completed"
}

# Function to run end-to-end tests
run_e2e_tests() {
    print_status $BLUE "Running end-to-end tests..."
    
    # Install dependencies if needed
    if [ ! -d "$E2E_DIR/node_modules" ]; then
        print_status $YELLOW "Installing E2E test dependencies..."
        cd "$E2E_DIR"
        npm install
        npx playwright install
    fi
    
    # User management integration tests
    run_test "User Management Integration" "npm run test:user-management" "$E2E_DIR"
    
    # Comprehensive user management tests
    run_test "Comprehensive User Management" "npm run test:comprehensive" "$E2E_DIR"
    
    # Security vulnerability assessment
    run_test "Security Vulnerability Assessment" "npm run test:security" "$E2E_DIR"
    
    # Admin dashboard functionality
    run_test "Admin Dashboard Functionality" "npm run test:admin-dashboard" "$E2E_DIR"
    
    # Accessibility tests
    run_test "Accessibility Tests" "npx playwright test accessibility.test.js" "$E2E_DIR"
    
    # Browser workflow tests
    run_test "Browser Workflow Tests" "npx playwright test browser-workflow.test.js" "$E2E_DIR"
    
    print_status $GREEN "End-to-end tests completed"
}

# Function to run performance tests
run_performance_tests() {
    print_status $BLUE "Running performance tests..."
    
    # Load testing
    if command -v ab >/dev/null 2>&1; then
        run_test "Load Testing - Health Endpoint" "ab -n 100 -c 10 http://localhost:8080/api/health"
        run_test "Load Testing - Login Endpoint" "ab -n 50 -c 5 -p /dev/null -T application/json http://localhost:8080/api/auth/login"
    else
        print_status $YELLOW "Apache Bench (ab) not found, skipping load tests"
    fi
    
    print_status $GREEN "Performance tests completed"
}

# Function to generate test report
generate_test_report() {
    print_status $BLUE "Generating test report..."
    
    local report_file="$TEST_RESULTS_DIR/test-report.html"
    
    cat > "$report_file" << EOF
<!DOCTYPE html>
<html>
<head>
    <title>User Management System Test Report</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; }
        .header { background: #f0f0f0; padding: 20px; border-radius: 5px; }
        .summary { margin: 20px 0; }
        .passed { color: green; }
        .failed { color: red; }
        .test-logs { margin-top: 20px; }
        .log-section { margin: 10px 0; padding: 10px; background: #f9f9f9; border-radius: 3px; }
    </style>
</head>
<body>
    <div class="header">
        <h1>User Management System Test Report</h1>
        <p>Generated on: $(date)</p>
    </div>
    
    <div class="summary">
        <h2>Test Summary</h2>
        <p>Total Tests: $TOTAL_TESTS</p>
        <p class="passed">Passed: $TESTS_PASSED</p>
        <p class="failed">Failed: $TESTS_FAILED</p>
        <p>Success Rate: $(( TESTS_PASSED * 100 / TOTAL_TESTS ))%</p>
    </div>
    
    <div class="test-logs">
        <h2>Test Logs</h2>
EOF

    # Add logs for each test
    for log_file in "$TEST_RESULTS_DIR"/*.log; do
        if [ -f "$log_file" ]; then
            local test_name=$(basename "$log_file" .log | tr '_' ' ')
            echo "<div class=\"log-section\">" >> "$report_file"
            echo "<h3>$test_name</h3>" >> "$report_file"
            echo "<pre>" >> "$report_file"
            cat "$log_file" >> "$report_file"
            echo "</pre>" >> "$report_file"
            echo "</div>" >> "$report_file"
        fi
    done
    
    echo "</div></body></html>" >> "$report_file"
    
    print_status $GREEN "Test report generated: $report_file"
}

# Function to cleanup
cleanup() {
    print_status $BLUE "Cleaning up..."
    
    # Stop services
    cd "$PROJECT_ROOT"
    docker-compose down -v >/dev/null 2>&1 || true
    
    print_status $GREEN "Cleanup completed"
}

# Main execution
main() {
    print_status $BLUE "Starting User Management System Comprehensive Test Suite"
    print_status $BLUE "============================================================"
    
    # Setup trap for cleanup
    trap cleanup EXIT
    
    # Run test phases
    check_prerequisites
    setup_test_environment
    
    # Run all test suites
    run_backend_tests
    run_frontend_tests
    run_e2e_tests
    run_performance_tests
    
    # Generate report
    generate_test_report
    
    # Final summary
    print_status $BLUE "============================================================"
    print_status $BLUE "Test Suite Completed"
    print_status $BLUE "Total Tests: $TOTAL_TESTS"
    print_status $GREEN "Passed: $TESTS_PASSED"
    
    if [ $TESTS_FAILED -gt 0 ]; then
        print_status $RED "Failed: $TESTS_FAILED"
        print_status $YELLOW "Check the test logs in $TEST_RESULTS_DIR for details"
        exit 1
    else
        print_status $GREEN "All tests passed! ✓"
        print_status $GREEN "User Management System is fully functional and secure"
    fi
}

# Parse command line arguments
case "${1:-all}" in
    "prerequisites")
        check_prerequisites
        ;;
    "backend")
        check_prerequisites
        setup_test_environment
        run_backend_tests
        ;;
    "frontend")
        check_prerequisites
        setup_test_environment
        run_frontend_tests
        ;;
    "e2e")
        check_prerequisites
        setup_test_environment
        run_e2e_tests
        ;;
    "performance")
        check_prerequisites
        setup_test_environment
        run_performance_tests
        ;;
    "all"|*)
        main
        ;;
esac