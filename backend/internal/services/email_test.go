package services

import (
	"os"
	"strings"
	"testing"
	"time"
)

func TestNewEmailService(t *testing.T) {
	service := NewEmailService()
	
	if service == nil {
		t.Fatal("Expected email service to be created")
	}
	
	// Test default values
	if service.smtpHost != "localhost" {
		t.Errorf("Expected default SMTP host to be 'localhost', got %s", service.smtpHost)
	}
	
	if service.smtpPort != "587" {
		t.Errorf("Expected default SMTP port to be '587', got %s", service.smtpPort)
	}
	
	if service.fromEmail != "noreply@govnogit.local" {
		t.Errorf("Expected default from email to be 'noreply@govnogit.local', got %s", service.fromEmail)
	}
}

func TestEmailServiceWithEnvironmentVariables(t *testing.T) {
	// Set environment variables
	os.Setenv("SMTP_HOST", "smtp.example.com")
	os.Setenv("SMTP_PORT", "465")
	os.Setenv("SMTP_USERNAME", "testuser")
	os.Setenv("SMTP_PASSWORD", "testpass")
	os.Setenv("FROM_EMAIL", "test@example.com")
	os.Setenv("FROM_NAME", "Test Service")
	os.Setenv("BASE_URL", "https://example.com")
	
	defer func() {
		// Clean up environment variables
		os.Unsetenv("SMTP_HOST")
		os.Unsetenv("SMTP_PORT")
		os.Unsetenv("SMTP_USERNAME")
		os.Unsetenv("SMTP_PASSWORD")
		os.Unsetenv("FROM_EMAIL")
		os.Unsetenv("FROM_NAME")
		os.Unsetenv("BASE_URL")
	}()
	
	service := NewEmailService()
	
	if service.smtpHost != "smtp.example.com" {
		t.Errorf("Expected SMTP host to be 'smtp.example.com', got %s", service.smtpHost)
	}
	
	if service.smtpPort != "465" {
		t.Errorf("Expected SMTP port to be '465', got %s", service.smtpPort)
	}
	
	if service.smtpUsername != "testuser" {
		t.Errorf("Expected SMTP username to be 'testuser', got %s", service.smtpUsername)
	}
	
	if service.fromEmail != "test@example.com" {
		t.Errorf("Expected from email to be 'test@example.com', got %s", service.fromEmail)
	}
	
	if service.fromName != "Test Service" {
		t.Errorf("Expected from name to be 'Test Service', got %s", service.fromName)
	}
	
	if service.baseURL != "https://example.com" {
		t.Errorf("Expected base URL to be 'https://example.com', got %s", service.baseURL)
	}
}

func TestRenderInvitationHTML(t *testing.T) {
	service := NewEmailService()
	
	data := InvitationEmailData{
		InviteeEmail:     "test@example.com",
		InviterName:      "John Doe",
		OrganizationName: "Test Organization",
		Role:             "developer",
		Token:            "abc123",
		AcceptURL:        "https://example.com/invitations/accept/abc123",
		ExpiresAt:        "January 15, 2024 at 3:00 PM",
		Message:          "Welcome to our team!",
	}
	
	html, err := service.renderInvitationHTML(data)
	if err != nil {
		t.Fatalf("Failed to render invitation HTML: %v", err)
	}
	
	// Check that all data is included in the HTML
	if !strings.Contains(html, data.InviterName) {
		t.Error("HTML should contain inviter name")
	}
	
	if !strings.Contains(html, data.OrganizationName) {
		t.Error("HTML should contain organization name")
	}
	
	if !strings.Contains(html, data.Role) {
		t.Error("HTML should contain role")
	}
	
	if !strings.Contains(html, data.AcceptURL) {
		t.Error("HTML should contain accept URL")
	}
	
	if !strings.Contains(html, data.ExpiresAt) {
		t.Error("HTML should contain expiration date")
	}
	
	if !strings.Contains(html, data.Message) {
		t.Error("HTML should contain personal message")
	}
	
	// Check for proper HTML structure
	if !strings.Contains(html, "<!DOCTYPE html>") {
		t.Error("HTML should have proper DOCTYPE")
	}
	
	if !strings.Contains(html, "<html>") {
		t.Error("HTML should have html tag")
	}
	
	if !strings.Contains(html, "</html>") {
		t.Error("HTML should have closing html tag")
	}
}

func TestRenderInvitationText(t *testing.T) {
	service := NewEmailService()
	
	data := InvitationEmailData{
		InviteeEmail:     "test@example.com",
		InviterName:      "John Doe",
		OrganizationName: "Test Organization",
		Role:             "developer",
		Token:            "abc123",
		AcceptURL:        "https://example.com/invitations/accept/abc123",
		ExpiresAt:        "January 15, 2024 at 3:00 PM",
		Message:          "Welcome to our team!",
	}
	
	text := service.renderInvitationText(data)
	
	// Check that all data is included in the text
	if !strings.Contains(text, data.InviterName) {
		t.Error("Text should contain inviter name")
	}
	
	if !strings.Contains(text, data.OrganizationName) {
		t.Error("Text should contain organization name")
	}
	
	if !strings.Contains(text, data.Role) {
		t.Error("Text should contain role")
	}
	
	if !strings.Contains(text, data.AcceptURL) {
		t.Error("Text should contain accept URL")
	}
	
	if !strings.Contains(text, data.ExpiresAt) {
		t.Error("Text should contain expiration date")
	}
	
	if !strings.Contains(text, data.Message) {
		t.Error("Text should contain personal message")
	}
	
	// Check for proper text structure
	if !strings.Contains(text, "You're invited to join") {
		t.Error("Text should have invitation greeting")
	}
	
	if !strings.Contains(text, "To accept this invitation") {
		t.Error("Text should have acceptance instructions")
	}
}

func TestRenderWelcomeHTML(t *testing.T) {
	service := NewEmailService()
	
	data := WelcomeEmailData{
		UserName:         "Jane Smith",
		OrganizationName: "Test Organization",
		Role:             "maintainer",
		OrganizationURL:  "https://example.com/organizations/1",
		InviterName:      "John Doe",
	}
	
	html, err := service.renderWelcomeHTML(data)
	if err != nil {
		t.Fatalf("Failed to render welcome HTML: %v", err)
	}
	
	// Check that all data is included in the HTML
	if !strings.Contains(html, data.UserName) {
		t.Error("HTML should contain user name")
	}
	
	if !strings.Contains(html, data.OrganizationName) {
		t.Error("HTML should contain organization name")
	}
	
	if !strings.Contains(html, data.Role) {
		t.Error("HTML should contain role")
	}
	
	if !strings.Contains(html, data.OrganizationURL) {
		t.Error("HTML should contain organization URL")
	}
	
	if !strings.Contains(html, data.InviterName) {
		t.Error("HTML should contain inviter name")
	}
	
	// Check for welcome-specific content
	if !strings.Contains(html, "Welcome to") {
		t.Error("HTML should have welcome message")
	}
	
	if !strings.Contains(html, "You can now:") {
		t.Error("HTML should have capabilities list")
	}
}

func TestRenderWelcomeText(t *testing.T) {
	service := NewEmailService()
	
	data := WelcomeEmailData{
		UserName:         "Jane Smith",
		OrganizationName: "Test Organization",
		Role:             "maintainer",
		OrganizationURL:  "https://example.com/organizations/1",
		InviterName:      "John Doe",
	}
	
	text := service.renderWelcomeText(data)
	
	// Check that all data is included in the text
	if !strings.Contains(text, data.UserName) {
		t.Error("Text should contain user name")
	}
	
	if !strings.Contains(text, data.OrganizationName) {
		t.Error("Text should contain organization name")
	}
	
	if !strings.Contains(text, data.Role) {
		t.Error("Text should contain role")
	}
	
	if !strings.Contains(text, data.OrganizationURL) {
		t.Error("Text should contain organization URL")
	}
	
	if !strings.Contains(text, data.InviterName) {
		t.Error("Text should contain inviter name")
	}
	
	// Check for welcome-specific content
	if !strings.Contains(text, "Welcome to") {
		t.Error("Text should have welcome message")
	}
	
	if !strings.Contains(text, "You can now:") {
		t.Error("Text should have capabilities list")
	}
}

func TestIsConfigured(t *testing.T) {
	// Test unconfigured service
	service := &EmailService{
		smtpHost:     "",
		smtpUsername: "",
		smtpPassword: "",
	}
	
	if service.isConfigured() {
		t.Error("Service should not be configured with empty values")
	}
	
	// Test partially configured service
	service.smtpHost = "smtp.example.com"
	if service.isConfigured() {
		t.Error("Service should not be configured with missing username and password")
	}
	
	// Test fully configured service
	service.smtpUsername = "user"
	service.smtpPassword = "pass"
	if !service.isConfigured() {
		t.Error("Service should be configured with all required values")
	}
}

func TestSendOrganizationInvitation(t *testing.T) {
	// Test with unconfigured service (should not fail, just log)
	service := NewEmailService()
	
	data := InvitationEmailData{
		InviteeEmail:     "test@example.com",
		InviterName:      "John Doe",
		OrganizationName: "Test Organization",
		Role:             "developer",
		Token:            "abc123",
		AcceptURL:        "https://example.com/invitations/accept/abc123",
		ExpiresAt:        "January 15, 2024 at 3:00 PM",
		Message:          "Welcome to our team!",
	}
	
	// This should not fail even with unconfigured SMTP
	err := service.SendOrganizationInvitation(data)
	if err != nil {
		t.Errorf("SendOrganizationInvitation should not fail with unconfigured SMTP: %v", err)
	}
}

func TestSendWelcomeEmail(t *testing.T) {
	// Test with unconfigured service (should not fail, just log)
	service := NewEmailService()
	
	data := WelcomeEmailData{
		UserName:         "Jane Smith",
		OrganizationName: "Test Organization",
		Role:             "maintainer",
		OrganizationURL:  "https://example.com/organizations/1",
		InviterName:      "John Doe",
	}
	
	// This should not fail even with unconfigured SMTP
	err := service.SendWelcomeEmail(data)
	if err != nil {
		t.Errorf("SendWelcomeEmail should not fail with unconfigured SMTP: %v", err)
	}
}

func TestGetEnvOrDefault(t *testing.T) {
	// Test with existing environment variable
	os.Setenv("TEST_VAR", "test_value")
	defer os.Unsetenv("TEST_VAR")
	
	value := getEnvOrDefault("TEST_VAR", "default_value")
	if value != "test_value" {
		t.Errorf("Expected 'test_value', got %s", value)
	}
	
	// Test with non-existing environment variable
	value = getEnvOrDefault("NON_EXISTING_VAR", "default_value")
	if value != "default_value" {
		t.Errorf("Expected 'default_value', got %s", value)
	}
}

func TestInvitationEmailDataValidation(t *testing.T) {
	service := NewEmailService()
	
	// Test with empty email
	data := InvitationEmailData{
		InviteeEmail: "",
	}
	
	_, err := service.renderInvitationHTML(data)
	if err != nil {
		t.Errorf("Template rendering should not fail with empty email: %v", err)
	}
	
	// Test with all fields populated
	data = InvitationEmailData{
		InviteeEmail:     "test@example.com",
		InviterName:      "John Doe",
		OrganizationName: "Test Organization",
		Role:             "developer",
		Token:            "abc123",
		AcceptURL:        "https://example.com/invitations/accept/abc123",
		ExpiresAt:        time.Now().Add(7 * 24 * time.Hour).Format("January 2, 2006 at 3:04 PM"),
		Message:          "Welcome to our team!",
	}
	
	html, err := service.renderInvitationHTML(data)
	if err != nil {
		t.Errorf("Template rendering should not fail with valid data: %v", err)
	}
	
	if html == "" {
		t.Error("Rendered HTML should not be empty")
	}
}

func TestWelcomeEmailDataValidation(t *testing.T) {
	service := NewEmailService()
	
	// Test with minimal data
	data := WelcomeEmailData{
		UserName:         "Test User",
		OrganizationName: "Test Org",
		Role:             "guest",
		OrganizationURL:  "https://example.com/org/1",
		InviterName:      "Admin",
	}
	
	html, err := service.renderWelcomeHTML(data)
	if err != nil {
		t.Errorf("Template rendering should not fail with valid data: %v", err)
	}
	
	if html == "" {
		t.Error("Rendered HTML should not be empty")
	}
	
	text := service.renderWelcomeText(data)
	if text == "" {
		t.Error("Rendered text should not be empty")
	}
}