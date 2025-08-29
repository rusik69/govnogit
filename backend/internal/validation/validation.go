package validation

import (
	"fmt"
	"net/mail"
	"regexp"
	"strings"
	"unicode"

	"github.com/rusik69/govnogit/backend/internal/errors"
)

// Validator provides validation functionality
type Validator struct {
	errors errors.ValidationErrors
}

// NewValidator creates a new validator instance
func NewValidator() *Validator {
	return &Validator{
		errors: make(errors.ValidationErrors),
	}
}

// AddError adds a validation error for a field
func (v *Validator) AddError(field, message string) {
	v.errors.AddError(field, message)
}

// HasErrors returns true if there are validation errors
func (v *Validator) HasErrors() bool {
	return v.errors.HasErrors()
}

// GetErrors returns the validation errors as an AppError
func (v *Validator) GetErrors() *errors.AppError {
	return v.errors.ToAppError()
}

// Required validates that a field is not empty
func (v *Validator) Required(field, value, fieldName string) {
	if strings.TrimSpace(value) == "" {
		v.AddError(field, fmt.Sprintf("%s is required", fieldName))
	}
}

// MinLength validates minimum string length
func (v *Validator) MinLength(field, value, fieldName string, min int) {
	if len(strings.TrimSpace(value)) < min {
		v.AddError(field, fmt.Sprintf("%s must be at least %d characters long", fieldName, min))
	}
}

// MaxLength validates maximum string length
func (v *Validator) MaxLength(field, value, fieldName string, max int) {
	if len(value) > max {
		v.AddError(field, fmt.Sprintf("%s must be no more than %d characters long", fieldName, max))
	}
}

// Email validates email format
func (v *Validator) Email(field, value, fieldName string) {
	if value != "" {
		if _, err := mail.ParseAddress(value); err != nil {
			v.AddError(field, fmt.Sprintf("%s must be a valid email address", fieldName))
		}
	}
}

// Username validates username format
func (v *Validator) Username(field, value string) {
	if value == "" {
		return
	}

	// Username must be 3-30 characters, alphanumeric with hyphens and underscores
	if len(value) < 3 || len(value) > 30 {
		v.AddError(field, "Username must be between 3 and 30 characters")
		return
	}

	matched, _ := regexp.MatchString(`^[a-zA-Z0-9_-]+$`, value)
	if !matched {
		v.AddError(field, "Username can only contain letters, numbers, hyphens, and underscores")
		return
	}

	// Cannot start or end with hyphen or underscore
	if strings.HasPrefix(value, "-") || strings.HasPrefix(value, "_") ||
		strings.HasSuffix(value, "-") || strings.HasSuffix(value, "_") {
		v.AddError(field, "Username cannot start or end with hyphen or underscore")
	}
}

// Password validates password strength
func (v *Validator) Password(field, value string) {
	if value == "" {
		return
	}

	if len(value) < 8 {
		v.AddError(field, "Password must be at least 8 characters long")
		return
	}

	if len(value) > 128 {
		v.AddError(field, "Password must be no more than 128 characters long")
		return
	}

	var hasUpper, hasLower, hasDigit, hasSpecial bool
	for _, char := range value {
		switch {
		case unicode.IsUpper(char):
			hasUpper = true
		case unicode.IsLower(char):
			hasLower = true
		case unicode.IsDigit(char):
			hasDigit = true
		case unicode.IsPunct(char) || unicode.IsSymbol(char):
			hasSpecial = true
		}
	}

	if !hasUpper {
		v.AddError(field, "Password must contain at least one uppercase letter")
	}
	if !hasLower {
		v.AddError(field, "Password must contain at least one lowercase letter")
	}
	if !hasDigit {
		v.AddError(field, "Password must contain at least one digit")
	}
	if !hasSpecial {
		v.AddError(field, "Password must contain at least one special character")
	}
}

// OrganizationName validates organization name format
func (v *Validator) OrganizationName(field, value string) {
	if value == "" {
		return
	}

	// Organization name must be 3-50 characters, alphanumeric with hyphens
	if len(value) < 3 || len(value) > 50 {
		v.AddError(field, "Organization name must be between 3 and 50 characters")
		return
	}

	matched, _ := regexp.MatchString(`^[a-zA-Z0-9-]+$`, value)
	if !matched {
		v.AddError(field, "Organization name can only contain letters, numbers, and hyphens")
		return
	}

	// Cannot start or end with hyphen
	if strings.HasPrefix(value, "-") || strings.HasSuffix(value, "-") {
		v.AddError(field, "Organization name cannot start or end with hyphen")
	}
}

// URL validates URL format
func (v *Validator) URL(field, value, fieldName string) {
	if value == "" {
		return
	}

	urlPattern := `^https?://[^\s/$.?#].[^\s]*$`
	matched, _ := regexp.MatchString(urlPattern, value)
	if !matched {
		v.AddError(field, fmt.Sprintf("%s must be a valid URL", fieldName))
	}
}

// Role validates user or organization role
func (v *Validator) Role(field, value string, validRoles []string) {
	if value == "" {
		return
	}

	for _, role := range validRoles {
		if value == role {
			return
		}
	}

	v.AddError(field, fmt.Sprintf("Role must be one of: %s", strings.Join(validRoles, ", ")))
}

// RepositoryName validates repository name format
func (v *Validator) RepositoryName(field, value string) {
	if value == "" {
		return
	}

	// Repository name must be 1-100 characters, alphanumeric with hyphens, underscores, and dots
	if len(value) < 1 || len(value) > 100 {
		v.AddError(field, "Repository name must be between 1 and 100 characters")
		return
	}

	matched, _ := regexp.MatchString(`^[a-zA-Z0-9._-]+$`, value)
	if !matched {
		v.AddError(field, "Repository name can only contain letters, numbers, dots, hyphens, and underscores")
		return
	}

	// Cannot start with dot
	if strings.HasPrefix(value, ".") {
		v.AddError(field, "Repository name cannot start with a dot")
	}
}

// ValidateUserCreate validates user creation data
func ValidateUserCreate(username, email, password, fullName string) *errors.AppError {
	v := NewValidator()

	v.Required("username", username, "Username")
	v.Username("username", username)

	v.Required("email", email, "Email")
	v.Email("email", email, "Email")

	v.Required("password", password, "Password")
	v.Password("password", password)

	v.MaxLength("full_name", fullName, "Full name", 100)

	return v.GetErrors()
}

// ValidateUserUpdate validates user update data
func ValidateUserUpdate(email, fullName, bio, location, website string) *errors.AppError {
	v := NewValidator()

	if email != "" {
		v.Email("email", email, "Email")
	}

	v.MaxLength("full_name", fullName, "Full name", 100)
	v.MaxLength("bio", bio, "Bio", 500)
	v.MaxLength("location", location, "Location", 100)

	if website != "" {
		v.URL("website", website, "Website")
	}

	return v.GetErrors()
}

// ValidateOrganizationCreate validates organization creation data
func ValidateOrganizationCreate(name, displayName, description, website string) *errors.AppError {
	v := NewValidator()

	v.Required("name", name, "Organization name")
	v.OrganizationName("name", name)

	v.Required("display_name", displayName, "Display name")
	v.MaxLength("display_name", displayName, "Display name", 100)

	v.MaxLength("description", description, "Description", 500)

	if website != "" {
		v.URL("website", website, "Website")
	}

	return v.GetErrors()
}

// ValidateRepositoryCreate validates repository creation data
func ValidateRepositoryCreate(name, description string) *errors.AppError {
	v := NewValidator()

	v.Required("name", name, "Repository name")
	v.RepositoryName("name", name)

	v.MaxLength("description", description, "Description", 500)

	return v.GetErrors()
}