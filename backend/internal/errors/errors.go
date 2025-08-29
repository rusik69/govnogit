package errors

import (
	"fmt"
	"net/http"
)

// ErrorType represents different categories of errors
type ErrorType string

const (
	ErrorTypeValidation    ErrorType = "validation"
	ErrorTypeAuthentication ErrorType = "authentication"
	ErrorTypeAuthorization ErrorType = "authorization"
	ErrorTypeNotFound      ErrorType = "not_found"
	ErrorTypeConflict      ErrorType = "conflict"
	ErrorTypeInternal      ErrorType = "internal"
	ErrorTypeRateLimit     ErrorType = "rate_limit"
)

// AppError represents a structured application error
type AppError struct {
	Type       ErrorType              `json:"type"`
	Message    string                 `json:"message"`
	Details    map[string]interface{} `json:"details,omitempty"`
	StatusCode int                    `json:"-"`
	Cause      error                  `json:"-"`
}

func (e *AppError) Error() string {
	if e.Cause != nil {
		return fmt.Sprintf("%s: %v", e.Message, e.Cause)
	}
	return e.Message
}

// NewValidationError creates a validation error
func NewValidationError(message string, details map[string]interface{}) *AppError {
	return &AppError{
		Type:       ErrorTypeValidation,
		Message:    message,
		Details:    details,
		StatusCode: http.StatusBadRequest,
	}
}

// NewAuthenticationError creates an authentication error
func NewAuthenticationError(message string) *AppError {
	return &AppError{
		Type:       ErrorTypeAuthentication,
		Message:    message,
		StatusCode: http.StatusUnauthorized,
	}
}

// NewAuthorizationError creates an authorization error
func NewAuthorizationError(message string) *AppError {
	return &AppError{
		Type:       ErrorTypeAuthorization,
		Message:    message,
		StatusCode: http.StatusForbidden,
	}
}

// NewNotFoundError creates a not found error
func NewNotFoundError(resource string) *AppError {
	return &AppError{
		Type:       ErrorTypeNotFound,
		Message:    fmt.Sprintf("%s not found", resource),
		StatusCode: http.StatusNotFound,
	}
}

// NewConflictError creates a conflict error
func NewConflictError(message string) *AppError {
	return &AppError{
		Type:       ErrorTypeConflict,
		Message:    message,
		StatusCode: http.StatusConflict,
	}
}

// NewInternalError creates an internal server error
func NewInternalError(message string, cause error) *AppError {
	return &AppError{
		Type:       ErrorTypeInternal,
		Message:    message,
		StatusCode: http.StatusInternalServerError,
		Cause:      cause,
	}
}

// NewRateLimitError creates a rate limit error
func NewRateLimitError(message string) *AppError {
	return &AppError{
		Type:       ErrorTypeRateLimit,
		Message:    message,
		StatusCode: http.StatusTooManyRequests,
	}
}

// ValidationErrors represents field-specific validation errors
type ValidationErrors map[string][]string

// AddError adds a validation error for a specific field
func (v ValidationErrors) AddError(field, message string) {
	if v[field] == nil {
		v[field] = make([]string, 0)
	}
	v[field] = append(v[field], message)
}

// HasErrors returns true if there are any validation errors
func (v ValidationErrors) HasErrors() bool {
	return len(v) > 0
}

// ToAppError converts validation errors to an AppError
func (v ValidationErrors) ToAppError() *AppError {
	if !v.HasErrors() {
		return nil
	}
	
	details := make(map[string]interface{})
	details["fields"] = map[string][]string(v)
	
	return NewValidationError("Validation failed", details)
}

// Common error messages
const (
	ErrMsgInvalidCredentials     = "Invalid username or password"
	ErrMsgAccessDenied          = "Access denied"
	ErrMsgInsufficientPermissions = "Insufficient permissions to perform this action"
	ErrMsgUserNotFound          = "User not found"
	ErrMsgOrganizationNotFound  = "Organization not found"
	ErrMsgRepositoryNotFound    = "Repository not found"
	ErrMsgInvalidToken          = "Invalid or expired token"
	ErrMsgEmailAlreadyExists    = "Email address already exists"
	ErrMsgUsernameAlreadyExists = "Username already exists"
	ErrMsgOrganizationNameExists = "Organization name already exists"
	ErrMsgInvalidInvitation     = "Invalid or expired invitation"
	ErrMsgAlreadyMember         = "User is already a member of this organization"
	ErrMsgCannotRemoveOwner     = "Cannot remove the organization owner"
	ErrMsgCannotDeleteLastAdmin = "Cannot delete the last administrator"
)