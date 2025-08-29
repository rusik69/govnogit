package services

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// GitService handles Git operations
type GitService struct {
	repositoriesPath string
}

// FileInfo represents information about a file or directory in a Git repository
type FileInfo struct {
	Name     string    `json:"name"`
	Path     string    `json:"path"`
	Type     string    `json:"type"` // "file", "directory", or "symlink"
	Size     int64     `json:"size"`
	Mode     string    `json:"mode"`
	Modified time.Time `json:"modified"`
	Hash     string    `json:"hash"`
}

// Commit represents a Git commit
type Commit struct {
	Hash      string    `json:"hash"`
	Message   string    `json:"message"`
	Author    string    `json:"author"`
	Email     string    `json:"email"`
	Timestamp time.Time `json:"timestamp"`
	Parents   []string  `json:"parents"`
}

// Diff represents a Git diff
type Diff struct {
	Files []FileDiff `json:"files"`
}

// FileDiff represents changes to a single file
type FileDiff struct {
	Path     string     `json:"path"`
	OldPath  string     `json:"old_path,omitempty"`
	Status   string     `json:"status"` // "added", "modified", "deleted", "renamed"
	Hunks    []DiffHunk `json:"hunks"`
	IsBinary bool       `json:"is_binary"`
}

// DiffHunk represents a section of changes within a file
type DiffHunk struct {
	OldStart int        `json:"old_start"`
	OldLines int        `json:"old_lines"`
	NewStart int        `json:"new_start"`
	NewLines int        `json:"new_lines"`
	Lines    []DiffLine `json:"lines"`
}

// DiffLine represents a single line in a diff
type DiffLine struct {
	Type    string `json:"type"` // "context", "added", "removed"
	Content string `json:"content"`
	OldNum  int    `json:"old_num,omitempty"`
	NewNum  int    `json:"new_num,omitempty"`
}

// NewGitService creates a new GitService instance
func NewGitService(repositoriesPath string) *GitService {
	return &GitService{
		repositoriesPath: repositoriesPath,
	}
}

// InitRepository initializes a bare Git repository on the filesystem
func (gs *GitService) InitRepository(name string, ownerID int) (string, error) {
	// Validate repository name
	if err := gs.validateRepositoryName(name); err != nil {
		return "", fmt.Errorf("invalid repository name: %w", err)
	}

	// Create repository path
	repoPath := gs.getRepositoryPath(name, ownerID)

	// Check if repository already exists
	if _, err := os.Stat(repoPath); !os.IsNotExist(err) {
		return "", fmt.Errorf("repository already exists at path: %s", repoPath)
	}

	// Create directory structure
	if err := os.MkdirAll(repoPath, 0755); err != nil {
		return "", fmt.Errorf("failed to create repository directory: %w", err)
	}

	// Initialize bare Git repository
	cmd := exec.Command("git", "init", "--bare", repoPath)
	if output, err := cmd.CombinedOutput(); err != nil {
		// Clean up directory if git init fails
		if cleanupErr := os.RemoveAll(repoPath); cleanupErr != nil {
			fmt.Printf("Failed to cleanup repository after git init failure: %v\n", cleanupErr)
		}
		return "", fmt.Errorf("failed to initialize Git repository: %w, output: %s", err, string(output))
	}

	return repoPath, nil
}

// InitRepositoryForOrganization initializes a bare Git repository for an organization
func (gs *GitService) InitRepositoryForOrganization(name string, orgID int) (string, error) {
	// Validate repository name
	if err := gs.validateRepositoryName(name); err != nil {
		return "", fmt.Errorf("invalid repository name: %w", err)
	}

	// Create repository path
	repoPath := gs.getOrganizationRepositoryPath(name, orgID)

	// Check if repository already exists
	if _, err := os.Stat(repoPath); !os.IsNotExist(err) {
		return "", fmt.Errorf("repository already exists at path: %s", repoPath)
	}

	// Create directory structure
	if err := os.MkdirAll(repoPath, 0755); err != nil {
		return "", fmt.Errorf("failed to create repository directory: %w", err)
	}

	// Initialize bare Git repository
	cmd := exec.Command("git", "init", "--bare", repoPath)
	if output, err := cmd.CombinedOutput(); err != nil {
		// Clean up directory if git init fails
		if cleanupErr := os.RemoveAll(repoPath); cleanupErr != nil {
			fmt.Printf("Failed to cleanup repository after git init failure: %v\n", cleanupErr)
		}
		return "", fmt.Errorf("failed to initialize Git repository: %w, output: %s", err, string(output))
	}

	return repoPath, nil
}

// validateRepositoryName validates that the repository name contains only allowed characters
func (gs *GitService) validateRepositoryName(name string) error {
	if name == "" {
		return fmt.Errorf("repository name cannot be empty")
	}

	// Check length (reasonable limits)
	if len(name) > 100 {
		return fmt.Errorf("repository name too long (max 100 characters)")
	}

	// Allow alphanumeric characters, hyphens, underscores, and dots
	validName := regexp.MustCompile(`^[a-zA-Z0-9._-]+$`)
	if !validName.MatchString(name) {
		return fmt.Errorf("repository name can only contain alphanumeric characters, dots, hyphens, and underscores")
	}

	// Prevent names that could cause issues
	reservedNames := []string{".", "..", ".git"}
	for _, reserved := range reservedNames {
		if name == reserved {
			return fmt.Errorf("repository name '%s' is reserved", name)
		}
	}

	return nil
}

// getRepositoryPath constructs the full path for a repository
func (gs *GitService) getRepositoryPath(name string, ownerID int) string {
	// Create path structure: repositories/{ownerID}/{name}.git
	return filepath.Join(gs.repositoriesPath, fmt.Sprintf("%d", ownerID), fmt.Sprintf("%s.git", name))
}

// getOrganizationRepositoryPath constructs the full path for an organization repository
func (gs *GitService) getOrganizationRepositoryPath(name string, orgID int) string {
	// Create path structure: repositories/orgs/{orgID}/{name}.git
	return filepath.Join(gs.repositoriesPath, "orgs", fmt.Sprintf("%d", orgID), fmt.Sprintf("%s.git", name))
}

// GetRepositoryPath returns the path for an existing repository
func (gs *GitService) GetRepositoryPath(name string, ownerID int) string {
	return gs.getRepositoryPath(name, ownerID)
}

// RepositoryExists checks if a repository exists on the filesystem
func (gs *GitService) RepositoryExists(name string, ownerID int) bool {
	repoPath := gs.getRepositoryPath(name, ownerID)
	if _, err := os.Stat(repoPath); os.IsNotExist(err) {
		return false
	}
	return true
}

// DeleteRepository removes a repository from the filesystem
func (gs *GitService) DeleteRepository(name string, ownerID int) error {
	repoPath := gs.getRepositoryPath(name, ownerID)

	// Check if repository exists
	if !gs.RepositoryExists(name, ownerID) {
		return fmt.Errorf("repository does not exist: %s", repoPath)
	}

	// Remove the repository directory
	if err := os.RemoveAll(repoPath); err != nil {
		return fmt.Errorf("failed to delete repository: %w", err)
	}

	return nil
}

// DeleteRepositoryForOrganization removes an organization repository from the filesystem
func (gs *GitService) DeleteRepositoryForOrganization(name string, orgID int) error {
	repoPath := gs.getOrganizationRepositoryPath(name, orgID)

	// Check if repository exists
	if !gs.OrganizationRepositoryExists(name, orgID) {
		return fmt.Errorf("repository does not exist: %s", repoPath)
	}

	// Remove the repository directory
	if err := os.RemoveAll(repoPath); err != nil {
		return fmt.Errorf("failed to delete repository: %w", err)
	}

	return nil
}

// OrganizationRepositoryExists checks if an organization repository exists on the filesystem
func (gs *GitService) OrganizationRepositoryExists(name string, orgID int) bool {
	repoPath := gs.getOrganizationRepositoryPath(name, orgID)
	if _, err := os.Stat(repoPath); os.IsNotExist(err) {
		return false
	}
	return true
}

// executeGitCommand executes a git command in the specified repository
func (gs *GitService) executeGitCommand(repoPath string, args ...string) ([]byte, error) {
	// Validate repository path exists
	if _, err := os.Stat(repoPath); os.IsNotExist(err) {
		return nil, fmt.Errorf("repository does not exist: %s", repoPath)
	}

	// Prepare git command
	cmd := exec.Command("git", args...)
	cmd.Dir = repoPath

	// Execute command
	output, err := cmd.CombinedOutput()
	if err != nil {
		return output, fmt.Errorf("git command failed: %w, output: %s", err, string(output))
	}

	return output, nil
}

// IsValidGitRepository checks if the path contains a valid Git repository
func (gs *GitService) IsValidGitRepository(repoPath string) bool {
	// Check if it's a bare repository
	if _, err := os.Stat(filepath.Join(repoPath, "HEAD")); err == nil {
		if _, err := os.Stat(filepath.Join(repoPath, "refs")); err == nil {
			return true
		}
	}
	return false
}

// GetFileTree retrieves the file tree structure for a repository at a specific reference
func (gs *GitService) GetFileTree(repoPath, ref, path string) ([]FileInfo, error) {
	// Validate repository exists
	if !gs.IsValidGitRepository(repoPath) {
		return nil, fmt.Errorf("invalid Git repository: %s", repoPath)
	}

	// Default to HEAD if no ref specified
	if ref == "" {
		ref = "HEAD"
	}

	// Clean and validate path
	if path == "" {
		path = "."
	}
	path = strings.TrimPrefix(path, "/")

	// Use git ls-tree to get file information
	// For directories, we need to append "/" to get contents, not the directory itself
	args := []string{"ls-tree", "-l", ref}
	if path != "." {
		// Add trailing slash to get directory contents
		args = append(args, path+"/")
	}

	output, err := gs.executeGitCommand(repoPath, args...)
	if err != nil {
		return nil, fmt.Errorf("failed to list files: %w", err)
	}

	return gs.parseFileTree(string(output), path)
}

// parseFileTree parses the output of git ls-tree command
func (gs *GitService) parseFileTree(output, basePath string) ([]FileInfo, error) {
	lines := strings.Split(strings.TrimSpace(output), "\n")
	if len(lines) == 1 && lines[0] == "" {
		return []FileInfo{}, nil // Empty repository
	}

	var files []FileInfo
	for _, line := range lines {
		if line == "" {
			continue
		}

		fileInfo, err := gs.parseFileTreeLine(line, basePath)
		if err != nil {
			return nil, fmt.Errorf("failed to parse file tree line: %w", err)
		}

		files = append(files, fileInfo)
	}

	return files, nil
}

// parseFileTreeLine parses a single line from git ls-tree output
// Format: <mode> <type> <hash> <size>\t<name>
func (gs *GitService) parseFileTreeLine(line, basePath string) (FileInfo, error) {
	// Split by tab to separate metadata from filename
	parts := strings.Split(line, "\t")
	if len(parts) != 2 {
		return FileInfo{}, fmt.Errorf("invalid ls-tree line format: %s", line)
	}

	// Parse metadata part
	metadata := strings.Fields(parts[0])
	if len(metadata) != 4 {
		return FileInfo{}, fmt.Errorf("invalid metadata format: %s", parts[0])
	}

	mode := metadata[0]
	objType := metadata[1]
	hash := metadata[2]
	sizeStr := metadata[3]

	// Parse size (will be "-" for directories)
	var size int64
	if sizeStr != "-" {
		var err error
		size, err = strconv.ParseInt(sizeStr, 10, 64)
		if err != nil {
			return FileInfo{}, fmt.Errorf("invalid size format: %s", sizeStr)
		}
	}

	// Get filename (this might include path if we're listing directory contents)
	fullName := parts[1]

	// Extract just the filename and construct proper paths
	var name, fullPath string
	if basePath == "." || basePath == "" {
		name = filepath.Base(fullName)
		fullPath = fullName
	} else {
		// When listing directory contents, git returns full paths
		// We need to extract just the filename for the name field
		name = filepath.Base(fullName)
		fullPath = fullName
	}

	// Convert Git object type to our file type
	var fileType string
	switch objType {
	case "blob":
		fileType = "file"
	case "tree":
		fileType = "directory"
	case "commit":
		fileType = "submodule"
	default:
		fileType = "unknown"
	}

	return FileInfo{
		Name: name,
		Path: fullPath,
		Type: fileType,
		Size: size,
		Mode: mode,
		Hash: hash,
		// Modified time would require additional git log call, leaving empty for now
	}, nil
}

// GetFileTreeRecursive retrieves the complete file tree structure recursively
func (gs *GitService) GetFileTreeRecursive(repoPath, ref string) ([]FileInfo, error) {
	// Validate repository exists
	if !gs.IsValidGitRepository(repoPath) {
		return nil, fmt.Errorf("invalid Git repository: %s", repoPath)
	}

	// Default to HEAD if no ref specified
	if ref == "" {
		ref = "HEAD"
	}

	// Use git ls-tree -r to get all files recursively
	output, err := gs.executeGitCommand(repoPath, "ls-tree", "-r", "-l", ref)
	if err != nil {
		return nil, fmt.Errorf("failed to list files recursively: %w", err)
	}

	return gs.parseFileTree(string(output), "")
}

// GetDirectoryContents gets only the direct contents of a directory (non-recursive)
func (gs *GitService) GetDirectoryContents(repoPath, ref, dirPath string) ([]FileInfo, error) {
	// Validate repository exists
	if !gs.IsValidGitRepository(repoPath) {
		return nil, fmt.Errorf("invalid Git repository: %s", repoPath)
	}

	// Default to HEAD if no ref specified
	if ref == "" {
		ref = "HEAD"
	}

	// Clean directory path
	if dirPath == "" || dirPath == "/" {
		dirPath = "."
	} else {
		dirPath = strings.TrimPrefix(strings.TrimSuffix(dirPath, "/"), "/")
	}

	// Get directory contents
	args := []string{"ls-tree", "-l", ref}
	if dirPath != "." {
		// Add trailing slash to get directory contents
		args = append(args, dirPath+"/")
	}

	output, err := gs.executeGitCommand(repoPath, args...)
	if err != nil {
		return nil, fmt.Errorf("failed to list directory contents: %w", err)
	}

	return gs.parseFileTree(string(output), dirPath)
}

// GetFileContent retrieves the content of a file at a specific commit
func (gs *GitService) GetFileContent(repoPath, filePath, ref string) ([]byte, error) {
	// Validate repository exists
	if !gs.IsValidGitRepository(repoPath) {
		return nil, fmt.Errorf("invalid Git repository: %s", repoPath)
	}

	// Default to HEAD if no ref specified
	if ref == "" {
		ref = "HEAD"
	}

	// Clean file path
	filePath = strings.TrimPrefix(filePath, "/")
	if filePath == "" {
		return nil, fmt.Errorf("file path cannot be empty")
	}

	// Use git show to get file content
	objectRef := fmt.Sprintf("%s:%s", ref, filePath)
	output, err := gs.executeGitCommand(repoPath, "show", objectRef)
	if err != nil {
		return nil, fmt.Errorf("failed to read file content: %w", err)
	}

	return output, nil
}

// GetFileContentAsString retrieves the content of a file as a string
func (gs *GitService) GetFileContentAsString(repoPath, filePath, ref string) (string, error) {
	content, err := gs.GetFileContent(repoPath, filePath, ref)
	if err != nil {
		return "", err
	}
	return string(content), nil
}

// IsBinaryFile checks if a file is binary by examining its content
func (gs *GitService) IsBinaryFile(content []byte) bool {
	// Check for null bytes in the first 8000 bytes (similar to Git's approach)
	checkSize := len(content)
	if checkSize > 8000 {
		checkSize = 8000
	}

	for i := 0; i < checkSize; i++ {
		if content[i] == 0 {
			return true
		}
	}

	return false
}

// GetFileExtension extracts the file extension for syntax highlighting
func (gs *GitService) GetFileExtension(filePath string) string {
	ext := filepath.Ext(filePath)
	if ext == "" {
		return ""
	}
	// Remove the dot and return lowercase
	return strings.ToLower(ext[1:])
}

// GetFileInfo retrieves detailed information about a file
func (gs *GitService) GetFileInfo(repoPath, filePath, ref string) (*FileInfo, error) {
	// Validate repository exists
	if !gs.IsValidGitRepository(repoPath) {
		return nil, fmt.Errorf("invalid Git repository: %s", repoPath)
	}

	// Default to HEAD if no ref specified
	if ref == "" {
		ref = "HEAD"
	}

	// Clean file path
	filePath = strings.TrimPrefix(filePath, "/")
	if filePath == "" {
		return nil, fmt.Errorf("file path cannot be empty")
	}

	// Use git ls-tree to get file information
	output, err := gs.executeGitCommand(repoPath, "ls-tree", "-l", ref, filePath)
	if err != nil {
		return nil, fmt.Errorf("failed to get file info: %w", err)
	}

	lines := strings.Split(strings.TrimSpace(string(output)), "\n")
	if len(lines) == 0 || lines[0] == "" {
		return nil, fmt.Errorf("file not found: %s", filePath)
	}

	fileInfo, err := gs.parseFileTreeLine(lines[0], filepath.Dir(filePath))
	if err != nil {
		return nil, fmt.Errorf("failed to parse file info: %w", err)
	}

	return &fileInfo, nil
}

// FileContentInfo contains file content along with metadata
type FileContentInfo struct {
	Content   []byte `json:"content,omitempty"`
	IsBinary  bool   `json:"is_binary"`
	Size      int64  `json:"size"`
	Extension string `json:"extension"`
	MimeType  string `json:"mime_type,omitempty"`
}

// GetFileContentWithInfo retrieves file content along with metadata
func (gs *GitService) GetFileContentWithInfo(repoPath, filePath, ref string) (*FileContentInfo, error) {
	// Get file content
	content, err := gs.GetFileContent(repoPath, filePath, ref)
	if err != nil {
		return nil, err
	}

	// Check if binary
	isBinary := gs.IsBinaryFile(content)

	// Get file extension
	extension := gs.GetFileExtension(filePath)

	// Determine MIME type based on extension
	mimeType := gs.getMimeType(extension)

	info := &FileContentInfo{
		Size:      int64(len(content)),
		IsBinary:  isBinary,
		Extension: extension,
		MimeType:  mimeType,
	}

	// Only include content if it's not binary
	if !isBinary {
		info.Content = content
	}

	return info, nil
}

// getMimeType returns the MIME type for common file extensions
func (gs *GitService) getMimeType(extension string) string {
	mimeTypes := map[string]string{
		"txt":        "text/plain",
		"md":         "text/markdown",
		"go":         "text/x-go",
		"js":         "text/javascript",
		"ts":         "text/typescript",
		"html":       "text/html",
		"css":        "text/css",
		"json":       "application/json",
		"xml":        "text/xml",
		"yaml":       "text/yaml",
		"yml":        "text/yaml",
		"py":         "text/x-python",
		"java":       "text/x-java",
		"c":          "text/x-c",
		"cpp":        "text/x-c++",
		"h":          "text/x-c",
		"hpp":        "text/x-c++",
		"sh":         "text/x-shellscript",
		"sql":        "text/x-sql",
		"php":        "text/x-php",
		"rb":         "text/x-ruby",
		"rs":         "text/x-rust",
		"swift":      "text/x-swift",
		"kt":         "text/x-kotlin",
		"scala":      "text/x-scala",
		"r":          "text/x-r",
		"m":          "text/x-objectivec",
		"mm":         "text/x-objectivec",
		"pl":         "text/x-perl",
		"lua":        "text/x-lua",
		"vim":        "text/x-vim",
		"dockerfile": "text/x-dockerfile",
		"makefile":   "text/x-makefile",
		"gitignore":  "text/plain",
		"license":    "text/plain",
		"readme":     "text/plain",
	}

	if mimeType, exists := mimeTypes[extension]; exists {
		return mimeType
	}

	return "text/plain"
}

// GetCommitHistory retrieves the commit history for a repository
func (gs *GitService) GetCommitHistory(repoPath string, limit int) ([]Commit, error) {
	// Validate repository exists
	if !gs.IsValidGitRepository(repoPath) {
		return nil, fmt.Errorf("invalid Git repository: %s", repoPath)
	}

	// Build git log command with limit
	args := []string{"log", "--pretty=format:%H|%s|%an|%ae|%at|%P", "--no-merges"}
	if limit > 0 {
		args = append(args, fmt.Sprintf("-%d", limit))
	}

	output, err := gs.executeGitCommand(repoPath, args...)
	if err != nil {
		return nil, fmt.Errorf("failed to get commit history: %w", err)
	}

	return gs.parseCommitHistory(string(output))
}

// GetCommitHistoryWithPagination retrieves commit history with pagination support
func (gs *GitService) GetCommitHistoryWithPagination(repoPath string, limit, offset int) ([]Commit, error) {
	// Validate repository exists
	if !gs.IsValidGitRepository(repoPath) {
		return nil, fmt.Errorf("invalid Git repository: %s", repoPath)
	}

	// Build git log command with limit and skip
	args := []string{"log", "--pretty=format:%H|%s|%an|%ae|%at|%P", "--no-merges"}
	if limit > 0 {
		args = append(args, fmt.Sprintf("-%d", limit))
	}
	if offset > 0 {
		args = append(args, fmt.Sprintf("--skip=%d", offset))
	}

	output, err := gs.executeGitCommand(repoPath, args...)
	if err != nil {
		return nil, fmt.Errorf("failed to get commit history: %w", err)
	}

	return gs.parseCommitHistory(string(output))
}

// GetCommitHistoryForFile retrieves commit history for a specific file
func (gs *GitService) GetCommitHistoryForFile(repoPath, filePath string, limit int) ([]Commit, error) {
	// Validate repository exists
	if !gs.IsValidGitRepository(repoPath) {
		return nil, fmt.Errorf("invalid Git repository: %s", repoPath)
	}

	// Clean file path
	filePath = strings.TrimPrefix(filePath, "/")
	if filePath == "" {
		return nil, fmt.Errorf("file path cannot be empty")
	}

	// Build git log command for specific file
	args := []string{"log", "--pretty=format:%H|%s|%an|%ae|%at|%P", "--no-merges", "--follow"}
	if limit > 0 {
		args = append(args, fmt.Sprintf("-%d", limit))
	}
	args = append(args, "--", filePath)

	output, err := gs.executeGitCommand(repoPath, args...)
	if err != nil {
		return nil, fmt.Errorf("failed to get commit history for file: %w", err)
	}

	return gs.parseCommitHistory(string(output))
}

// parseCommitHistory parses the output of git log command
func (gs *GitService) parseCommitHistory(output string) ([]Commit, error) {
	lines := strings.Split(strings.TrimSpace(output), "\n")
	if len(lines) == 1 && lines[0] == "" {
		return []Commit{}, nil // No commits
	}

	var commits []Commit
	for _, line := range lines {
		if line == "" {
			continue
		}

		commit, err := gs.parseCommitLine(line)
		if err != nil {
			return nil, fmt.Errorf("failed to parse commit line: %w", err)
		}

		commits = append(commits, commit)
	}

	return commits, nil
}

// parseCommitLine parses a single line from git log output
// Format: hash|subject|author|email|timestamp|parents
func (gs *GitService) parseCommitLine(line string) (Commit, error) {
	parts := strings.Split(line, "|")
	if len(parts) != 6 {
		return Commit{}, fmt.Errorf("invalid commit line format: %s", line)
	}

	hash := parts[0]
	message := parts[1]
	author := parts[2]
	email := parts[3]
	timestampStr := parts[4]
	parentsStr := parts[5]

	// Parse timestamp
	timestamp, err := strconv.ParseInt(timestampStr, 10, 64)
	if err != nil {
		return Commit{}, fmt.Errorf("invalid timestamp format: %s", timestampStr)
	}

	// Parse parents
	var parents []string
	if parentsStr != "" {
		parents = strings.Fields(parentsStr)
	}

	return Commit{
		Hash:      hash,
		Message:   message,
		Author:    author,
		Email:     email,
		Timestamp: time.Unix(timestamp, 0),
		Parents:   parents,
	}, nil
}

// GetCommit retrieves a specific commit by hash
func (gs *GitService) GetCommit(repoPath, commitHash string) (*Commit, error) {
	// Validate repository exists
	if !gs.IsValidGitRepository(repoPath) {
		return nil, fmt.Errorf("invalid Git repository: %s", repoPath)
	}

	if commitHash == "" {
		return nil, fmt.Errorf("commit hash cannot be empty")
	}

	// Get commit information
	args := []string{"log", "--pretty=format:%H|%s|%an|%ae|%at|%P", "-1", commitHash}
	output, err := gs.executeGitCommand(repoPath, args...)
	if err != nil {
		return nil, fmt.Errorf("failed to get commit: %w", err)
	}

	commits, err := gs.parseCommitHistory(string(output))
	if err != nil {
		return nil, err
	}

	if len(commits) == 0 {
		return nil, fmt.Errorf("commit not found: %s", commitHash)
	}

	return &commits[0], nil
}

// GetCommitCount returns the total number of commits in the repository
func (gs *GitService) GetCommitCount(repoPath string) (int, error) {
	// Validate repository exists
	if !gs.IsValidGitRepository(repoPath) {
		return 0, fmt.Errorf("invalid Git repository: %s", repoPath)
	}

	output, err := gs.executeGitCommand(repoPath, "rev-list", "--count", "HEAD")
	if err != nil {
		return 0, fmt.Errorf("failed to get commit count: %w", err)
	}

	count, err := strconv.Atoi(strings.TrimSpace(string(output)))
	if err != nil {
		return 0, fmt.Errorf("invalid commit count format: %s", string(output))
	}

	return count, nil
}

// GetCommitDiff retrieves the diff for a specific commit
func (gs *GitService) GetCommitDiff(repoPath, commitHash string) (*Diff, error) {
	// Validate repository exists
	if !gs.IsValidGitRepository(repoPath) {
		return nil, fmt.Errorf("invalid Git repository: %s", repoPath)
	}

	if commitHash == "" {
		return nil, fmt.Errorf("commit hash cannot be empty")
	}

	// Use git show to get commit diff
	output, err := gs.executeGitCommand(repoPath, "show", "--pretty=format:", "--name-status", commitHash)
	if err != nil {
		return nil, fmt.Errorf("failed to get commit diff: %w", err)
	}

	// Get detailed diff with unified format
	diffOutput, err := gs.executeGitCommand(repoPath, "show", "--pretty=format:", "--unified=3", commitHash)
	if err != nil {
		return nil, fmt.Errorf("failed to get detailed commit diff: %w", err)
	}

	return gs.parseCommitDiff(string(output), string(diffOutput))
}

// GetDiffBetweenCommits retrieves the diff between two commits
func (gs *GitService) GetDiffBetweenCommits(repoPath, fromCommit, toCommit string) (*Diff, error) {
	// Validate repository exists
	if !gs.IsValidGitRepository(repoPath) {
		return nil, fmt.Errorf("invalid Git repository: %s", repoPath)
	}

	if fromCommit == "" || toCommit == "" {
		return nil, fmt.Errorf("both commit hashes must be provided")
	}

	// Get file status changes
	statusOutput, err := gs.executeGitCommand(repoPath, "diff", "--name-status", fromCommit, toCommit)
	if err != nil {
		return nil, fmt.Errorf("failed to get diff status: %w", err)
	}

	// Get detailed diff
	diffOutput, err := gs.executeGitCommand(repoPath, "diff", "--unified=3", fromCommit, toCommit)
	if err != nil {
		return nil, fmt.Errorf("failed to get detailed diff: %w", err)
	}

	return gs.parseCommitDiff(string(statusOutput), string(diffOutput))
}

// parseCommitDiff parses the output of git show or git diff commands
func (gs *GitService) parseCommitDiff(statusOutput, diffOutput string) (*Diff, error) {
	diff := &Diff{Files: []FileDiff{}}

	// Parse file status changes first
	statusLines := strings.Split(strings.TrimSpace(statusOutput), "\n")
	fileStatuses := make(map[string]string)

	for _, line := range statusLines {
		if line == "" {
			continue
		}

		parts := strings.Fields(line)
		if len(parts) >= 2 {
			status := parts[0]
			path := parts[1]
			fileStatuses[path] = status
		}
	}

	// Parse the unified diff output
	diffLines := strings.Split(diffOutput, "\n")
	var currentFile *FileDiff
	var currentHunk *DiffHunk
	oldLineNum := 0
	newLineNum := 0

	for _, line := range diffLines {
		if strings.HasPrefix(line, "diff --git") {
			// New file diff starting
			if currentFile != nil {
				if currentHunk != nil {
					currentFile.Hunks = append(currentFile.Hunks, *currentHunk)
				}
				diff.Files = append(diff.Files, *currentFile)
			}

			// Parse file paths from diff --git a/path b/path
			parts := strings.Fields(line)
			if len(parts) >= 4 {
				oldPath := strings.TrimPrefix(parts[2], "a/")
				newPath := strings.TrimPrefix(parts[3], "b/")

				currentFile = &FileDiff{
					Path:    newPath,
					OldPath: oldPath,
					Hunks:   []DiffHunk{},
				}

				// Determine status
				if status, exists := fileStatuses[newPath]; exists {
					currentFile.Status = gs.parseFileStatus(status)
				} else if status, exists := fileStatuses[oldPath]; exists {
					currentFile.Status = gs.parseFileStatus(status)
				} else {
					currentFile.Status = "modified"
				}
			}
			currentHunk = nil

		} else if strings.HasPrefix(line, "@@") {
			// New hunk starting
			if currentHunk != nil && currentFile != nil {
				currentFile.Hunks = append(currentFile.Hunks, *currentHunk)
			}

			hunk, err := gs.parseHunkHeader(line)
			if err != nil {
				continue // Skip invalid hunk headers
			}

			currentHunk = &hunk
			oldLineNum = hunk.OldStart
			newLineNum = hunk.NewStart

		} else if currentHunk != nil {
			// Parse diff line
			if strings.HasPrefix(line, "+") && !strings.HasPrefix(line, "+++") {
				// Added line
				currentHunk.Lines = append(currentHunk.Lines, DiffLine{
					Type:    "added",
					Content: line[1:],
					NewNum:  newLineNum,
				})
				newLineNum++

			} else if strings.HasPrefix(line, "-") && !strings.HasPrefix(line, "---") {
				// Removed line
				currentHunk.Lines = append(currentHunk.Lines, DiffLine{
					Type:    "removed",
					Content: line[1:],
					OldNum:  oldLineNum,
				})
				oldLineNum++

			} else if strings.HasPrefix(line, " ") {
				// Context line
				currentHunk.Lines = append(currentHunk.Lines, DiffLine{
					Type:    "context",
					Content: line[1:],
					OldNum:  oldLineNum,
					NewNum:  newLineNum,
				})
				oldLineNum++
				newLineNum++

			} else if line == "\\ No newline at end of file" {
				// Handle missing newline indicator
				if len(currentHunk.Lines) > 0 {
					lastLine := &currentHunk.Lines[len(currentHunk.Lines)-1]
					lastLine.Content += " (no newline)"
				}
			}
		}

		// Check for binary file indicator
		if currentFile != nil && strings.Contains(line, "Binary files") {
			currentFile.IsBinary = true
		}
	}

	// Add the last file and hunk
	if currentFile != nil {
		if currentHunk != nil {
			currentFile.Hunks = append(currentFile.Hunks, *currentHunk)
		}
		diff.Files = append(diff.Files, *currentFile)
	}

	return diff, nil
}

// parseFileStatus converts Git status codes to readable status
func (gs *GitService) parseFileStatus(status string) string {
	switch status[0] {
	case 'A':
		return "added"
	case 'D':
		return "deleted"
	case 'M':
		return "modified"
	case 'R':
		return "renamed"
	case 'C':
		return "copied"
	case 'T':
		return "type_changed"
	default:
		return "modified"
	}
}

// parseHunkHeader parses a hunk header line like "@@ -1,4 +1,6 @@"
func (gs *GitService) parseHunkHeader(line string) (DiffHunk, error) {
	// Extract the range information from @@ -oldStart,oldLines +newStart,newLines @@
	parts := strings.Fields(line)
	if len(parts) < 3 {
		return DiffHunk{}, fmt.Errorf("invalid hunk header format")
	}

	oldRange := strings.TrimPrefix(parts[1], "-")
	newRange := strings.TrimPrefix(parts[2], "+")

	oldStart, oldLines, err := gs.parseRange(oldRange)
	if err != nil {
		return DiffHunk{}, fmt.Errorf("invalid old range: %w", err)
	}

	newStart, newLines, err := gs.parseRange(newRange)
	if err != nil {
		return DiffHunk{}, fmt.Errorf("invalid new range: %w", err)
	}

	return DiffHunk{
		OldStart: oldStart,
		OldLines: oldLines,
		NewStart: newStart,
		NewLines: newLines,
		Lines:    []DiffLine{},
	}, nil
}

// parseRange parses a range string like "1,4" or "1"
func (gs *GitService) parseRange(rangeStr string) (int, int, error) {
	parts := strings.Split(rangeStr, ",")

	start, err := strconv.Atoi(parts[0])
	if err != nil {
		return 0, 0, fmt.Errorf("invalid start line: %w", err)
	}

	lines := 1 // Default to 1 line if not specified
	if len(parts) > 1 {
		lines, err = strconv.Atoi(parts[1])
		if err != nil {
			return 0, 0, fmt.Errorf("invalid line count: %w", err)
		}
	}

	return start, lines, nil
}

// GetFileDiff retrieves the diff for a specific file in a commit
func (gs *GitService) GetFileDiff(repoPath, commitHash, filePath string) (*FileDiff, error) {
	// Validate repository exists
	if !gs.IsValidGitRepository(repoPath) {
		return nil, fmt.Errorf("invalid Git repository: %s", repoPath)
	}

	if commitHash == "" {
		return nil, fmt.Errorf("commit hash cannot be empty")
	}

	if filePath == "" {
		return nil, fmt.Errorf("file path cannot be empty")
	}

	// Clean file path
	filePath = strings.TrimPrefix(filePath, "/")

	// Get diff for specific file
	diffOutput, err := gs.executeGitCommand(repoPath, "show", "--pretty=format:", "--unified=3", commitHash, "--", filePath)
	if err != nil {
		return nil, fmt.Errorf("failed to get file diff: %w", err)
	}

	// Get file status
	statusOutput, err := gs.executeGitCommand(repoPath, "show", "--pretty=format:", "--name-status", commitHash, "--", filePath)
	if err != nil {
		return nil, fmt.Errorf("failed to get file status: %w", err)
	}

	diff, err := gs.parseCommitDiff(string(statusOutput), string(diffOutput))
	if err != nil {
		return nil, err
	}

	if len(diff.Files) == 0 {
		return nil, fmt.Errorf("file not found in commit: %s", filePath)
	}

	return &diff.Files[0], nil
}
