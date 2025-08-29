#!/bin/bash

# API Integration Test Script
# This script tests the basic API integration between frontend and backend

set -e

echo "🚀 Starting API Integration Tests"

# Configuration
BACKEND_URL="http://localhost:8080"
FRONTEND_URL="http://localhost:3000"
MAX_RETRIES=30
RETRY_DELAY=2

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to check if a service is running
check_service() {
    local url=$1
    local service_name=$2
    local retries=0
    
    echo "⏳ Waiting for $service_name to be ready at $url..."
    
    while [ $retries -lt $MAX_RETRIES ]; do
        if curl -s -f "$url/health" > /dev/null 2>&1; then
            echo -e "${GREEN}✅ $service_name is ready${NC}"
            return 0
        fi
        
        retries=$((retries + 1))
        echo "   Attempt $retries/$MAX_RETRIES - $service_name not ready yet..."
        sleep $RETRY_DELAY
    done
    
    echo -e "${RED}❌ $service_name failed to start within expected time${NC}"
    return 1
}

# Function to test API endpoint
test_endpoint() {
    local method=$1
    local url=$2
    local expected_status=$3
    local description=$4
    local data=$5
    local headers=$6
    
    echo "🧪 Testing: $description"
    
    local curl_cmd="curl -s -w '%{http_code}' -X $method"
    
    if [ -n "$headers" ]; then
        curl_cmd="$curl_cmd -H '$headers'"
    fi
    
    if [ -n "$data" ]; then
        curl_cmd="$curl_cmd -d '$data' -H 'Content-Type: application/json'"
    fi
    
    curl_cmd="$curl_cmd '$url'"
    
    local response=$(eval $curl_cmd)
    local status_code="${response: -3}"
    local body="${response%???}"
    
    if [ "$status_code" = "$expected_status" ]; then
        echo -e "   ${GREEN}✅ PASS${NC} - Status: $status_code"
        return 0
    else
        echo -e "   ${RED}❌ FAIL${NC} - Expected: $expected_status, Got: $status_code"
        echo "   Response: $body"
        return 1
    fi
}

# Main test execution
main() {
    echo "🔍 API Integration Test Suite"
    echo "Backend URL: $BACKEND_URL"
    echo "Frontend URL: $FRONTEND_URL"
    echo ""
    
    # Check if backend is running
    if ! check_service "$BACKEND_URL" "Backend"; then
        echo -e "${RED}❌ Backend is not running. Please start the backend server first.${NC}"
        echo "   Run: cd backend && go run main.go"
        exit 1
    fi
    
    echo ""
    echo "🧪 Running API Tests..."
    
    local failed_tests=0
    local total_tests=0
    
    # Test 1: Health check
    total_tests=$((total_tests + 1))
    if ! test_endpoint "GET" "$BACKEND_URL/health" "200" "Health check endpoint"; then
        failed_tests=$((failed_tests + 1))
    fi
    
    # Test 2: Database health check
    total_tests=$((total_tests + 1))
    if ! test_endpoint "GET" "$BACKEND_URL/health/db" "200" "Database health check"; then
        failed_tests=$((failed_tests + 1))
    fi
    
    # Test 3: CORS preflight request
    total_tests=$((total_tests + 1))
    if ! test_endpoint "OPTIONS" "$BACKEND_URL/api/repositories" "200" "CORS preflight request" "" "Origin: http://localhost:3000"; then
        # Some servers return 204 for OPTIONS
        if ! test_endpoint "OPTIONS" "$BACKEND_URL/api/repositories" "204" "CORS preflight request (204)" "" "Origin: http://localhost:3000"; then
            failed_tests=$((failed_tests + 1))
        fi
    fi
    
    # Test 4: Unauthorized access to protected endpoint
    total_tests=$((total_tests + 1))
    if ! test_endpoint "GET" "$BACKEND_URL/api/repositories" "401" "Unauthorized access to protected endpoint"; then
        failed_tests=$((failed_tests + 1))
    fi
    
    # Test 5: Invalid endpoint
    total_tests=$((total_tests + 1))
    if ! test_endpoint "GET" "$BACKEND_URL/api/nonexistent" "404" "Non-existent endpoint"; then
        failed_tests=$((failed_tests + 1))
    fi
    
    echo ""
    echo "📊 Test Results:"
    echo "   Total tests: $total_tests"
    echo "   Passed: $((total_tests - failed_tests))"
    echo "   Failed: $failed_tests"
    
    if [ $failed_tests -eq 0 ]; then
        echo -e "${GREEN}🎉 All API integration tests passed!${NC}"
        return 0
    else
        echo -e "${RED}❌ Some API integration tests failed.${NC}"
        return 1
    fi
}

# Run the tests
main "$@"