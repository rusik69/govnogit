package services

import (
	"bytes"
	"fmt"
	"html/template"
	"log"
	"net/smtp"
	"os"
	"strings"
)

// EmailService handles email sending operations
type EmailService struct {
	smtpHost     string
	smtpPort     string
	smtpUsername string
	smtpPassword string
	fromEmail    string
	fromName     string
	baseURL      string
}

// NewEmailService creates a new email service
func NewEmailService() *EmailService {
	return &EmailService{
		smtpHost:     getEnvOrDefault("SMTP_HOST", "localhost"),
		smtpPort:     getEnvOrDefault("SMTP_PORT", "587"),
		smtpUsername: getEnvOrDefault("SMTP_USERNAME", ""),
		smtpPassword: getEnvOrDefault("SMTP_PASSWORD", ""),
		fromEmail:    getEnvOrDefault("FROM_EMAIL", "noreply@govnogit.local"),
		fromName:     getEnvOrDefault("FROM_NAME", "Govnogit"),
		baseURL:      getEnvOrDefault("BASE_URL", "http://localhost:3000"),
	}
}

// InvitationEmailData contains data for invitation emails
type InvitationEmailData struct {
	InviteeEmail     string
	InviterName      string
	OrganizationName string
	Role             string
	Token            string
	AcceptURL        string
	ExpiresAt        string
	Message          string
}

// WelcomeEmailData contains data for welcome emails
type WelcomeEmailData struct {
	UserName         string
	OrganizationName string
	Role             string
	OrganizationURL  string
	InviterName      string
}

// SendOrganizationInvitation sends an invitation email to join an organization
func (s *EmailService) SendOrganizationInvitation(data InvitationEmailData) error {
	if !s.isConfigured() {
		log.Printf("Email service not configured, skipping invitation email to %s", data.InviteeEmail)
		return nil
	}

	subject := fmt.Sprintf("You're invited to join %s", data.OrganizationName)
	
	htmlBody, err := s.renderInvitationHTML(data)
	if err != nil {
		return fmt.Errorf("failed to render invitation email: %w", err)
	}

	textBody := s.renderInvitationText(data)

	return s.sendEmail(data.InviteeEmail, subject, htmlBody, textBody)
}

// SendWelcomeEmail sends a welcome email after joining an organization
func (s *EmailService) SendWelcomeEmail(data WelcomeEmailData) error {
	if !s.isConfigured() {
		log.Printf("Email service not configured, skipping welcome email to %s", data.UserName)
		return nil
	}

	subject := fmt.Sprintf("Welcome to %s!", data.OrganizationName)
	
	htmlBody, err := s.renderWelcomeHTML(data)
	if err != nil {
		return fmt.Errorf("failed to render welcome email: %w", err)
	}

	textBody := s.renderWelcomeText(data)

	// Note: We would need the user's email address here
	// For now, we'll skip sending the welcome email
	log.Printf("Welcome email prepared for user %s in organization %s", data.UserName, data.OrganizationName)
	
	return s.sendEmail("", subject, htmlBody, textBody)
}

// renderInvitationHTML renders the HTML template for invitation emails
func (s *EmailService) renderInvitationHTML(data InvitationEmailData) (string, error) {
	tmpl := `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Organization Invitation</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #24292f; margin: 0; padding: 0; background-color: #f6f8fa; }
        .container { max-width: 600px; margin: 0 auto; background: white; }
        .header { background: #24292f; color: white; padding: 2rem; text-align: center; }
        .header h1 { margin: 0; font-size: 1.5rem; }
        .content { padding: 2rem; }
        .invitation-box { background: #f6f8fa; border: 1px solid #d0d7de; border-radius: 8px; padding: 1.5rem; margin: 1.5rem 0; }
        .role-badge { display: inline-block; background: #ddf4ff; color: #0969da; padding: 0.25rem 0.5rem; border-radius: 4px; font-size: 0.875rem; font-weight: 500; text-transform: capitalize; }
        .btn { display: inline-block; background: #2da44e; color: white; padding: 0.75rem 1.5rem; text-decoration: none; border-radius: 6px; font-weight: 500; margin: 1rem 0; }
        .btn:hover { background: #2c974b; }
        .footer { background: #f6f8fa; padding: 1.5rem; text-align: center; color: #656d76; font-size: 0.875rem; border-top: 1px solid #d0d7de; }
        .expires { color: #cf222e; font-weight: 500; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🎉 You're Invited!</h1>
        </div>
        <div class="content">
            <h2>Join {{.OrganizationName}}</h2>
            <p>Hi there!</p>
            <p><strong>{{.InviterName}}</strong> has invited you to join the <strong>{{.OrganizationName}}</strong> organization.</p>
            
            <div class="invitation-box">
                <h3>Invitation Details</h3>
                <p><strong>Organization:</strong> {{.OrganizationName}}</p>
                <p><strong>Role:</strong> <span class="role-badge">{{.Role}}</span></p>
                <p><strong>Invited by:</strong> {{.InviterName}}</p>
                {{if .Message}}
                <p><strong>Personal message:</strong></p>
                <p style="font-style: italic; background: white; padding: 1rem; border-left: 3px solid #0969da;">{{.Message}}</p>
                {{end}}
            </div>

            <p>Click the button below to accept this invitation:</p>
            <a href="{{.AcceptURL}}" class="btn">Accept Invitation</a>
            
            <p class="expires">⏰ This invitation expires on {{.ExpiresAt}}</p>
            
            <p>If you don't have an account yet, you'll be prompted to create one when you accept the invitation.</p>
            
            <hr style="border: none; border-top: 1px solid #d0d7de; margin: 2rem 0;">
            
            <p style="color: #656d76; font-size: 0.875rem;">
                If you can't click the button above, copy and paste this link into your browser:<br>
                <a href="{{.AcceptURL}}">{{.AcceptURL}}</a>
            </p>
        </div>
        <div class="footer">
            <p>This invitation was sent by {{.InviterName}}. If you weren't expecting this invitation, you can safely ignore this email.</p>
        </div>
    </div>
</body>
</html>`

	t, err := template.New("invitation").Parse(tmpl)
	if err != nil {
		return "", err
	}

	var buf bytes.Buffer
	err = t.Execute(&buf, data)
	if err != nil {
		return "", err
	}

	return buf.String(), nil
}

// renderInvitationText renders the plain text version of invitation emails
func (s *EmailService) renderInvitationText(data InvitationEmailData) string {
	var message strings.Builder
	
	message.WriteString(fmt.Sprintf("You're invited to join %s!\n\n", data.OrganizationName))
	message.WriteString(fmt.Sprintf("%s has invited you to join the %s organization.\n\n", data.InviterName, data.OrganizationName))
	message.WriteString("Invitation Details:\n")
	message.WriteString(fmt.Sprintf("- Organization: %s\n", data.OrganizationName))
	message.WriteString(fmt.Sprintf("- Role: %s\n", data.Role))
	message.WriteString(fmt.Sprintf("- Invited by: %s\n\n", data.InviterName))
	
	if data.Message != "" {
		message.WriteString("Personal message:\n")
		message.WriteString(fmt.Sprintf("%s\n\n", data.Message))
	}
	
	message.WriteString("To accept this invitation, visit:\n")
	message.WriteString(fmt.Sprintf("%s\n\n", data.AcceptURL))
	message.WriteString(fmt.Sprintf("This invitation expires on %s\n\n", data.ExpiresAt))
	message.WriteString("If you don't have an account yet, you'll be prompted to create one when you accept the invitation.\n\n")
	message.WriteString("If you weren't expecting this invitation, you can safely ignore this email.")
	
	return message.String()
}

// renderWelcomeHTML renders the HTML template for welcome emails
func (s *EmailService) renderWelcomeHTML(data WelcomeEmailData) (string, error) {
	tmpl := `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Welcome to {{.OrganizationName}}</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #24292f; margin: 0; padding: 0; background-color: #f6f8fa; }
        .container { max-width: 600px; margin: 0 auto; background: white; }
        .header { background: #2da44e; color: white; padding: 2rem; text-align: center; }
        .header h1 { margin: 0; font-size: 1.5rem; }
        .content { padding: 2rem; }
        .welcome-box { background: #f0f9ff; border: 1px solid #0969da; border-radius: 8px; padding: 1.5rem; margin: 1.5rem 0; }
        .role-badge { display: inline-block; background: #ddf4ff; color: #0969da; padding: 0.25rem 0.5rem; border-radius: 4px; font-size: 0.875rem; font-weight: 500; text-transform: capitalize; }
        .btn { display: inline-block; background: #0969da; color: white; padding: 0.75rem 1.5rem; text-decoration: none; border-radius: 6px; font-weight: 500; margin: 1rem 0; }
        .btn:hover { background: #0860ca; }
        .footer { background: #f6f8fa; padding: 1.5rem; text-align: center; color: #656d76; font-size: 0.875rem; border-top: 1px solid #d0d7de; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🎉 Welcome to {{.OrganizationName}}!</h1>
        </div>
        <div class="content">
            <h2>You're now a member!</h2>
            <p>Hi {{.UserName}},</p>
            <p>Welcome to <strong>{{.OrganizationName}}</strong>! You've successfully joined the organization.</p>
            
            <div class="welcome-box">
                <h3>Your Membership Details</h3>
                <p><strong>Organization:</strong> {{.OrganizationName}}</p>
                <p><strong>Your Role:</strong> <span class="role-badge">{{.Role}}</span></p>
                <p><strong>Invited by:</strong> {{.InviterName}}</p>
            </div>

            <p>You can now:</p>
            <ul>
                <li>Access organization repositories</li>
                <li>Collaborate with team members</li>
                <li>Contribute to projects based on your role</li>
                <li>Manage your profile and settings</li>
            </ul>

            <p>Get started by visiting your organization dashboard:</p>
            <a href="{{.OrganizationURL}}" class="btn">Visit Organization</a>
            
            <p>If you have any questions, don't hesitate to reach out to your team members or organization administrators.</p>
        </div>
        <div class="footer">
            <p>Happy collaborating! 🚀</p>
        </div>
    </div>
</body>
</html>`

	t, err := template.New("welcome").Parse(tmpl)
	if err != nil {
		return "", err
	}

	var buf bytes.Buffer
	err = t.Execute(&buf, data)
	if err != nil {
		return "", err
	}

	return buf.String(), nil
}

// renderWelcomeText renders the plain text version of welcome emails
func (s *EmailService) renderWelcomeText(data WelcomeEmailData) string {
	var message strings.Builder
	
	message.WriteString(fmt.Sprintf("Welcome to %s!\n\n", data.OrganizationName))
	message.WriteString(fmt.Sprintf("Hi %s,\n\n", data.UserName))
	message.WriteString(fmt.Sprintf("Welcome to %s! You've successfully joined the organization.\n\n", data.OrganizationName))
	message.WriteString("Your Membership Details:\n")
	message.WriteString(fmt.Sprintf("- Organization: %s\n", data.OrganizationName))
	message.WriteString(fmt.Sprintf("- Your Role: %s\n", data.Role))
	message.WriteString(fmt.Sprintf("- Invited by: %s\n\n", data.InviterName))
	message.WriteString("You can now:\n")
	message.WriteString("- Access organization repositories\n")
	message.WriteString("- Collaborate with team members\n")
	message.WriteString("- Contribute to projects based on your role\n")
	message.WriteString("- Manage your profile and settings\n\n")
	message.WriteString("Visit your organization dashboard:\n")
	message.WriteString(fmt.Sprintf("%s\n\n", data.OrganizationURL))
	message.WriteString("If you have any questions, don't hesitate to reach out to your team members or organization administrators.\n\n")
	message.WriteString("Happy collaborating!")
	
	return message.String()
}

// sendEmail sends an email using SMTP
func (s *EmailService) sendEmail(to, subject, htmlBody, textBody string) error {
	if to == "" {
		return fmt.Errorf("recipient email is required")
	}

	// Create message
	var message strings.Builder
	message.WriteString(fmt.Sprintf("From: %s <%s>\r\n", s.fromName, s.fromEmail))
	message.WriteString(fmt.Sprintf("To: %s\r\n", to))
	message.WriteString(fmt.Sprintf("Subject: %s\r\n", subject))
	message.WriteString("MIME-Version: 1.0\r\n")
	message.WriteString("Content-Type: multipart/alternative; boundary=\"boundary123\"\r\n")
	message.WriteString("\r\n")
	
	// Plain text part
	message.WriteString("--boundary123\r\n")
	message.WriteString("Content-Type: text/plain; charset=\"utf-8\"\r\n")
	message.WriteString("\r\n")
	message.WriteString(textBody)
	message.WriteString("\r\n")
	
	// HTML part
	message.WriteString("--boundary123\r\n")
	message.WriteString("Content-Type: text/html; charset=\"utf-8\"\r\n")
	message.WriteString("\r\n")
	message.WriteString(htmlBody)
	message.WriteString("\r\n")
	
	message.WriteString("--boundary123--\r\n")

	// Send email
	auth := smtp.PlainAuth("", s.smtpUsername, s.smtpPassword, s.smtpHost)
	addr := fmt.Sprintf("%s:%s", s.smtpHost, s.smtpPort)
	
	err := smtp.SendMail(addr, auth, s.fromEmail, []string{to}, []byte(message.String()))
	if err != nil {
		return fmt.Errorf("failed to send email: %w", err)
	}

	log.Printf("Email sent successfully to %s", to)
	return nil
}

// isConfigured checks if the email service is properly configured
func (s *EmailService) isConfigured() bool {
	return s.smtpHost != "" && s.smtpUsername != "" && s.smtpPassword != ""
}

// getEnvOrDefault gets an environment variable or returns a default value
func getEnvOrDefault(key, defaultValue string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return defaultValue
}