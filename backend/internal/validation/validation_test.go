package validation

import (
	"testing"

	"github.com/rusik69/govnogit/backend/internal/errors"
)

func TestValidator_Required(t *testing.T) {
	v := NewValidator()

	// Test empty string
	v.Required("username", "", "Username")
	if !v.HasErrors() {
		t.Error("Expected validation error for empty required field")
	}

	// Test whitespace only
	v = NewValidator()
	v.Required("username", "   ", "Username")
	if !v.HasErrors() {
		t.Error("Expected validation error for whitespace-only required field")
	}

	// Test valid value
	v = NewValidator()
	v.Required("username", "testuser", "Username")
	if v.HasErrors() {
		t.Error("Expected no validation error for valid required field")
	}
}

func TestValidator_MinLength(t *testing.T) {
	v := NewValidator()

	// Test too short
	v.MinLength("password", "123", "Password", 8)
	if !v.HasErrors() {
		t.Error("Expected validation error for too short field")
	}

	// Test exact minimum
	v = NewValidator()
	v.MinLength("password", "12345678", "Password", 8)
	if v.HasErrors() {
		t.Error("Expected no validation error for exact minimum length")
	}

	// Test longer than minimum
	v = NewValidator()
	v.MinLength("password", "123456789", "Password", 8)
	if v.HasErrors() {
		t.Error("Expected no validation error for longer than minimum")
	}
}

func TestValidator_MaxLength(t *testing.T) {
	v := NewValidator()

	// Test too long
	v.MaxLength("bio", "This is a very long bio that exceeds the maximum length", "Bio", 20)
	if !v.HasErrors() {
		t.Error("Expected validation error for too long field")
	}

	// Test exact maximum
	v = NewValidator()
	v.MaxLength("bio", "Exactly 20 chars...", "Bio", 20)
	if v.HasErrors() {
		t.Error("Expected no validation error for exact maximum length")
	}

	// Test shorter than maximum
	v = NewValidator()
	v.MaxLength("bio", "Short bio", "Bio", 20)
	if v.HasErrors() {
		t.Error("Expected no validation error for shorter than maximum")
	}
}

func TestValidator_Email(t *testing.T) {
	v := NewValidator()

	// Test invalid email
	v.Email("email", "invalid-email", "Email")
	if !v.HasErrors() {
		t.Error("Expected validation error for invalid email")
	}

	// Test valid email
	v = NewValidator()
	v.Email("email", "test@example.com", "Email")
	if v.HasErrors() {
		t.Error("Expected no validation error for valid email")
	}

	// Test empty email (should be valid if not required)
	v = NewValidator()
	v.Email("email", "", "Email")
	if v.HasErrors() {
		t.Error("Expected no validation error for empty email when not required")
	}
}

func TestValidator_Username(t *testing.T) {
	v := NewValidator()

	// Test too short
	v.Username("username", "ab")
	if !v.HasErrors() {
		t.Error("Expected validation error for too short username")
	}

	// Test too long
	v = NewValidator()
	v.Username("username", "this_is_a_very_long_username_that_exceeds_limit")
	if !v.HasErrors() {
		t.Error("Expected validation error for too long username")
	}

	// Test invalid characters
	v = NewValidator()
	v.Username("username", "user@name")
	if !v.HasErrors() {
		t.Error("Expected validation error for invalid characters in username")
	}

	// Test starting with hyphen
	v = NewValidator()
	v.Username("username", "-username")
	if !v.HasErrors() {
		t.Error("Expected validation error for username starting with hyphen")
	}

	// Test ending with underscore
	v = NewValidator()
	v.Username("username", "username_")
	if !v.HasErrors() {
		t.Error("Expected validation error for username ending with underscore")
	}

	// Test valid username
	v = NewValidator()
	v.Username("username", "valid_user-123")
	if v.HasErrors() {
		t.Error("Expected no validation error for valid username")
	}
}

func TestValidator_Password(t *testing.T) {
	v := NewValidator()

	// Test too short
	v.Password("password", "short")
	if !v.HasErrors() {
		t.Error("Expected validation error for too short password")
	}

	// Test missing uppercase
	v = NewValidator()
	v.Password("password", "lowercase123!")
	if !v.HasErrors() {
		t.Error("Expected validation error for password missing uppercase")
	}

	// Test missing lowercase
	v = NewValidator()
	v.Password("password", "UPPERCASE123!")
	if !v.HasErrors() {
		t.Error("Expected validation error for password missing lowercase")
	}

	// Test missing digit
	v = NewValidator()
	v.Password("password", "Password!")
	if !v.HasErrors() {
		t.Error("Expected validation error for password missing digit")
	}

	// Test missing special character
	v = NewValidator()
	v.Password("password", "Password123")
	if !v.HasErrors() {
		t.Error("Expected validation error for password missing special character")
	}

	// Test valid password
	v = NewValidator()
	v.Password("password", "ValidPass123!")
	if v.HasErrors() {
		t.Error("Expected no validation error for valid password")
	}
}

func TestValidator_OrganizationName(t *testing.T) {
	v := NewValidator()

	// Test too short
	v.OrganizationName("name", "ab")
	if !v.HasErrors() {
		t.Error("Expected validation error for too short organization name")
	}

	// Test too long
	v = NewValidator()
	v.OrganizationName("name", "this-is-a-very-long-organization-name-that-exceeds-the-limit")
	if !v.HasErrors() {
		t.Error("Expected validation error for too long organization name")
	}

	// Test invalid characters
	v = NewValidator()
	v.OrganizationName("name", "org_name")
	if !v.HasErrors() {
		t.Error("Expected validation error for invalid characters in organization name")
	}

	// Test starting with hyphen
	v = NewValidator()
	v.OrganizationName("name", "-orgname")
	if !v.HasErrors() {
		t.Error("Expected validation error for organization name starting with hyphen")
	}

	// Test ending with hyphen
	v = NewValidator()
	v.OrganizationName("name", "orgname-")
	if !v.HasErrors() {
		t.Error("Expected validation error for organization name ending with hyphen")
	}

	// Test valid organization name
	v = NewValidator()
	v.OrganizationName("name", "valid-org-123")
	if v.HasErrors() {
		t.Error("Expected no validation error for valid organization name")
	}
}

func TestValidator_URL(t *testing.T) {
	v := NewValidator()

	// Test invalid URL
	v.URL("website", "not-a-url", "Website")
	if !v.HasErrors() {
		t.Error("Expected validation error for invalid URL")
	}

	// Test valid HTTP URL
	v = NewValidator()
	v.URL("website", "http://example.com", "Website")
	if v.HasErrors() {
		t.Error("Expected no validation error for valid HTTP URL")
	}

	// Test valid HTTPS URL
	v = NewValidator()
	v.URL("website", "https://example.com", "Website")
	if v.HasErrors() {
		t.Error("Expected no validation error for valid HTTPS URL")
	}

	// Test empty URL (should be valid if not required)
	v = NewValidator()
	v.URL("website", "", "Website")
	if v.HasErrors() {
		t.Error("Expected no validation error for empty URL when not required")
	}
}

func TestValidator_RepositoryName(t *testing.T) {
	v := NewValidator()

	// Test empty name (should pass since empty check is handled by Required rule)
	v.RepositoryName("name", "")
	if v.HasErrors() {
		t.Error("Expected no validation error for empty repository name (handled by Required rule)")
	}

	// Test too long
	v = NewValidator()
	longName := make([]byte, 101)
	for i := range longName {
		longName[i] = 'a'
	}
	v.RepositoryName("name", string(longName))
	if !v.HasErrors() {
		t.Error("Expected validation error for too long repository name")
	}

	// Test invalid characters
	v = NewValidator()
	v.RepositoryName("name", "repo@name")
	if !v.HasErrors() {
		t.Error("Expected validation error for invalid characters in repository name")
	}

	// Test starting with dot
	v = NewValidator()
	v.RepositoryName("name", ".reponame")
	if !v.HasErrors() {
		t.Error("Expected validation error for repository name starting with dot")
	}

	// Test valid repository name
	v = NewValidator()
	v.RepositoryName("name", "valid-repo_name.123")
	if v.HasErrors() {
		t.Error("Expected no validation error for valid repository name")
	}
}

func TestValidateUserCreate(t *testing.T) {
	// Test valid user data
	err := ValidateUserCreate("testuser", "test@example.com", "ValidPass123!", "Test User")
	if err != nil {
		t.Errorf("Expected no validation error for valid user data, got: %v", err)
	}

	// Test missing required fields
	err = ValidateUserCreate("", "", "", "")
	if err == nil {
		t.Error("Expected validation error for missing required fields")
	}

	if err.Type != errors.ErrorTypeValidation {
		t.Errorf("Expected validation error type, got: %s", err.Type)
	}

	// Test invalid email
	err = ValidateUserCreate("testuser", "invalid-email", "ValidPass123!", "Test User")
	if err == nil {
		t.Error("Expected validation error for invalid email")
	}

	// Test weak password
	err = ValidateUserCreate("testuser", "test@example.com", "weak", "Test User")
	if err == nil {
		t.Error("Expected validation error for weak password")
	}
}

func TestValidateUserUpdate(t *testing.T) {
	// Test valid update data
	err := ValidateUserUpdate("test@example.com", "Test User", "Bio", "Location", "https://example.com")
	if err != nil {
		t.Errorf("Expected no validation error for valid update data, got: %v", err)
	}

	// Test invalid email
	err = ValidateUserUpdate("invalid-email", "Test User", "Bio", "Location", "https://example.com")
	if err == nil {
		t.Error("Expected validation error for invalid email")
	}

	// Test invalid URL
	err = ValidateUserUpdate("test@example.com", "Test User", "Bio", "Location", "not-a-url")
	if err == nil {
		t.Error("Expected validation error for invalid URL")
	}

	// Test too long fields
	longString := make([]byte, 501)
	for i := range longString {
		longString[i] = 'a'
	}
	err = ValidateUserUpdate("test@example.com", "Test User", string(longString), "Location", "https://example.com")
	if err == nil {
		t.Error("Expected validation error for too long bio")
	}
}

func TestValidateOrganizationCreate(t *testing.T) {
	// Test valid organization data
	err := ValidateOrganizationCreate("test-org", "Test Organization", "Description", "https://example.com")
	if err != nil {
		t.Errorf("Expected no validation error for valid organization data, got: %v", err)
	}

	// Test missing required fields
	err = ValidateOrganizationCreate("", "", "", "")
	if err == nil {
		t.Error("Expected validation error for missing required fields")
	}

	// Test invalid organization name
	err = ValidateOrganizationCreate("ab", "Test Organization", "Description", "https://example.com")
	if err == nil {
		t.Error("Expected validation error for too short organization name")
	}
}

func TestValidateRepositoryCreate(t *testing.T) {
	// Test valid repository data
	err := ValidateRepositoryCreate("test-repo", "Test repository description")
	if err != nil {
		t.Errorf("Expected no validation error for valid repository data, got: %v", err)
	}

	// Test missing required fields
	err = ValidateRepositoryCreate("", "")
	if err == nil {
		t.Error("Expected validation error for missing repository name")
	}

	// Test invalid repository name
	err = ValidateRepositoryCreate(".invalid", "Description")
	if err == nil {
		t.Error("Expected validation error for invalid repository name")
	}
}