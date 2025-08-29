package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/gin-gonic/gin"
)

// Test error response formats and structures
func TestErrorResponseFormats(t *testing.T) {
	gin.SetMode(gin.TestMode)

	tests := []struct {
		name           string
		handler        gin.HandlerFunc
		expectedStatus int
		expectedError  string
		expectedFields []string
	}{
		{
			name: "invalid JSON request",
			handler: func(c *gin.Context) {
				var req CreateRepositoryRequest
				if err := c.ShouldBindJSON(&req); err != nil {
					c.JSON(http.StatusBadRequest, ErrorResponse{
						Error:   "invalid_request",
						Message: "Invalid request body: " + err.Error(),
						Code:    http.StatusBadRequest,
					})
					return
				}
			},
			expectedStatus: http.StatusBadRequest,
			expectedError:  "invalid_request",
			expectedFields: []string{"error", "message", "code"},
		},
		{
			name: "unauthorized access",
			handler: func(c *gin.Context) {
				c.JSON(http.StatusUnauthorized, ErrorResponse{
					Error:   "unauthorized",
					Message: "User not authenticated",
					Code:    http.StatusUnauthorized,
				})
			},
			expectedStatus: http.StatusUnauthorized,
			expectedError:  "unauthorized",
			expectedFields: []string{"error", "message", "code"},
		},
		{
			name: "resource not found",
			handler: func(c *gin.Context) {
				c.JSON(http.StatusNotFound, ErrorResponse{
					Error:   "not_found",
					Message: "Repository not found",
					Code:    http.StatusNotFound,
				})
			},
			expectedStatus: http.StatusNotFound,
			expectedError:  "not_found",
			expectedFields: []string{"error", "message", "code"},
		},
		{
			name: "conflict error",
			handler: func(c *gin.Context) {
				c.JSON(http.StatusConflict, ErrorResponse{
					Error:   "repository_exists",
					Message: "Repository with this name already exists",
					Code:    http.StatusConflict,
				})
			},
			expectedStatus: http.StatusConflict,
			expectedError:  "repository_exists",
			expectedFields: []string{"error", "message", "code"},
		},
		{
			name: "internal server error",
			handler: func(c *gin.Context) {
				c.JSON(http.StatusInternalServerError, ErrorResponse{
					Error:   "database_error",
					Message: "Failed to connect to database",
					Code:    http.StatusInternalServerError,
				})
			},
			expectedStatus: http.StatusInternalServerError,
			expectedError:  "database_error",
			expectedFields: []string{"error", "message", "code"},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			r := gin.New()
			r.POST("/test", tt.handler)

			// Send invalid JSON for the first test, otherwise send valid JSON
			var requestBody string
			if tt.name == "invalid JSON request" {
				requestBody = `{"invalid": json}`
			} else {
				requestBody = `{"name": "test-repo"}`
			}

			req, err := http.NewRequest("POST", "/test", strings.NewReader(requestBody))
			if err != nil {
				t.Fatalf("Failed to create request: %v", err)
			}
			req.Header.Set("Content-Type", "application/json")

			w := httptest.NewRecorder()
			r.ServeHTTP(w, req)

			if w.Code != tt.expectedStatus {
				t.Errorf("Expected status %d, got %d", tt.expectedStatus, w.Code)
			}

			var errorResponse ErrorResponse
			err = json.Unmarshal(w.Body.Bytes(), &errorResponse)
			if err != nil {
				t.Fatalf("Failed to unmarshal error response: %v", err)
			}

			if errorResponse.Error != tt.expectedError {
				t.Errorf("Expected error %s, got %s", tt.expectedError, errorResponse.Error)
			}
			if errorResponse.Message == "" {
				t.Error("Expected non-empty error message")
			}
			if errorResponse.Code != tt.expectedStatus {
				t.Errorf("Expected code %d, got %d", tt.expectedStatus, errorResponse.Code)
			}

			// Verify response contains all expected fields
			var responseMap map[string]interface{}
			err = json.Unmarshal(w.Body.Bytes(), &responseMap)
			if err != nil {
				t.Fatalf("Failed to unmarshal response map: %v", err)
			}

			for _, field := range tt.expectedFields {
				if _, exists := responseMap[field]; !exists {
					t.Errorf("Response should contain field: %s", field)
				}
			}
		})
	}
}

// Test middleware error handling
func TestMiddlewareErrorHandling(t *testing.T) {
	gin.SetMode(gin.TestMode)

	tests := []struct {
		name            string
		setupMiddleware func(*gin.Engine)
		expectedStatus  int
		expectedError   string
	}{
		{
			name: "missing auth token",
			setupMiddleware: func(r *gin.Engine) {
				r.Use(func(c *gin.Context) {
					token := c.GetHeader("Authorization")
					if token == "" {
						c.JSON(http.StatusUnauthorized, ErrorResponse{
							Error:   "missing_token",
							Message: "Authorization token is required",
							Code:    http.StatusUnauthorized,
						})
						c.Abort()
						return
					}
					c.Next()
				})
			},
			expectedStatus: http.StatusUnauthorized,
			expectedError:  "missing_token",
		},
		{
			name: "invalid auth token",
			setupMiddleware: func(r *gin.Engine) {
				r.Use(func(c *gin.Context) {
					token := c.GetHeader("Authorization")
					if token == "invalid" {
						c.JSON(http.StatusUnauthorized, ErrorResponse{
							Error:   "invalid_token",
							Message: "Invalid or expired token",
							Code:    http.StatusUnauthorized,
						})
						c.Abort()
						return
					}
					c.Next()
				})
			},
			expectedStatus: http.StatusUnauthorized,
			expectedError:  "invalid_token",
		},
		{
			name: "rate limiting",
			setupMiddleware: func(r *gin.Engine) {
				r.Use(func(c *gin.Context) {
					c.JSON(http.StatusTooManyRequests, ErrorResponse{
						Error:   "rate_limit_exceeded",
						Message: "Too many requests. Please try again later.",
						Code:    http.StatusTooManyRequests,
					})
					c.Abort()
				})
			},
			expectedStatus: http.StatusTooManyRequests,
			expectedError:  "rate_limit_exceeded",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			r := gin.New()
			tt.setupMiddleware(r)

			r.GET("/test", func(c *gin.Context) {
				c.JSON(http.StatusOK, gin.H{"message": "success"})
			})

			req, err := http.NewRequest("GET", "/test", nil)
			if err != nil {
				t.Fatalf("Failed to create request: %v", err)
			}

			if tt.name == "invalid auth token" {
				req.Header.Set("Authorization", "invalid")
			}

			w := httptest.NewRecorder()
			r.ServeHTTP(w, req)

			if w.Code != tt.expectedStatus {
				t.Errorf("Expected status %d, got %d", tt.expectedStatus, w.Code)
			}

			var errorResponse ErrorResponse
			err = json.Unmarshal(w.Body.Bytes(), &errorResponse)
			if err != nil {
				t.Fatalf("Failed to unmarshal error response: %v", err)
			}

			if errorResponse.Error != tt.expectedError {
				t.Errorf("Expected error %s, got %s", tt.expectedError, errorResponse.Error)
			}
		})
	}
}

// Test validation error handling
func TestValidationErrorHandling(t *testing.T) {
	tests := []struct {
		name          string
		input         string
		expectedValid bool
		expectedError string
	}{
		{
			name:          "valid repository name",
			input:         "my-repo-123",
			expectedValid: true,
		},
		{
			name:          "empty name",
			input:         "",
			expectedValid: false,
			expectedError: "repository name cannot be empty",
		},
		{
			name:          "name too long",
			input:         strings.Repeat("a", 101),
			expectedValid: false,
			expectedError: "repository name too long",
		},
		{
			name:          "invalid characters",
			input:         "my repo with spaces",
			expectedValid: false,
			expectedError: "repository name can only contain alphanumeric characters",
		},
		{
			name:          "reserved name",
			input:         "git",
			expectedValid: false,
			expectedError: "repository name 'git' is reserved",
		},
		{
			name:          "special characters",
			input:         "my@repo!",
			expectedValid: false,
			expectedError: "repository name can only contain alphanumeric characters",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := validateRepositoryName(tt.input)

			if tt.expectedValid {
				if err != nil {
					t.Errorf("Expected no error for valid input %s, got %v", tt.input, err)
				}
			} else {
				if err == nil {
					t.Errorf("Expected error for invalid input %s, got nil", tt.input)
				} else if !strings.Contains(err.Error(), tt.expectedError) {
					t.Errorf("Expected error to contain %s, got %s", tt.expectedError, err.Error())
				}
			}
		})
	}
}

// Test concurrent error handling
func TestConcurrentErrorHandling(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()

	var requestCount int32
	// Add a handler that simulates different errors
	r.GET("/random-error", func(c *gin.Context) {
		// Simulate different types of errors using atomic counter
		errorTypes := []struct {
			status  int
			error   string
			message string
		}{
			{http.StatusBadRequest, "bad_request", "Invalid request parameters"},
			{http.StatusUnauthorized, "unauthorized", "Authentication required"},
			{http.StatusForbidden, "forbidden", "Access denied"},
			{http.StatusNotFound, "not_found", "Resource not found"},
			{http.StatusInternalServerError, "internal_error", "Internal server error"},
		}

		// Use atomic counter to distribute error types
		count := atomic.AddInt32(&requestCount, 1)
		errorIndex := int(count-1) % len(errorTypes)
		errorType := errorTypes[errorIndex]

		c.JSON(errorType.status, ErrorResponse{
			Error:   errorType.error,
			Message: errorType.message,
			Code:    errorType.status,
		})
	})

	// Test concurrent requests
	const numRequests = 50
	responses := make(chan *httptest.ResponseRecorder, numRequests)

	for i := 0; i < numRequests; i++ {
		go func() {
			req, _ := http.NewRequest("GET", "/random-error", nil)
			w := httptest.NewRecorder()
			r.ServeHTTP(w, req)
			responses <- w
		}()
	}

	// Collect and verify all responses
	var errorCounts = make(map[int]int)
	for i := 0; i < numRequests; i++ {
		w := <-responses
		errorCounts[w.Code]++

		// Verify response format
		var errorResponse ErrorResponse
		err := json.Unmarshal(w.Body.Bytes(), &errorResponse)
		if err != nil {
			t.Fatalf("Failed to unmarshal error response: %v", err)
		}
		if errorResponse.Error == "" {
			t.Error("Expected non-empty error field")
		}
		if errorResponse.Message == "" {
			t.Error("Expected non-empty message field")
		}
		if errorResponse.Code != w.Code {
			t.Errorf("Expected code %d, got %d", w.Code, errorResponse.Code)
		}
	}

	// Verify we got various error types
	if len(errorCounts) <= 1 {
		t.Error("Should have received different error types")
	}

	// Verify total count
	total := 0
	for _, count := range errorCounts {
		total += count
	}
	if total != numRequests {
		t.Errorf("Expected %d total requests, got %d", numRequests, total)
	}
}

// Test error recovery scenarios
func TestErrorRecoveryScenarios(t *testing.T) {
	gin.SetMode(gin.TestMode)

	tests := []struct {
		name             string
		handler          gin.HandlerFunc
		expectedStatus   int
		expectedRecovery bool
	}{
		{
			name: "panic recovery",
			handler: func(c *gin.Context) {
				defer func() {
					if r := recover(); r != nil {
						c.JSON(http.StatusInternalServerError, ErrorResponse{
							Error:   "panic_recovered",
							Message: "Internal server error occurred",
							Code:    http.StatusInternalServerError,
						})
					}
				}()

				panic("test panic")
			},
			expectedStatus:   http.StatusInternalServerError,
			expectedRecovery: true,
		},
		{
			name: "nil pointer handling",
			handler: func(c *gin.Context) {
				defer func() {
					if r := recover(); r != nil {
						c.JSON(http.StatusInternalServerError, ErrorResponse{
							Error:   "null_pointer",
							Message: "Null pointer error occurred",
							Code:    http.StatusInternalServerError,
						})
					}
				}()

				var ptr *string
				_ = *ptr // This will cause a panic
			},
			expectedStatus:   http.StatusInternalServerError,
			expectedRecovery: true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			r := gin.New()
			r.GET("/test", tt.handler)

			req, err := http.NewRequest("GET", "/test", nil)
			if err != nil {
				t.Fatalf("Failed to create request: %v", err)
			}

			w := httptest.NewRecorder()
			r.ServeHTTP(w, req)

			if tt.expectedRecovery {
				if w.Code != tt.expectedStatus {
					t.Errorf("Expected status %d, got %d", tt.expectedStatus, w.Code)
				}

				var errorResponse ErrorResponse
				err = json.Unmarshal(w.Body.Bytes(), &errorResponse)
				if err != nil {
					t.Fatalf("Failed to create request: %v", err)
				}
				if errorResponse.Error == "" {
					t.Error("Expected non-empty error field")
				}
			}
		})
	}
}

// Test error message localization (basic example)
func TestErrorMessageLocalization(t *testing.T) {
	gin.SetMode(gin.TestMode)

	errorMessages := map[string]map[string]string{
		"en": {
			"not_found":    "Resource not found",
			"unauthorized": "Authentication required",
			"forbidden":    "Access denied",
		},
		"es": {
			"not_found":    "Recurso no encontrado",
			"unauthorized": "Autenticación requerida",
			"forbidden":    "Acceso denegado",
		},
	}

	getErrorMessage := func(errorKey, lang string) string {
		if messages, exists := errorMessages[lang]; exists {
			if message, exists := messages[errorKey]; exists {
				return message
			}
		}
		// Fallback to English
		return errorMessages["en"][errorKey]
	}

	tests := []struct {
		errorKey string
		lang     string
		expected string
	}{
		{"not_found", "en", "Resource not found"},
		{"not_found", "es", "Recurso no encontrado"},
		{"unauthorized", "en", "Authentication required"},
		{"unauthorized", "es", "Autenticación requerida"},
		{"forbidden", "en", "Access denied"},
		{"forbidden", "es", "Acceso denegado"},
		{"not_found", "fr", "Resource not found"}, // Fallback to English
	}

	for _, tt := range tests {
		t.Run(fmt.Sprintf("%s_%s", tt.errorKey, tt.lang), func(t *testing.T) {
			message := getErrorMessage(tt.errorKey, tt.lang)
			if message != tt.expected {
				t.Errorf("Expected message %s, got %s", tt.expected, message)
			}
		})
	}
}

// Test error logging and monitoring
func TestErrorLoggingAndMonitoring(t *testing.T) {
	gin.SetMode(gin.TestMode)

	var loggedErrors []string
	mockLogger := func(level, message string) {
		loggedErrors = append(loggedErrors, fmt.Sprintf("[%s] %s", level, message))
	}

	r := gin.New()

	// Middleware to log errors
	r.Use(func(c *gin.Context) {
		c.Next()

		// Log errors based on status code
		if c.Writer.Status() >= 400 {
			errorLevel := "ERROR"
			if c.Writer.Status() < 500 {
				errorLevel = "WARN"
			}

			mockLogger(errorLevel, fmt.Sprintf("HTTP %d: %s %s",
				c.Writer.Status(), c.Request.Method, c.Request.URL.Path))
		}
	})

	r.GET("/404", func(c *gin.Context) {
		c.JSON(http.StatusNotFound, ErrorResponse{
			Error:   "not_found",
			Message: "Resource not found",
			Code:    http.StatusNotFound,
		})
	})

	r.GET("/500", func(c *gin.Context) {
		c.JSON(http.StatusInternalServerError, ErrorResponse{
			Error:   "internal_error",
			Message: "Internal server error",
			Code:    http.StatusInternalServerError,
		})
	})

	// Test 404 error logging
	req, _ := http.NewRequest("GET", "/404", nil)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)

	if w.Code != http.StatusNotFound {
		t.Errorf("Expected status %d, got %d", http.StatusNotFound, w.Code)
	}
	found := false
	for _, log := range loggedErrors {
		if strings.Contains(log, "[WARN] HTTP 404: GET /404") {
			found = true
			break
		}
	}
	if !found {
		t.Error("Expected log message '[WARN] HTTP 404: GET /404' not found")
	}

	// Test 500 error logging
	req, _ = http.NewRequest("GET", "/500", nil)
	w = httptest.NewRecorder()
	r.ServeHTTP(w, req)

	if w.Code != http.StatusInternalServerError {
		t.Errorf("Expected status %d, got %d", http.StatusInternalServerError, w.Code)
	}
	found = false
	for _, log := range loggedErrors {
		if strings.Contains(log, "[ERROR] HTTP 500: GET /500") {
			found = true
			break
		}
	}
	if !found {
		t.Error("Expected log message '[ERROR] HTTP 500: GET /500' not found")
	}
}

// Test graceful degradation
func TestGracefulDegradation(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()

	// Simulate a service that might be down
	var serviceAvailable = false

	r.GET("/with-fallback", func(c *gin.Context) {
		if !serviceAvailable {
			// Service is down, provide fallback response
			c.JSON(http.StatusOK, gin.H{
				"message":  "Service temporarily unavailable, showing cached data",
				"fallback": true,
				"data":     []string{"cached-item-1", "cached-item-2"},
			})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"message":  "Service available",
			"fallback": false,
			"data":     []string{"live-item-1", "live-item-2", "live-item-3"},
		})
	})

	// Test with service down
	req, _ := http.NewRequest("GET", "/with-fallback", nil)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Errorf("Expected status %d, got %d", http.StatusOK, w.Code)
	}

	var response map[string]interface{}
	err := json.Unmarshal(w.Body.Bytes(), &response)
	if err != nil {
		t.Fatalf("Failed to unmarshal response: %v", err)
	}

	if fallback, ok := response["fallback"].(bool); !ok || !fallback {
		t.Error("Expected fallback to be true")
	}
	if message, ok := response["message"].(string); !ok || !strings.Contains(message, "temporarily unavailable") {
		t.Error("Expected message to contain 'temporarily unavailable'")
	}

	// Test with service up
	serviceAvailable = true
	req, _ = http.NewRequest("GET", "/with-fallback", nil)
	w = httptest.NewRecorder()
	r.ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Errorf("Expected status %d, got %d", http.StatusOK, w.Code)
	}

	err = json.Unmarshal(w.Body.Bytes(), &response)
	if err != nil {
		t.Fatalf("Failed to unmarshal response: %v", err)
	}

	if fallback, ok := response["fallback"].(bool); !ok || fallback {
		t.Error("Expected fallback to be false")
	}
	if message, ok := response["message"].(string); !ok || !strings.Contains(message, "Service available") {
		t.Error("Expected message to contain 'Service available'")
	}
}
