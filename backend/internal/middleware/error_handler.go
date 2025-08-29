package middleware

import (
	"encoding/json"
	"log"
	"net/http"

	"github.com/rusik69/govnogit/backend/internal/errors"
)

// ErrorResponse represents the structure of error responses
type ErrorResponse struct {
	Error   string                 `json:"error"`
	Type    string                 `json:"type,omitempty"`
	Details map[string]interface{} `json:"details,omitempty"`
}

// ErrorHandler middleware handles application errors and returns appropriate HTTP responses
func ErrorHandler(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Create a custom ResponseWriter to capture errors
		ew := &errorResponseWriter{
			ResponseWriter: w,
			request:        r,
		}

		next.ServeHTTP(ew, r)
	})
}

type errorResponseWriter struct {
	http.ResponseWriter
	request *http.Request
}

// HandleError processes application errors and sends appropriate HTTP responses
func HandleError(w http.ResponseWriter, r *http.Request, err error) {
	if err == nil {
		return
	}

	var statusCode int
	var response ErrorResponse

	// Check if it's an AppError
	if ae, ok := err.(*errors.AppError); ok {
		statusCode = ae.StatusCode
		response = ErrorResponse{
			Error:   ae.Message,
			Type:    string(ae.Type),
			Details: ae.Details,
		}

		// Log internal errors with more details
		if ae.Type == errors.ErrorTypeInternal {
			log.Printf("Internal error in %s %s: %v", r.Method, r.URL.Path, ae.Cause)
		}
	} else {
		// Generic error handling
		statusCode = http.StatusInternalServerError
		response = ErrorResponse{
			Error: "An internal server error occurred",
			Type:  string(errors.ErrorTypeInternal),
		}
		log.Printf("Unhandled error in %s %s: %v", r.Method, r.URL.Path, err)
	}

	// Set content type and status code
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(statusCode)

	// Encode and send response
	if err := json.NewEncoder(w).Encode(response); err != nil {
		log.Printf("Failed to encode error response: %v", err)
	}
}

// SendValidationError sends a validation error response
func SendValidationError(w http.ResponseWriter, validationErr *errors.AppError) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusBadRequest)

	response := ErrorResponse{
		Error:   validationErr.Message,
		Type:    string(validationErr.Type),
		Details: validationErr.Details,
	}

	json.NewEncoder(w).Encode(response)
}

// SendAuthenticationError sends an authentication error response
func SendAuthenticationError(w http.ResponseWriter, message string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusUnauthorized)

	response := ErrorResponse{
		Error: message,
		Type:  string(errors.ErrorTypeAuthentication),
	}

	json.NewEncoder(w).Encode(response)
}

// SendAuthorizationError sends an authorization error response
func SendAuthorizationError(w http.ResponseWriter, message string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusForbidden)

	response := ErrorResponse{
		Error: message,
		Type:  string(errors.ErrorTypeAuthorization),
	}

	json.NewEncoder(w).Encode(response)
}

// SendNotFoundError sends a not found error response
func SendNotFoundError(w http.ResponseWriter, resource string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusNotFound)

	response := ErrorResponse{
		Error: resource + " not found",
		Type:  string(errors.ErrorTypeNotFound),
	}

	json.NewEncoder(w).Encode(response)
}

// SendConflictError sends a conflict error response
func SendConflictError(w http.ResponseWriter, message string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusConflict)

	response := ErrorResponse{
		Error: message,
		Type:  string(errors.ErrorTypeConflict),
	}

	json.NewEncoder(w).Encode(response)
}

// SendInternalError sends an internal server error response
func SendInternalError(w http.ResponseWriter) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusInternalServerError)

	response := ErrorResponse{
		Error: "An internal server error occurred",
		Type:  string(errors.ErrorTypeInternal),
	}

	json.NewEncoder(w).Encode(response)
}