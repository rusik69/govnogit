package errors

import (
	"net/http"
	"testing"
)

func TestNewValidationError(t *testing.T) {
	details := map[string]interface{}{
		"fields": map[string][]string{
			"username": {"Username is required"},
			"email":    {"Invalid email format"},
		},
	}

	err := NewValidationError("Validation failed", details)

	if err.Type != ErrorTypeValidation {
		t.Errorf("Expected error type %s, got %s", ErrorTypeValidation, err.Type)
	}

	if err.StatusCode != http.StatusBadRequest {
		t.Errorf("Expected status code %d, got %d", http.StatusBadRequest, err.StatusCode)
	}

	if err.Message != "Validation failed" {
		t.Errorf("Expected message 'Validation failed', got '%s'", err.Message)
	}

	if err.Details == nil {
		t.Error("Expected details to be set")
	}
}

func TestNewAuthenticationError(t *testing.T) {
	err := NewAuthenticationError("Invalid credentials")

	if err.Type != ErrorTypeAuthentication {
		t.Errorf("Expected error type %s, got %s", ErrorTypeAuthentication, err.Type)
	}

	if err.StatusCode != http.StatusUnauthorized {
		t.Errorf("Expected status code %d, got %d", http.StatusUnauthorized, err.StatusCode)
	}

	if err.Message != "Invalid credentials" {
		t.Errorf("Expected message 'Invalid credentials', got '%s'", err.Message)
	}
}

func TestNewAuthorizationError(t *testing.T) {
	err := NewAuthorizationError("Access denied")

	if err.Type != ErrorTypeAuthorization {
		t.Errorf("Expected error type %s, got %s", ErrorTypeAuthorization, err.Type)
	}

	if err.StatusCode != http.StatusForbidden {
		t.Errorf("Expected status code %d, got %d", http.StatusForbidden, err.StatusCode)
	}
}

func TestNewNotFoundError(t *testing.T) {
	err := NewNotFoundError("User")

	if err.Type != ErrorTypeNotFound {
		t.Errorf("Expected error type %s, got %s", ErrorTypeNotFound, err.Type)
	}

	if err.StatusCode != http.StatusNotFound {
		t.Errorf("Expected status code %d, got %d", http.StatusNotFound, err.StatusCode)
	}

	if err.Message != "User not found" {
		t.Errorf("Expected message 'User not found', got '%s'", err.Message)
	}
}

func TestNewConflictError(t *testing.T) {
	err := NewConflictError("Username already exists")

	if err.Type != ErrorTypeConflict {
		t.Errorf("Expected error type %s, got %s", ErrorTypeConflict, err.Type)
	}

	if err.StatusCode != http.StatusConflict {
		t.Errorf("Expected status code %d, got %d", http.StatusConflict, err.StatusCode)
	}
}

func TestNewInternalError(t *testing.T) {
	cause := &AppError{Message: "Database connection failed"}
	err := NewInternalError("Internal server error", cause)

	if err.Type != ErrorTypeInternal {
		t.Errorf("Expected error type %s, got %s", ErrorTypeInternal, err.Type)
	}

	if err.StatusCode != http.StatusInternalServerError {
		t.Errorf("Expected status code %d, got %d", http.StatusInternalServerError, err.StatusCode)
	}

	if err.Cause != cause {
		t.Error("Expected cause to be set")
	}
}

func TestAppErrorError(t *testing.T) {
	// Test without cause
	err := NewValidationError("Validation failed", nil)
	expected := "Validation failed"
	if err.Error() != expected {
		t.Errorf("Expected error string '%s', got '%s'", expected, err.Error())
	}

	// Test with cause
	cause := &AppError{Message: "Database error"}
	err = NewInternalError("Internal error", cause)
	expected = "Internal error: Database error"
	if err.Error() != expected {
		t.Errorf("Expected error string '%s', got '%s'", expected, err.Error())
	}
}

func TestValidationErrors(t *testing.T) {
	ve := make(ValidationErrors)

	// Test empty validation errors
	if ve.HasErrors() {
		t.Error("Expected no errors for empty ValidationErrors")
	}

	// Add errors
	ve.AddError("username", "Username is required")
	ve.AddError("username", "Username must be at least 3 characters")
	ve.AddError("email", "Invalid email format")

	if !ve.HasErrors() {
		t.Error("Expected errors after adding validation errors")
	}

	// Check username errors
	usernameErrors := ve["username"]
	if len(usernameErrors) != 2 {
		t.Errorf("Expected 2 username errors, got %d", len(usernameErrors))
	}

	// Check email errors
	emailErrors := ve["email"]
	if len(emailErrors) != 1 {
		t.Errorf("Expected 1 email error, got %d", len(emailErrors))
	}

	// Test ToAppError
	appErr := ve.ToAppError()
	if appErr == nil {
		t.Error("Expected AppError from ValidationErrors")
	}

	if appErr.Type != ErrorTypeValidation {
		t.Errorf("Expected error type %s, got %s", ErrorTypeValidation, appErr.Type)
	}

	if appErr.Details == nil {
		t.Error("Expected details to be set in AppError")
	}

	fields, ok := appErr.Details["fields"].(map[string][]string)
	if !ok {
		t.Error("Expected fields in details")
	}

	if len(fields["username"]) != 2 {
		t.Errorf("Expected 2 username errors in AppError details, got %d", len(fields["username"]))
	}
}

func TestValidationErrorsToAppErrorEmpty(t *testing.T) {
	ve := make(ValidationErrors)
	appErr := ve.ToAppError()

	if appErr != nil {
		t.Error("Expected nil AppError for empty ValidationErrors")
	}
}

func TestErrorConstants(t *testing.T) {
	// Test that error message constants are not empty
	constants := []string{
		ErrMsgInvalidCredentials,
		ErrMsgAccessDenied,
		ErrMsgInsufficientPermissions,
		ErrMsgUserNotFound,
		ErrMsgOrganizationNotFound,
		ErrMsgRepositoryNotFound,
		ErrMsgInvalidToken,
		ErrMsgEmailAlreadyExists,
		ErrMsgUsernameAlreadyExists,
		ErrMsgOrganizationNameExists,
		ErrMsgInvalidInvitation,
		ErrMsgAlreadyMember,
		ErrMsgCannotRemoveOwner,
		ErrMsgCannotDeleteLastAdmin,
	}

	for _, constant := range constants {
		if constant == "" {
			t.Error("Error message constant should not be empty")
		}
	}
}