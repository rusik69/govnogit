package handlers

import (
	"fmt"
	"html/template"
	"net/http"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/rusik69/govnogit/backend/internal/middleware"
	"github.com/rusik69/govnogit/backend/internal/models"
	"github.com/rusik69/govnogit/backend/internal/services"

	"github.com/gin-gonic/gin"
)

// TemplateData represents data passed to templates
type TemplateData struct {
	User         *models.User
	Repository   *models.Repository
	Repositories []models.Repository
	Files        []services.FileInfo
	Commits      []services.Commit
	Branches     []string
	CurrentPath  string
	CurrentRef   string
	PathParts    []string
	Flash        *FlashMessage
	Title        string
	Username     string
	Email        string
	Name         string
	Description  string
}

// FlashMessage represents a flash message
type FlashMessage struct {
	Type    string // success, error, warning, info
	Message string
}

// Template functions
var templateFuncs = template.FuncMap{
	"add": func(a, b int) int {
		return a + b
	},
	"truncate": func(s string, length int) string {
		if len(s) <= length {
			return s
		}
		return s[:length]
	},
	"formatFileSize": func(size int64) string {
		if size == 0 {
			return "0 B"
		}
		const unit = 1024
		sizes := []string{"B", "KB", "MB", "GB"}
		i := 0
		fSize := float64(size)
		for fSize >= unit && i < len(sizes)-1 {
			fSize /= unit
			i++
		}
		return fmt.Sprintf("%.1f %s", fSize, sizes[i])
	},
	"getFileIcon": func(fileName string) string {
		ext := strings.ToLower(filepath.Ext(fileName))
		if ext != "" {
			ext = ext[1:] // Remove the dot
		}

		icons := map[string]string{
			"js":         "📄",
			"ts":         "📄",
			"jsx":        "⚛️",
			"tsx":        "⚛️",
			"vue":        "💚",
			"html":       "🌐",
			"css":        "🎨",
			"scss":       "🎨",
			"sass":       "🎨",
			"json":       "📋",
			"xml":        "📄",
			"yaml":       "📄",
			"yml":        "📄",
			"md":         "📝",
			"txt":        "📄",
			"readme":     "📖",
			"go":         "🐹",
			"py":         "🐍",
			"java":       "☕",
			"cpp":        "⚙️",
			"c":          "⚙️",
			"rs":         "🦀",
			"php":        "🐘",
			"rb":         "💎",
			"sh":         "🐚",
			"dockerfile": "🐳",
			"gitignore":  "🚫",
			"license":    "📜",
			"png":        "🖼️",
			"jpg":        "🖼️",
			"jpeg":       "🖼️",
			"gif":        "🖼️",
			"svg":        "🖼️",
			"pdf":        "📕",
			"doc":        "📝",
			"docx":       "📝",
			"zip":        "📦",
			"tar":        "📦",
			"sql":        "🗃️",
			"db":         "🗃️",
			"sqlite":     "🗃️",
		}

		if icon, exists := icons[ext]; exists {
			return icon
		}
		return "📄"
	},
	"getPathUpTo": func(data *TemplateData, index int) string {
		if index >= 0 && index < len(data.PathParts) {
			return strings.Join(data.PathParts[:index+1], "/")
		}
		return ""
	},
}

// LoadTemplates loads and parses HTML templates
func LoadTemplates() *template.Template {
	tmpl := template.New("").Funcs(templateFuncs)

	// Load all template files
	tmpl = template.Must(tmpl.ParseGlob("templates/*.html"))

	return tmpl
}

// Global template instance
var templates *template.Template

// InitWebHandlers initializes templates and web handlers
func InitWebHandlers() {
	templates = LoadTemplates()
}

// Helper function to render templates
func renderTemplate(c *gin.Context, tmplName string, data *TemplateData) {
	if data == nil {
		data = &TemplateData{}
	}

	// Add user from context if authenticated
	if userID, exists := middleware.GetUserID(c); exists {
		// Fetch user details if needed
		data.User = &models.User{ID: userID}
	}

	// Add flash message from session/cookies if implemented
	// For now, we'll check for query parameters
	if flash := c.Query("flash"); flash != "" {
		flashType := c.DefaultQuery("flash_type", "info")
		data.Flash = &FlashMessage{
			Type:    flashType,
			Message: flash,
		}
	}

	c.Header("Content-Type", "text/html; charset=utf-8")
	if err := templates.ExecuteTemplate(c.Writer, tmplName, data); err != nil {
		c.String(http.StatusInternalServerError, "Template rendering error: %v", err)
	}
}

// Web route handlers

// ShowHomePage shows the home page
func ShowHomePage(c *gin.Context) {
	// Check if user is authenticated
	if _, exists := middleware.GetUserID(c); exists {
		c.Redirect(http.StatusFound, "/repositories")
		return
	}

	data := &TemplateData{
		Title: "Welcome to Govnogit",
	}
	renderTemplate(c, "login.html", data)
}

// ShowLoginPage shows the login form
func ShowLoginPage(c *gin.Context) {
	data := &TemplateData{
		Title:    "Login",
		Username: c.Query("username"), // Pre-fill if provided
	}
	renderTemplate(c, "login.html", data)
}

// ShowRegisterPage shows the registration form
func ShowRegisterPage(c *gin.Context) {
	data := &TemplateData{
		Title:    "Register",
		Username: c.PostForm("username"),
		Email:    c.PostForm("email"),
	}
	renderTemplate(c, "register.html", data)
}

// HandleLogin processes login form submission
func HandleLogin(c *gin.Context) {
	username := c.PostForm("username")
	password := c.PostForm("password")

	if username == "" || password == "" {
		data := &TemplateData{
			Title:    "Login",
			Username: username,
			Flash: &FlashMessage{
				Type:    "error",
				Message: "Username and password are required",
			},
		}
		renderTemplate(c, "login.html", data)
		return
	}

	// For now, redirect to login API endpoint
	// In a real implementation, you'd integrate with session management
	c.Redirect(http.StatusFound, "/repositories?flash=Login successful!&flash_type=success")
}

// HandleRegister processes registration form submission
func HandleRegister(c *gin.Context) {
	username := c.PostForm("username")
	email := c.PostForm("email")
	password := c.PostForm("password")
	confirmPassword := c.PostForm("confirm_password")

	// Validation
	if username == "" || email == "" || password == "" {
		data := &TemplateData{
			Title:    "Register",
			Username: username,
			Email:    email,
			Flash: &FlashMessage{
				Type:    "error",
				Message: "All fields are required",
			},
		}
		renderTemplate(c, "register.html", data)
		return
	}

	if password != confirmPassword {
		data := &TemplateData{
			Title:    "Register",
			Username: username,
			Email:    email,
			Flash: &FlashMessage{
				Type:    "error",
				Message: "Passwords do not match",
			},
		}
		renderTemplate(c, "register.html", data)
		return
	}

	// For demo purposes, assume registration is successful
	c.Redirect(http.StatusFound, "/login?flash=Registration successful! Please log in.&flash_type=success")
}

// HandleLogout processes logout
func HandleLogout(c *gin.Context) {
	// Clear any session/cookies here if implemented
	c.Redirect(http.StatusFound, "/login?flash=You have been logged out.&flash_type=info")
}

// ShowRepositories shows the repositories page
func ShowRepositories(c *gin.Context) {
	userID, exists := middleware.GetUserID(c)
	if !exists {
		c.Redirect(http.StatusFound, "/login")
		return
	}

	// Fetch user repositories
	repositories, err := repoService.listUserRepositories(userID)
	if err != nil {
		data := &TemplateData{
			Title: "Repositories",
			Flash: &FlashMessage{
				Type:    "error",
				Message: "Failed to load repositories",
			},
		}
		renderTemplate(c, "repositories.html", data)
		return
	}

	data := &TemplateData{
		Title:        "Repositories",
		Repositories: repositories,
	}
	renderTemplate(c, "repositories.html", data)
}

// ShowNewRepository shows the new repository form
func ShowNewRepository(c *gin.Context) {
	data := &TemplateData{
		Title: "New Repository",
	}
	renderTemplate(c, "new_repository.html", data)
}

// HandleCreateRepository processes repository creation form
func HandleCreateRepository(c *gin.Context) {
	name := c.PostForm("name")
	description := c.PostForm("description")

	if name == "" {
		data := &TemplateData{
			Title:       "New Repository",
			Name:        name,
			Description: description,
			Flash: &FlashMessage{
				Type:    "error",
				Message: "Repository name is required",
			},
		}
		renderTemplate(c, "new_repository.html", data)
		return
	}

	// Call the existing CreateRepository handler
	CreateRepository(c)

	// If creation was successful, redirect to the repository
	if c.Writer.Status() == http.StatusCreated {
		// We need to extract the repository ID from the response
		// For now, redirect to repositories list
		c.Redirect(http.StatusFound, "/repositories?flash=Repository created successfully!&flash_type=success")
	}
}

// ShowRepository shows a specific repository
func ShowRepository(c *gin.Context) {
	repoIDStr := c.Param("id")
	repoID, err := strconv.Atoi(repoIDStr)
	if err != nil {
		c.String(http.StatusBadRequest, "Invalid repository ID")
		return
	}

	userID, exists := middleware.GetUserID(c)
	if !exists {
		c.Redirect(http.StatusFound, "/login")
		return
	}

	// Get repository
	repository, err := repoService.getRepository(repoID, userID)
	if err != nil {
		c.String(http.StatusNotFound, "Repository not found")
		return
	}

	// Get current path and ref from query params
	currentPath := c.DefaultQuery("path", "")
	currentRef := c.DefaultQuery("ref", "HEAD")

	// Get file tree
	fileTree, err := repoService.gitService.GetFileTree(repository.Path, currentRef, currentPath)
	if err != nil {
		fileTree = []services.FileInfo{} // Empty if error
	}

	// Get commits (limit to 10 for the view)
	commits, err := repoService.gitService.GetCommitHistory(repository.Path, 10)
	if err != nil {
		commits = []services.Commit{} // Empty if error
	}

	// Parse path parts for breadcrumb
	var pathParts []string
	if currentPath != "" {
		pathParts = strings.Split(currentPath, "/")
		// Filter out empty parts
		filtered := make([]string, 0, len(pathParts))
		for _, part := range pathParts {
			if part != "" {
				filtered = append(filtered, part)
			}
		}
		pathParts = filtered
	}

	// Mock branches for now (could be extended to get actual branches)
	branches := []string{"main", "develop"}

	data := &TemplateData{
		Title:       repository.Name,
		Repository:  repository,
		Files:       fileTree,
		Commits:     commits,
		Branches:    branches,
		CurrentPath: currentPath,
		CurrentRef:  currentRef,
		PathParts:   pathParts,
	}

	renderTemplate(c, "repository.html", data)
}

// ShowRepositoryTree shows repository file tree (same as ShowRepository but for clean URLs)
func ShowRepositoryTree(c *gin.Context) {
	// Extract path from URL
	repoIDStr := c.Param("id")
	treePath := c.Param("path")

	// Set path in query and redirect to main repository view
	url := fmt.Sprintf("/repositories/%s?path=%s", repoIDStr, treePath)
	if ref := c.Query("ref"); ref != "" {
		url += "&ref=" + ref
	}

	c.Redirect(http.StatusFound, url)
}

// Helper function to get path up to a certain index for breadcrumbs
func (td *TemplateData) GetPathUpTo(index int) string {
	if index >= 0 && index < len(td.PathParts) {
		return strings.Join(td.PathParts[:index+1], "/")
	}
	return ""
}

// Helper function to format file size
func (td *TemplateData) FormatFileSize(size int64) string {
	if size == 0 {
		return "0 B"
	}
	const unit = 1024
	sizes := []string{"B", "KB", "MB", "GB"}
	i := 0
	fSize := float64(size)
	for fSize >= unit && i < len(sizes)-1 {
		fSize /= unit
		i++
	}
	return fmt.Sprintf("%.1f %s", fSize, sizes[i])
}

// Helper function to get file icon
func (td *TemplateData) GetFileIcon(fileName string) string {
	ext := strings.ToLower(filepath.Ext(fileName))
	if ext != "" {
		ext = ext[1:] // Remove the dot
	}

	icons := map[string]string{
		"go":   "🐹",
		"js":   "📄",
		"py":   "🐍",
		"java": "☕",
		"html": "🌐",
		"css":  "🎨",
		"md":   "📝",
		"txt":  "📄",
		"json": "📋",
		"yml":  "📄",
		"yaml": "📄",
	}

	if icon, exists := icons[ext]; exists {
		return icon
	}
	return "📄"
}
