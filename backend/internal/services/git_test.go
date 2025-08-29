//nolint:errcheck // Test file - error checking not critical for cleanup operations
package services

import (
	"os"
	"os/exec"
	"path/filepath"
	"testing"
	"time"
)

func TestNewGitService(t *testing.T) {
	repoPath := "/tmp/test-repos"
	service := NewGitService(repoPath)

	if service.repositoriesPath != repoPath {
		t.Errorf("Expected repositoriesPath to be %s, got %s", repoPath, service.repositoriesPath)
	}
}

func TestValidateRepositoryName(t *testing.T) {
	service := NewGitService("/tmp")

	tests := []struct {
		name        string
		input       string
		expectError bool
	}{
		{"valid name", "my-repo", false},
		{"valid with underscore", "my_repo", false},
		{"valid with dot", "my.repo", false},
		{"valid alphanumeric", "myrepo123", false},
		{"empty name", "", true},
		{"invalid characters", "my repo!", true},
		{"invalid slash", "my/repo", true},
		{"reserved name", ".git", true},
		{"reserved dot", ".", true},
		{"reserved double dot", "..", true},
		{"too long", string(make([]byte, 101)), true},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := service.validateRepositoryName(tt.input)
			if tt.expectError && err == nil {
				t.Errorf("Expected error for input %s, but got none", tt.input)
			}
			if !tt.expectError && err != nil {
				t.Errorf("Expected no error for input %s, but got: %v", tt.input, err)
			}
		})
	}
}

func TestGetRepositoryPath(t *testing.T) {
	service := NewGitService("/tmp/repos")

	tests := []struct {
		name     string
		repoName string
		ownerID  int
		expected string
	}{
		{"basic path", "test-repo", 1, "/tmp/repos/1/test-repo.git"},
		{"different owner", "my-repo", 42, "/tmp/repos/42/my-repo.git"},
		{"repo with underscore", "my_repo", 1, "/tmp/repos/1/my_repo.git"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result := service.getRepositoryPath(tt.repoName, tt.ownerID)
			if result != tt.expected {
				t.Errorf("Expected %s, got %s", tt.expected, result)
			}
		})
	}
}

func TestInitRepository(t *testing.T) {
	// Create temporary directory for testing
	tempDir, err := os.MkdirTemp("", "git-service-test")
	if err != nil {
		t.Fatalf("Failed to create temp directory: %v", err)
	}
	defer os.RemoveAll(tempDir)

	service := NewGitService(tempDir)

	t.Run("successful initialization", func(t *testing.T) {
		repoName := "test-repo"
		ownerID := 1

		repoPath, err := service.InitRepository(repoName, ownerID)
		if err != nil {
			t.Fatalf("Failed to initialize repository: %v", err)
		}

		expectedPath := filepath.Join(tempDir, "1", "test-repo.git")
		if repoPath != expectedPath {
			t.Errorf("Expected path %s, got %s", expectedPath, repoPath)
		}

		// Check if directory was created
		if _, err := os.Stat(repoPath); os.IsNotExist(err) {
			t.Errorf("Repository directory was not created")
		}

		// Check if it's a valid Git repository
		if !service.IsValidGitRepository(repoPath) {
			t.Errorf("Created repository is not a valid Git repository")
		}
	})

	t.Run("invalid repository name", func(t *testing.T) {
		_, err := service.InitRepository("invalid/name", 1)
		if err == nil {
			t.Errorf("Expected error for invalid repository name")
		}
	})

	t.Run("repository already exists", func(t *testing.T) {
		repoName := "existing-repo"
		ownerID := 1

		// Create repository first time
		_, err := service.InitRepository(repoName, ownerID)
		if err != nil {
			t.Fatalf("Failed to initialize repository first time: %v", err)
		}

		// Try to create again
		_, err = service.InitRepository(repoName, ownerID)
		if err == nil {
			t.Errorf("Expected error when repository already exists")
		}
	})
}

func TestRepositoryExists(t *testing.T) {
	// Create temporary directory for testing
	tempDir, err := os.MkdirTemp("", "git-service-test")
	if err != nil {
		t.Fatalf("Failed to create temp directory: %v", err)
	}
	defer os.RemoveAll(tempDir)

	service := NewGitService(tempDir)

	t.Run("repository does not exist", func(t *testing.T) {
		exists := service.RepositoryExists("nonexistent", 1)
		if exists {
			t.Errorf("Expected repository to not exist")
		}
	})

	t.Run("repository exists", func(t *testing.T) {
		repoName := "test-repo"
		ownerID := 1

		// Create repository
		_, err := service.InitRepository(repoName, ownerID)
		if err != nil {
			t.Fatalf("Failed to initialize repository: %v", err)
		}

		// Check if it exists
		exists := service.RepositoryExists(repoName, ownerID)
		if !exists {
			t.Errorf("Expected repository to exist")
		}
	})
}

func TestDeleteRepository(t *testing.T) {
	// Create temporary directory for testing
	tempDir, err := os.MkdirTemp("", "git-service-test")
	if err != nil {
		t.Fatalf("Failed to create temp directory: %v", err)
	}
	defer os.RemoveAll(tempDir)

	service := NewGitService(tempDir)

	t.Run("delete existing repository", func(t *testing.T) {
		repoName := "test-repo"
		ownerID := 1

		// Create repository
		repoPath, err := service.InitRepository(repoName, ownerID)
		if err != nil {
			t.Fatalf("Failed to initialize repository: %v", err)
		}

		// Verify it exists
		if !service.RepositoryExists(repoName, ownerID) {
			t.Fatalf("Repository should exist before deletion")
		}

		// Delete repository
		err = service.DeleteRepository(repoName, ownerID)
		if err != nil {
			t.Fatalf("Failed to delete repository: %v", err)
		}

		// Verify it's gone
		if _, err := os.Stat(repoPath); !os.IsNotExist(err) {
			t.Errorf("Repository directory should be deleted")
		}

		if service.RepositoryExists(repoName, ownerID) {
			t.Errorf("Repository should not exist after deletion")
		}
	})

	t.Run("delete nonexistent repository", func(t *testing.T) {
		err := service.DeleteRepository("nonexistent", 1)
		if err == nil {
			t.Errorf("Expected error when deleting nonexistent repository")
		}
	})
}

func TestIsValidGitRepository(t *testing.T) {
	// Create temporary directory for testing
	tempDir, err := os.MkdirTemp("", "git-service-test")
	if err != nil {
		t.Fatalf("Failed to create temp directory: %v", err)
	}
	defer os.RemoveAll(tempDir)

	service := NewGitService(tempDir)

	t.Run("valid git repository", func(t *testing.T) {
		repoName := "test-repo"
		ownerID := 1

		repoPath, err := service.InitRepository(repoName, ownerID)
		if err != nil {
			t.Fatalf("Failed to initialize repository: %v", err)
		}

		if !service.IsValidGitRepository(repoPath) {
			t.Errorf("Should recognize valid Git repository")
		}
	})

	t.Run("invalid git repository", func(t *testing.T) {
		invalidPath := filepath.Join(tempDir, "not-a-repo")
		os.MkdirAll(invalidPath, 0755)

		if service.IsValidGitRepository(invalidPath) {
			t.Errorf("Should not recognize invalid Git repository")
		}
	})

	t.Run("nonexistent path", func(t *testing.T) {
		nonexistentPath := filepath.Join(tempDir, "does-not-exist")

		if service.IsValidGitRepository(nonexistentPath) {
			t.Errorf("Should not recognize nonexistent path as Git repository")
		}
	})
}

func TestGetFileTree(t *testing.T) {
	// Create temporary directory for testing
	tempDir, err := os.MkdirTemp("", "git-service-test")
	if err != nil {
		t.Fatalf("Failed to create temp directory: %v", err)
	}
	defer os.RemoveAll(tempDir)

	service := NewGitService(tempDir)

	t.Run("empty repository", func(t *testing.T) {
		// Create a test repository with no files
		repoName := "empty-repo"
		ownerID := 1
		repoPath, err := service.InitRepository(repoName, ownerID)
		if err != nil {
			t.Fatalf("Failed to initialize repository: %v", err)
		}

		// Try to get file tree from empty repository
		_, err = service.GetFileTree(repoPath, "HEAD", "")
		if err == nil {
			t.Errorf("Expected error for empty repository")
		}
	})

	t.Run("invalid repository", func(t *testing.T) {
		invalidPath := filepath.Join(tempDir, "invalid")
		_, err := service.GetFileTree(invalidPath, "HEAD", "")
		if err == nil {
			t.Errorf("Expected error for invalid repository")
		}
	})
}

func TestGetFileTreeWithCommits(t *testing.T) {
	// Create temporary directory for testing
	tempDir, err := os.MkdirTemp("", "git-service-test")
	if err != nil {
		t.Fatalf("Failed to create temp directory: %v", err)
	}
	defer os.RemoveAll(tempDir)

	service := NewGitService(tempDir)

	// Create a test repository with some files
	repoName := "test-repo"
	ownerID := 1
	repoPath, err := service.InitRepository(repoName, ownerID)
	if err != nil {
		t.Fatalf("Failed to initialize repository: %v", err)
	}

	// Create a working directory to add files
	workDir := filepath.Join(tempDir, "work")
	err = os.MkdirAll(workDir, 0755)
	if err != nil {
		t.Fatalf("Failed to create work directory: %v", err)
	}

	// Initialize as regular git repo and add some files
	setupTestRepository(t, workDir, repoPath)

	t.Run("get file tree from root", func(t *testing.T) {
		files, err := service.GetFileTree(repoPath, "HEAD", "")
		if err != nil {
			t.Fatalf("Failed to get file tree: %v", err)
		}

		if len(files) == 0 {
			t.Errorf("Expected files in repository, got none")
		}

		// Check that we have expected files
		foundReadme := false
		foundDir := false
		for _, file := range files {
			if file.Name == "README.md" && file.Type == "file" {
				foundReadme = true
			}
			if file.Name == "src" && file.Type == "directory" {
				foundDir = true
			}
		}

		if !foundReadme {
			t.Errorf("Expected to find README.md file")
		}
		if !foundDir {
			t.Errorf("Expected to find src directory")
		}
	})

	t.Run("get file tree from subdirectory", func(t *testing.T) {
		files, err := service.GetFileTree(repoPath, "HEAD", "src")
		if err != nil {
			t.Fatalf("Failed to get file tree from subdirectory: %v", err)
		}

		if len(files) == 0 {
			t.Errorf("Expected files in src directory, got none")
		}

		// Check that we have the expected file
		foundMain := false
		for _, file := range files {
			if file.Name == "main.go" && file.Type == "file" {
				foundMain = true
				if file.Path != "src/main.go" {
					t.Errorf("Expected path 'src/main.go', got '%s'", file.Path)
				}
			}
		}

		if !foundMain {
			t.Errorf("Expected to find main.go file in src directory")
		}
	})

	t.Run("invalid reference", func(t *testing.T) {
		_, err := service.GetFileTree(repoPath, "nonexistent-ref", "")
		if err == nil {
			t.Errorf("Expected error for invalid reference")
		}
	})
}

func TestGetFileTreeRecursive(t *testing.T) {
	// Create temporary directory for testing
	tempDir, err := os.MkdirTemp("", "git-service-test")
	if err != nil {
		t.Fatalf("Failed to create temp directory: %v", err)
	}
	defer os.RemoveAll(tempDir)

	service := NewGitService(tempDir)

	// Create a test repository with some files
	repoName := "test-repo"
	ownerID := 1
	repoPath, err := service.InitRepository(repoName, ownerID)
	if err != nil {
		t.Fatalf("Failed to initialize repository: %v", err)
	}

	// Create a working directory to add files
	workDir := filepath.Join(tempDir, "work")
	err = os.MkdirAll(workDir, 0755)
	if err != nil {
		t.Fatalf("Failed to create work directory: %v", err)
	}

	// Initialize as regular git repo and add some files
	setupTestRepository(t, workDir, repoPath)

	t.Run("get recursive file tree", func(t *testing.T) {
		files, err := service.GetFileTreeRecursive(repoPath, "HEAD")
		if err != nil {
			t.Fatalf("Failed to get recursive file tree: %v", err)
		}

		if len(files) < 2 {
			t.Errorf("Expected at least 2 files in recursive listing, got %d", len(files))
		}

		// Check that we have expected files with correct paths
		foundReadme := false
		foundMain := false
		for _, file := range files {
			if file.Name == "README.md" && file.Path == "README.md" {
				foundReadme = true
			}
			if file.Name == "main.go" && file.Path == "src/main.go" {
				foundMain = true
			}
		}

		if !foundReadme {
			t.Errorf("Expected to find README.md in recursive listing")
		}
		if !foundMain {
			t.Errorf("Expected to find src/main.go in recursive listing")
		}
	})
}

func TestGetDirectoryContents(t *testing.T) {
	// Create temporary directory for testing
	tempDir, err := os.MkdirTemp("", "git-service-test")
	if err != nil {
		t.Fatalf("Failed to create temp directory: %v", err)
	}
	defer os.RemoveAll(tempDir)

	service := NewGitService(tempDir)

	// Create a test repository with some files
	repoName := "test-repo"
	ownerID := 1
	repoPath, err := service.InitRepository(repoName, ownerID)
	if err != nil {
		t.Fatalf("Failed to initialize repository: %v", err)
	}

	// Create a working directory to add files
	workDir := filepath.Join(tempDir, "work")
	err = os.MkdirAll(workDir, 0755)
	if err != nil {
		t.Fatalf("Failed to create work directory: %v", err)
	}

	// Initialize as regular git repo and add some files
	setupTestRepository(t, workDir, repoPath)

	t.Run("get root directory contents", func(t *testing.T) {
		files, err := service.GetDirectoryContents(repoPath, "HEAD", "")
		if err != nil {
			t.Fatalf("Failed to get directory contents: %v", err)
		}

		// Should only contain direct children, not recursive
		foundReadme := false
		foundSrcDir := false
		foundMainGo := false

		for _, file := range files {
			if file.Name == "README.md" {
				foundReadme = true
			}
			if file.Name == "src" && file.Type == "directory" {
				foundSrcDir = true
			}
			if file.Name == "main.go" {
				foundMainGo = true // This should NOT be found in root
			}
		}

		if !foundReadme {
			t.Errorf("Expected to find README.md in root directory")
		}
		if !foundSrcDir {
			t.Errorf("Expected to find src directory in root")
		}
		if foundMainGo {
			t.Errorf("Should not find main.go in root directory (it's in src/)")
		}
	})

	t.Run("get subdirectory contents", func(t *testing.T) {
		files, err := service.GetDirectoryContents(repoPath, "HEAD", "src")
		if err != nil {
			t.Fatalf("Failed to get subdirectory contents: %v", err)
		}

		foundMain := false
		for _, file := range files {
			if file.Name == "main.go" && file.Type == "file" {
				foundMain = true
			}
		}

		if !foundMain {
			t.Errorf("Expected to find main.go in src directory")
		}
	})
}

func TestParseFileTreeLine(t *testing.T) {
	service := NewGitService("/tmp")

	tests := []struct {
		name     string
		line     string
		basePath string
		expected FileInfo
		hasError bool
	}{
		{
			name:     "file entry",
			line:     "100644 blob a1b2c3d4e5f6 1234\tREADME.md",
			basePath: "",
			expected: FileInfo{
				Name: "README.md",
				Path: "README.md",
				Type: "file",
				Size: 1234,
				Mode: "100644",
				Hash: "a1b2c3d4e5f6",
			},
		},
		{
			name:     "directory entry",
			line:     "040000 tree a1b2c3d4e5f6 -\tsrc",
			basePath: "",
			expected: FileInfo{
				Name: "src",
				Path: "src",
				Type: "directory",
				Size: 0,
				Mode: "040000",
				Hash: "a1b2c3d4e5f6",
			},
		},
		{
			name:     "file in subdirectory",
			line:     "100644 blob a1b2c3d4e5f6 567\tmain.go",
			basePath: "src",
			expected: FileInfo{
				Name: "main.go",
				Path: "main.go",
				Type: "file",
				Size: 567,
				Mode: "100644",
				Hash: "a1b2c3d4e5f6",
			},
		},
		{
			name:     "invalid format - no tab",
			line:     "100644 blob a1b2c3d4e5f6 1234 README.md",
			basePath: "",
			hasError: true,
		},
		{
			name:     "invalid format - wrong metadata count",
			line:     "100644 blob a1b2c3d4e5f6\tREADME.md",
			basePath: "",
			hasError: true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result, err := service.parseFileTreeLine(tt.line, tt.basePath)

			if tt.hasError {
				if err == nil {
					t.Errorf("Expected error but got none")
				}
				return
			}

			if err != nil {
				t.Fatalf("Unexpected error: %v", err)
			}

			if result.Name != tt.expected.Name {
				t.Errorf("Expected name %s, got %s", tt.expected.Name, result.Name)
			}
			if result.Path != tt.expected.Path {
				t.Errorf("Expected path %s, got %s", tt.expected.Path, result.Path)
			}
			if result.Type != tt.expected.Type {
				t.Errorf("Expected type %s, got %s", tt.expected.Type, result.Type)
			}
			if result.Size != tt.expected.Size {
				t.Errorf("Expected size %d, got %d", tt.expected.Size, result.Size)
			}
			if result.Mode != tt.expected.Mode {
				t.Errorf("Expected mode %s, got %s", tt.expected.Mode, result.Mode)
			}
			if result.Hash != tt.expected.Hash {
				t.Errorf("Expected hash %s, got %s", tt.expected.Hash, result.Hash)
			}
		})
	}
}

// setupTestRepository creates a test repository with some files for testing
func setupTestRepository(t *testing.T, workDir, bareRepoPath string) {
	// Clone the bare repository to work directory
	cmd := exec.Command("git", "clone", bareRepoPath, workDir)
	if err := cmd.Run(); err != nil {
		t.Fatalf("Failed to clone repository: %v", err)
	}

	// Configure git user for commits
	exec.Command("git", "-C", workDir, "config", "user.name", "Test User").Run()
	exec.Command("git", "-C", workDir, "config", "user.email", "test@example.com").Run()

	// Create some test files
	readmeContent := "# Test Repository\n\nThis is a test repository."
	err := os.WriteFile(filepath.Join(workDir, "README.md"), []byte(readmeContent), 0644)
	if err != nil {
		t.Fatalf("Failed to create README.md: %v", err)
	}

	// Create src directory and main.go
	srcDir := filepath.Join(workDir, "src")
	err = os.MkdirAll(srcDir, 0755)
	if err != nil {
		t.Fatalf("Failed to create src directory: %v", err)
	}

	mainContent := "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tfmt.Println(\"Hello, World!\")\n}"
	err = os.WriteFile(filepath.Join(srcDir, "main.go"), []byte(mainContent), 0644)
	if err != nil {
		t.Fatalf("Failed to create main.go: %v", err)
	}

	// Add files to git
	exec.Command("git", "-C", workDir, "add", ".").Run()
	exec.Command("git", "-C", workDir, "commit", "-m", "Initial commit").Run()

	// Push to bare repository (use main as default branch)
	exec.Command("git", "-C", workDir, "branch", "-M", "main").Run()
	exec.Command("git", "-C", workDir, "push", "origin", "main").Run()
}

func TestGetFileContent(t *testing.T) {
	// Create temporary directory for testing
	tempDir, err := os.MkdirTemp("", "git-service-test")
	if err != nil {
		t.Fatalf("Failed to create temp directory: %v", err)
	}
	defer os.RemoveAll(tempDir)

	service := NewGitService(tempDir)

	// Create a test repository with some files
	repoName := "test-repo"
	ownerID := 1
	repoPath, err := service.InitRepository(repoName, ownerID)
	if err != nil {
		t.Fatalf("Failed to initialize repository: %v", err)
	}

	// Create a working directory to add files
	workDir := filepath.Join(tempDir, "work")
	err = os.MkdirAll(workDir, 0755)
	if err != nil {
		t.Fatalf("Failed to create work directory: %v", err)
	}

	// Initialize as regular git repo and add some files
	setupTestRepository(t, workDir, repoPath)

	t.Run("get file content", func(t *testing.T) {
		content, err := service.GetFileContent(repoPath, "README.md", "HEAD")
		if err != nil {
			t.Fatalf("Failed to get file content: %v", err)
		}

		expectedContent := "# Test Repository\n\nThis is a test repository."
		if string(content) != expectedContent {
			t.Errorf("Expected content %q, got %q", expectedContent, string(content))
		}
	})

	t.Run("get file content from subdirectory", func(t *testing.T) {
		content, err := service.GetFileContent(repoPath, "src/main.go", "HEAD")
		if err != nil {
			t.Fatalf("Failed to get file content from subdirectory: %v", err)
		}

		expectedContent := "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tfmt.Println(\"Hello, World!\")\n}"
		if string(content) != expectedContent {
			t.Errorf("Expected content %q, got %q", expectedContent, string(content))
		}
	})

	t.Run("get file content as string", func(t *testing.T) {
		content, err := service.GetFileContentAsString(repoPath, "README.md", "HEAD")
		if err != nil {
			t.Fatalf("Failed to get file content as string: %v", err)
		}

		expectedContent := "# Test Repository\n\nThis is a test repository."
		if content != expectedContent {
			t.Errorf("Expected content %q, got %q", expectedContent, content)
		}
	})

	t.Run("nonexistent file", func(t *testing.T) {
		_, err := service.GetFileContent(repoPath, "nonexistent.txt", "HEAD")
		if err == nil {
			t.Errorf("Expected error for nonexistent file")
		}
	})

	t.Run("invalid repository", func(t *testing.T) {
		invalidPath := filepath.Join(tempDir, "invalid")
		_, err := service.GetFileContent(invalidPath, "README.md", "HEAD")
		if err == nil {
			t.Errorf("Expected error for invalid repository")
		}
	})

	t.Run("empty file path", func(t *testing.T) {
		_, err := service.GetFileContent(repoPath, "", "HEAD")
		if err == nil {
			t.Errorf("Expected error for empty file path")
		}
	})
}

func TestIsBinaryFile(t *testing.T) {
	service := NewGitService("/tmp")

	tests := []struct {
		name     string
		content  []byte
		expected bool
	}{
		{
			name:     "text file",
			content:  []byte("Hello, World!\nThis is a text file."),
			expected: false,
		},
		{
			name:     "binary file with null byte",
			content:  []byte("Hello\x00World"),
			expected: true,
		},
		{
			name:     "empty file",
			content:  []byte(""),
			expected: false,
		},
		{
			name:     "file with unicode",
			content:  []byte("Hello, 世界! 🌍"),
			expected: false,
		},
		{
			name:     "binary file at end",
			content:  append([]byte("Some text content"), 0),
			expected: true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result := service.IsBinaryFile(tt.content)
			if result != tt.expected {
				t.Errorf("Expected %v, got %v", tt.expected, result)
			}
		})
	}
}

func TestGetFileExtension(t *testing.T) {
	service := NewGitService("/tmp")

	tests := []struct {
		name     string
		filePath string
		expected string
	}{
		{"go file", "main.go", "go"},
		{"markdown file", "README.md", "md"},
		{"javascript file", "script.js", "js"},
		{"typescript file", "app.ts", "ts"},
		{"no extension", "Makefile", ""},
		{"hidden file", ".gitignore", "gitignore"},
		{"multiple dots", "config.yaml.template", "template"},
		{"path with directories", "src/components/App.vue", "vue"},
		{"uppercase extension", "Document.PDF", "pdf"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result := service.GetFileExtension(tt.filePath)
			if result != tt.expected {
				t.Errorf("Expected %q, got %q", tt.expected, result)
			}
		})
	}
}

func TestGetFileInfo(t *testing.T) {
	// Create temporary directory for testing
	tempDir, err := os.MkdirTemp("", "git-service-test")
	if err != nil {
		t.Fatalf("Failed to create temp directory: %v", err)
	}
	defer os.RemoveAll(tempDir)

	service := NewGitService(tempDir)

	// Create a test repository with some files
	repoName := "test-repo"
	ownerID := 1
	repoPath, err := service.InitRepository(repoName, ownerID)
	if err != nil {
		t.Fatalf("Failed to initialize repository: %v", err)
	}

	// Create a working directory to add files
	workDir := filepath.Join(tempDir, "work")
	err = os.MkdirAll(workDir, 0755)
	if err != nil {
		t.Fatalf("Failed to create work directory: %v", err)
	}

	// Initialize as regular git repo and add some files
	setupTestRepository(t, workDir, repoPath)

	t.Run("get file info", func(t *testing.T) {
		fileInfo, err := service.GetFileInfo(repoPath, "README.md", "HEAD")
		if err != nil {
			t.Fatalf("Failed to get file info: %v", err)
		}

		if fileInfo.Name != "README.md" {
			t.Errorf("Expected name 'README.md', got '%s'", fileInfo.Name)
		}
		if fileInfo.Type != "file" {
			t.Errorf("Expected type 'file', got '%s'", fileInfo.Type)
		}
		if fileInfo.Size <= 0 {
			t.Errorf("Expected positive size, got %d", fileInfo.Size)
		}
	})

	t.Run("get file info from subdirectory", func(t *testing.T) {
		fileInfo, err := service.GetFileInfo(repoPath, "src/main.go", "HEAD")
		if err != nil {
			t.Fatalf("Failed to get file info from subdirectory: %v", err)
		}

		if fileInfo.Name != "main.go" {
			t.Errorf("Expected name 'main.go', got '%s'", fileInfo.Name)
		}
		if fileInfo.Type != "file" {
			t.Errorf("Expected type 'file', got '%s'", fileInfo.Type)
		}
	})

	t.Run("nonexistent file", func(t *testing.T) {
		_, err := service.GetFileInfo(repoPath, "nonexistent.txt", "HEAD")
		if err == nil {
			t.Errorf("Expected error for nonexistent file")
		}
	})
}

func TestGetFileContentWithInfo(t *testing.T) {
	// Create temporary directory for testing
	tempDir, err := os.MkdirTemp("", "git-service-test")
	if err != nil {
		t.Fatalf("Failed to create temp directory: %v", err)
	}
	defer os.RemoveAll(tempDir)

	service := NewGitService(tempDir)

	// Create a test repository with some files
	repoName := "test-repo"
	ownerID := 1
	repoPath, err := service.InitRepository(repoName, ownerID)
	if err != nil {
		t.Fatalf("Failed to initialize repository: %v", err)
	}

	// Create a working directory to add files
	workDir := filepath.Join(tempDir, "work")
	err = os.MkdirAll(workDir, 0755)
	if err != nil {
		t.Fatalf("Failed to create work directory: %v", err)
	}

	// Initialize as regular git repo and add some files
	setupTestRepository(t, workDir, repoPath)

	t.Run("get text file content with info", func(t *testing.T) {
		info, err := service.GetFileContentWithInfo(repoPath, "README.md", "HEAD")
		if err != nil {
			t.Fatalf("Failed to get file content with info: %v", err)
		}

		if info.IsBinary {
			t.Errorf("Expected text file, got binary")
		}
		if info.Extension != "md" {
			t.Errorf("Expected extension 'md', got '%s'", info.Extension)
		}
		if info.MimeType != "text/markdown" {
			t.Errorf("Expected MIME type 'text/markdown', got '%s'", info.MimeType)
		}
		if info.Size <= 0 {
			t.Errorf("Expected positive size, got %d", info.Size)
		}
		if len(info.Content) == 0 {
			t.Errorf("Expected content for text file")
		}
	})

	t.Run("get go file content with info", func(t *testing.T) {
		info, err := service.GetFileContentWithInfo(repoPath, "src/main.go", "HEAD")
		if err != nil {
			t.Fatalf("Failed to get Go file content with info: %v", err)
		}

		if info.IsBinary {
			t.Errorf("Expected text file, got binary")
		}
		if info.Extension != "go" {
			t.Errorf("Expected extension 'go', got '%s'", info.Extension)
		}
		if info.MimeType != "text/x-go" {
			t.Errorf("Expected MIME type 'text/x-go', got '%s'", info.MimeType)
		}
	})
}

func TestGetMimeType(t *testing.T) {
	service := NewGitService("/tmp")

	tests := []struct {
		extension string
		expected  string
	}{
		{"go", "text/x-go"},
		{"js", "text/javascript"},
		{"ts", "text/typescript"},
		{"md", "text/markdown"},
		{"html", "text/html"},
		{"css", "text/css"},
		{"json", "application/json"},
		{"py", "text/x-python"},
		{"java", "text/x-java"},
		{"unknown", "text/plain"},
		{"", "text/plain"},
	}

	for _, tt := range tests {
		t.Run(tt.extension, func(t *testing.T) {
			result := service.getMimeType(tt.extension)
			if result != tt.expected {
				t.Errorf("Expected %q, got %q", tt.expected, result)
			}
		})
	}
}

func TestGetCommitHistory(t *testing.T) {
	// Create temporary directory for testing
	tempDir, err := os.MkdirTemp("", "git-service-test")
	if err != nil {
		t.Fatalf("Failed to create temp directory: %v", err)
	}
	defer os.RemoveAll(tempDir)

	service := NewGitService(tempDir)

	// Create a test repository with some files
	repoName := "test-repo"
	ownerID := 1
	repoPath, err := service.InitRepository(repoName, ownerID)
	if err != nil {
		t.Fatalf("Failed to initialize repository: %v", err)
	}

	// Create a working directory to add files
	workDir := filepath.Join(tempDir, "work")
	err = os.MkdirAll(workDir, 0755)
	if err != nil {
		t.Fatalf("Failed to create work directory: %v", err)
	}

	// Initialize as regular git repo and add some files with multiple commits
	setupTestRepositoryWithMultipleCommits(t, workDir, repoPath)

	t.Run("get commit history", func(t *testing.T) {
		commits, err := service.GetCommitHistory(repoPath, 0)
		if err != nil {
			t.Fatalf("Failed to get commit history: %v", err)
		}

		if len(commits) < 2 {
			t.Errorf("Expected at least 2 commits, got %d", len(commits))
		}

		// Check first commit (most recent)
		firstCommit := commits[0]
		if firstCommit.Hash == "" {
			t.Errorf("Expected commit hash to be non-empty")
		}
		if firstCommit.Author == "" {
			t.Errorf("Expected commit author to be non-empty")
		}
		if firstCommit.Email == "" {
			t.Errorf("Expected commit email to be non-empty")
		}
		if firstCommit.Timestamp.IsZero() {
			t.Errorf("Expected commit timestamp to be non-zero")
		}
	})

	t.Run("get commit history with limit", func(t *testing.T) {
		commits, err := service.GetCommitHistory(repoPath, 1)
		if err != nil {
			t.Fatalf("Failed to get commit history with limit: %v", err)
		}

		if len(commits) != 1 {
			t.Errorf("Expected 1 commit, got %d", len(commits))
		}
	})

	t.Run("invalid repository", func(t *testing.T) {
		invalidPath := filepath.Join(tempDir, "invalid")
		_, err := service.GetCommitHistory(invalidPath, 0)
		if err == nil {
			t.Errorf("Expected error for invalid repository")
		}
	})
}

func TestGetCommitHistoryWithPagination(t *testing.T) {
	// Create temporary directory for testing
	tempDir, err := os.MkdirTemp("", "git-service-test")
	if err != nil {
		t.Fatalf("Failed to create temp directory: %v", err)
	}
	defer os.RemoveAll(tempDir)

	service := NewGitService(tempDir)

	// Create a test repository with some files
	repoName := "test-repo"
	ownerID := 1
	repoPath, err := service.InitRepository(repoName, ownerID)
	if err != nil {
		t.Fatalf("Failed to initialize repository: %v", err)
	}

	// Create a working directory to add files
	workDir := filepath.Join(tempDir, "work")
	err = os.MkdirAll(workDir, 0755)
	if err != nil {
		t.Fatalf("Failed to create work directory: %v", err)
	}

	// Initialize as regular git repo and add some files with multiple commits
	setupTestRepositoryWithMultipleCommits(t, workDir, repoPath)

	t.Run("get first page", func(t *testing.T) {
		commits, err := service.GetCommitHistoryWithPagination(repoPath, 1, 0)
		if err != nil {
			t.Fatalf("Failed to get first page: %v", err)
		}

		if len(commits) != 1 {
			t.Errorf("Expected 1 commit, got %d", len(commits))
		}
	})

	t.Run("get second page", func(t *testing.T) {
		commits, err := service.GetCommitHistoryWithPagination(repoPath, 1, 1)
		if err != nil {
			t.Fatalf("Failed to get second page: %v", err)
		}

		if len(commits) != 1 {
			t.Errorf("Expected 1 commit, got %d", len(commits))
		}
	})

	t.Run("get all commits with pagination", func(t *testing.T) {
		// Get first page
		firstPage, err := service.GetCommitHistoryWithPagination(repoPath, 1, 0)
		if err != nil {
			t.Fatalf("Failed to get first page: %v", err)
		}

		// Get second page
		secondPage, err := service.GetCommitHistoryWithPagination(repoPath, 1, 1)
		if err != nil {
			t.Fatalf("Failed to get second page: %v", err)
		}

		// Ensure different commits
		if len(firstPage) > 0 && len(secondPage) > 0 {
			if firstPage[0].Hash == secondPage[0].Hash {
				t.Errorf("Expected different commits on different pages")
			}
		}
	})
}

func TestGetCommitHistoryForFile(t *testing.T) {
	// Create temporary directory for testing
	tempDir, err := os.MkdirTemp("", "git-service-test")
	if err != nil {
		t.Fatalf("Failed to create temp directory: %v", err)
	}
	defer os.RemoveAll(tempDir)

	service := NewGitService(tempDir)

	// Create a test repository with some files
	repoName := "test-repo"
	ownerID := 1
	repoPath, err := service.InitRepository(repoName, ownerID)
	if err != nil {
		t.Fatalf("Failed to initialize repository: %v", err)
	}

	// Create a working directory to add files
	workDir := filepath.Join(tempDir, "work")
	err = os.MkdirAll(workDir, 0755)
	if err != nil {
		t.Fatalf("Failed to create work directory: %v", err)
	}

	// Initialize as regular git repo and add some files with multiple commits
	setupTestRepositoryWithMultipleCommits(t, workDir, repoPath)

	t.Run("get commit history for specific file", func(t *testing.T) {
		commits, err := service.GetCommitHistoryForFile(repoPath, "README.md", 0)
		if err != nil {
			t.Fatalf("Failed to get commit history for file: %v", err)
		}

		if len(commits) == 0 {
			t.Errorf("Expected commits for README.md file")
		}

		// All commits should have modified README.md
		for _, commit := range commits {
			if commit.Hash == "" {
				t.Errorf("Expected commit hash to be non-empty")
			}
		}
	})

	t.Run("get commit history for nonexistent file", func(t *testing.T) {
		commits, err := service.GetCommitHistoryForFile(repoPath, "nonexistent.txt", 0)
		if err != nil {
			t.Fatalf("Failed to get commit history for nonexistent file: %v", err)
		}

		if len(commits) != 0 {
			t.Errorf("Expected no commits for nonexistent file, got %d", len(commits))
		}
	})

	t.Run("empty file path", func(t *testing.T) {
		_, err := service.GetCommitHistoryForFile(repoPath, "", 0)
		if err == nil {
			t.Errorf("Expected error for empty file path")
		}
	})
}

func TestGetCommit(t *testing.T) {
	// Create temporary directory for testing
	tempDir, err := os.MkdirTemp("", "git-service-test")
	if err != nil {
		t.Fatalf("Failed to create temp directory: %v", err)
	}
	defer os.RemoveAll(tempDir)

	service := NewGitService(tempDir)

	// Create a test repository with some files
	repoName := "test-repo"
	ownerID := 1
	repoPath, err := service.InitRepository(repoName, ownerID)
	if err != nil {
		t.Fatalf("Failed to initialize repository: %v", err)
	}

	// Create a working directory to add files
	workDir := filepath.Join(tempDir, "work")
	err = os.MkdirAll(workDir, 0755)
	if err != nil {
		t.Fatalf("Failed to create work directory: %v", err)
	}

	// Initialize as regular git repo and add some files with multiple commits
	setupTestRepositoryWithMultipleCommits(t, workDir, repoPath)

	t.Run("get specific commit", func(t *testing.T) {
		// First get commit history to get a valid hash
		commits, err := service.GetCommitHistory(repoPath, 1)
		if err != nil {
			t.Fatalf("Failed to get commit history: %v", err)
		}

		if len(commits) == 0 {
			t.Fatalf("No commits found")
		}

		commitHash := commits[0].Hash

		// Get the specific commit
		commit, err := service.GetCommit(repoPath, commitHash)
		if err != nil {
			t.Fatalf("Failed to get specific commit: %v", err)
		}

		if commit.Hash != commitHash {
			t.Errorf("Expected commit hash %s, got %s", commitHash, commit.Hash)
		}
		if commit.Author == "" {
			t.Errorf("Expected commit author to be non-empty")
		}
		if commit.Message == "" {
			t.Errorf("Expected commit message to be non-empty")
		}
	})

	t.Run("nonexistent commit", func(t *testing.T) {
		_, err := service.GetCommit(repoPath, "nonexistent123456789")
		if err == nil {
			t.Errorf("Expected error for nonexistent commit")
		}
	})

	t.Run("empty commit hash", func(t *testing.T) {
		_, err := service.GetCommit(repoPath, "")
		if err == nil {
			t.Errorf("Expected error for empty commit hash")
		}
	})
}

func TestGetCommitCount(t *testing.T) {
	// Create temporary directory for testing
	tempDir, err := os.MkdirTemp("", "git-service-test")
	if err != nil {
		t.Fatalf("Failed to create temp directory: %v", err)
	}
	defer os.RemoveAll(tempDir)

	service := NewGitService(tempDir)

	// Create a test repository with some files
	repoName := "test-repo"
	ownerID := 1
	repoPath, err := service.InitRepository(repoName, ownerID)
	if err != nil {
		t.Fatalf("Failed to initialize repository: %v", err)
	}

	// Create a working directory to add files
	workDir := filepath.Join(tempDir, "work")
	err = os.MkdirAll(workDir, 0755)
	if err != nil {
		t.Fatalf("Failed to create work directory: %v", err)
	}

	// Initialize as regular git repo and add some files with multiple commits
	setupTestRepositoryWithMultipleCommits(t, workDir, repoPath)

	t.Run("get commit count", func(t *testing.T) {
		count, err := service.GetCommitCount(repoPath)
		if err != nil {
			t.Fatalf("Failed to get commit count: %v", err)
		}

		if count < 2 {
			t.Errorf("Expected at least 2 commits, got %d", count)
		}
	})

	t.Run("invalid repository", func(t *testing.T) {
		invalidPath := filepath.Join(tempDir, "invalid")
		_, err := service.GetCommitCount(invalidPath)
		if err == nil {
			t.Errorf("Expected error for invalid repository")
		}
	})
}

func TestParseCommitLine(t *testing.T) {
	service := NewGitService("/tmp")

	tests := []struct {
		name     string
		line     string
		expected Commit
		hasError bool
	}{
		{
			name: "valid commit line",
			line: "abc123def456|Initial commit|John Doe|john@example.com|1609459200|",
			expected: Commit{
				Hash:      "abc123def456",
				Message:   "Initial commit",
				Author:    "John Doe",
				Email:     "john@example.com",
				Timestamp: time.Unix(1609459200, 0),
				Parents:   []string{},
			},
		},
		{
			name: "commit with parents",
			line: "def456ghi789|Merge commit|Jane Smith|jane@example.com|1609545600|abc123def456 ghi789jkl012",
			expected: Commit{
				Hash:      "def456ghi789",
				Message:   "Merge commit",
				Author:    "Jane Smith",
				Email:     "jane@example.com",
				Timestamp: time.Unix(1609545600, 0),
				Parents:   []string{"abc123def456", "ghi789jkl012"},
			},
		},
		{
			name:     "invalid format - wrong field count",
			line:     "abc123def456|Initial commit|John Doe|john@example.com",
			hasError: true,
		},
		{
			name:     "invalid timestamp",
			line:     "abc123def456|Initial commit|John Doe|john@example.com|invalid|",
			hasError: true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result, err := service.parseCommitLine(tt.line)

			if tt.hasError {
				if err == nil {
					t.Errorf("Expected error but got none")
				}
				return
			}

			if err != nil {
				t.Fatalf("Unexpected error: %v", err)
			}

			if result.Hash != tt.expected.Hash {
				t.Errorf("Expected hash %s, got %s", tt.expected.Hash, result.Hash)
			}
			if result.Message != tt.expected.Message {
				t.Errorf("Expected message %s, got %s", tt.expected.Message, result.Message)
			}
			if result.Author != tt.expected.Author {
				t.Errorf("Expected author %s, got %s", tt.expected.Author, result.Author)
			}
			if result.Email != tt.expected.Email {
				t.Errorf("Expected email %s, got %s", tt.expected.Email, result.Email)
			}
			if !result.Timestamp.Equal(tt.expected.Timestamp) {
				t.Errorf("Expected timestamp %v, got %v", tt.expected.Timestamp, result.Timestamp)
			}
			if len(result.Parents) != len(tt.expected.Parents) {
				t.Errorf("Expected %d parents, got %d", len(tt.expected.Parents), len(result.Parents))
			}
			for i, parent := range tt.expected.Parents {
				if i < len(result.Parents) && result.Parents[i] != parent {
					t.Errorf("Expected parent %s, got %s", parent, result.Parents[i])
				}
			}
		})
	}
}

// setupTestRepositoryWithMultipleCommits creates a test repository with multiple commits
func setupTestRepositoryWithMultipleCommits(t *testing.T, workDir, bareRepoPath string) {
	// Clone the bare repository to work directory
	cmd := exec.Command("git", "clone", bareRepoPath, workDir)
	if err := cmd.Run(); err != nil {
		t.Fatalf("Failed to clone repository: %v", err)
	}

	// Configure git user for commits
	exec.Command("git", "-C", workDir, "config", "user.name", "Test User").Run()
	exec.Command("git", "-C", workDir, "config", "user.email", "test@example.com").Run()

	// Create first commit
	readmeContent := "# Test Repository\n\nThis is a test repository."
	err := os.WriteFile(filepath.Join(workDir, "README.md"), []byte(readmeContent), 0644)
	if err != nil {
		t.Fatalf("Failed to create README.md: %v", err)
	}

	exec.Command("git", "-C", workDir, "add", "README.md").Run()
	exec.Command("git", "-C", workDir, "commit", "-m", "Initial commit").Run()

	// Create second commit with more files
	srcDir := filepath.Join(workDir, "src")
	err = os.MkdirAll(srcDir, 0755)
	if err != nil {
		t.Fatalf("Failed to create src directory: %v", err)
	}

	mainContent := "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tfmt.Println(\"Hello, World!\")\n}"
	err = os.WriteFile(filepath.Join(srcDir, "main.go"), []byte(mainContent), 0644)
	if err != nil {
		t.Fatalf("Failed to create main.go: %v", err)
	}

	exec.Command("git", "-C", workDir, "add", "src/main.go").Run()
	exec.Command("git", "-C", workDir, "commit", "-m", "Add main.go").Run()

	// Create third commit - modify README
	updatedReadme := "# Test Repository\n\nThis is a test repository.\n\n## Features\n\n- Git operations\n- File browsing"
	err = os.WriteFile(filepath.Join(workDir, "README.md"), []byte(updatedReadme), 0644)
	if err != nil {
		t.Fatalf("Failed to update README.md: %v", err)
	}

	exec.Command("git", "-C", workDir, "add", "README.md").Run()
	exec.Command("git", "-C", workDir, "commit", "-m", "Update README with features").Run()

	// Push to bare repository (use main as default branch)
	exec.Command("git", "-C", workDir, "branch", "-M", "main").Run()
	exec.Command("git", "-C", workDir, "push", "origin", "main").Run()
}

func TestGetCommitDiff(t *testing.T) {
	// Create temporary directory for testing
	tempDir, err := os.MkdirTemp("", "git-service-test")
	if err != nil {
		t.Fatalf("Failed to create temp directory: %v", err)
	}
	defer os.RemoveAll(tempDir)

	service := NewGitService(tempDir)

	// Create a test repository with some files
	repoName := "test-repo"
	ownerID := 1
	repoPath, err := service.InitRepository(repoName, ownerID)
	if err != nil {
		t.Fatalf("Failed to initialize repository: %v", err)
	}

	// Create a working directory to add files
	workDir := filepath.Join(tempDir, "work")
	err = os.MkdirAll(workDir, 0755)
	if err != nil {
		t.Fatalf("Failed to create work directory: %v", err)
	}

	// Initialize as regular git repo and add some files with multiple commits
	setupTestRepositoryWithMultipleCommits(t, workDir, repoPath)

	t.Run("get commit diff", func(t *testing.T) {
		// Get the latest commit
		commits, err := service.GetCommitHistory(repoPath, 1)
		if err != nil {
			t.Fatalf("Failed to get commit history: %v", err)
		}

		if len(commits) == 0 {
			t.Fatalf("No commits found")
		}

		commitHash := commits[0].Hash

		// Get the diff for this commit
		diff, err := service.GetCommitDiff(repoPath, commitHash)
		if err != nil {
			t.Fatalf("Failed to get commit diff: %v", err)
		}

		if len(diff.Files) == 0 {
			t.Errorf("Expected files in diff, got none")
		}

		// Check that we have file changes
		foundFile := false
		for _, file := range diff.Files {
			if file.Path != "" {
				foundFile = true
				if file.Status == "" {
					t.Errorf("Expected file status to be non-empty")
				}
			}
		}

		if !foundFile {
			t.Errorf("Expected to find files in diff")
		}
	})

	t.Run("nonexistent commit", func(t *testing.T) {
		_, err := service.GetCommitDiff(repoPath, "nonexistent123456789")
		if err == nil {
			t.Errorf("Expected error for nonexistent commit")
		}
	})

	t.Run("empty commit hash", func(t *testing.T) {
		_, err := service.GetCommitDiff(repoPath, "")
		if err == nil {
			t.Errorf("Expected error for empty commit hash")
		}
	})

	t.Run("invalid repository", func(t *testing.T) {
		invalidPath := filepath.Join(tempDir, "invalid")
		_, err := service.GetCommitDiff(invalidPath, "abc123")
		if err == nil {
			t.Errorf("Expected error for invalid repository")
		}
	})
}

func TestGetDiffBetweenCommits(t *testing.T) {
	// Create temporary directory for testing
	tempDir, err := os.MkdirTemp("", "git-service-test")
	if err != nil {
		t.Fatalf("Failed to create temp directory: %v", err)
	}
	defer os.RemoveAll(tempDir)

	service := NewGitService(tempDir)

	// Create a test repository with some files
	repoName := "test-repo"
	ownerID := 1
	repoPath, err := service.InitRepository(repoName, ownerID)
	if err != nil {
		t.Fatalf("Failed to initialize repository: %v", err)
	}

	// Create a working directory to add files
	workDir := filepath.Join(tempDir, "work")
	err = os.MkdirAll(workDir, 0755)
	if err != nil {
		t.Fatalf("Failed to create work directory: %v", err)
	}

	// Initialize as regular git repo and add some files with multiple commits
	setupTestRepositoryWithMultipleCommits(t, workDir, repoPath)

	t.Run("get diff between commits", func(t *testing.T) {
		// Get commit history
		commits, err := service.GetCommitHistory(repoPath, 3)
		if err != nil {
			t.Fatalf("Failed to get commit history: %v", err)
		}

		if len(commits) < 2 {
			t.Fatalf("Need at least 2 commits for diff, got %d", len(commits))
		}

		// Get diff between first and second commit (most recent to older)
		fromCommit := commits[1].Hash // Older commit
		toCommit := commits[0].Hash   // Newer commit

		diff, err := service.GetDiffBetweenCommits(repoPath, fromCommit, toCommit)
		if err != nil {
			t.Fatalf("Failed to get diff between commits: %v", err)
		}

		// Should have some changes
		if len(diff.Files) == 0 {
			t.Errorf("Expected files in diff between commits")
		}
	})

	t.Run("empty commit hashes", func(t *testing.T) {
		_, err := service.GetDiffBetweenCommits(repoPath, "", "abc123")
		if err == nil {
			t.Errorf("Expected error for empty from commit")
		}

		_, err = service.GetDiffBetweenCommits(repoPath, "abc123", "")
		if err == nil {
			t.Errorf("Expected error for empty to commit")
		}
	})
}

func TestGetFileDiff(t *testing.T) {
	// Create temporary directory for testing
	tempDir, err := os.MkdirTemp("", "git-service-test")
	if err != nil {
		t.Fatalf("Failed to create temp directory: %v", err)
	}
	defer os.RemoveAll(tempDir)

	service := NewGitService(tempDir)

	// Create a test repository with some files
	repoName := "test-repo"
	ownerID := 1
	repoPath, err := service.InitRepository(repoName, ownerID)
	if err != nil {
		t.Fatalf("Failed to initialize repository: %v", err)
	}

	// Create a working directory to add files
	workDir := filepath.Join(tempDir, "work")
	err = os.MkdirAll(workDir, 0755)
	if err != nil {
		t.Fatalf("Failed to create work directory: %v", err)
	}

	// Initialize as regular git repo and add some files with multiple commits
	setupTestRepositoryWithMultipleCommits(t, workDir, repoPath)

	t.Run("get file diff", func(t *testing.T) {
		// Get the latest commit that modified README.md
		commits, err := service.GetCommitHistoryForFile(repoPath, "README.md", 1)
		if err != nil {
			t.Fatalf("Failed to get commit history for file: %v", err)
		}

		if len(commits) == 0 {
			t.Fatalf("No commits found for README.md")
		}

		commitHash := commits[0].Hash

		// Get the diff for README.md in this commit
		fileDiff, err := service.GetFileDiff(repoPath, commitHash, "README.md")
		if err != nil {
			t.Fatalf("Failed to get file diff: %v", err)
		}

		if fileDiff.Path != "README.md" {
			t.Errorf("Expected path 'README.md', got '%s'", fileDiff.Path)
		}

		if fileDiff.Status == "" {
			t.Errorf("Expected file status to be non-empty")
		}
	})

	t.Run("nonexistent file", func(t *testing.T) {
		commits, err := service.GetCommitHistory(repoPath, 1)
		if err != nil {
			t.Fatalf("Failed to get commit history: %v", err)
		}

		if len(commits) == 0 {
			t.Fatalf("No commits found")
		}

		_, err = service.GetFileDiff(repoPath, commits[0].Hash, "nonexistent.txt")
		if err == nil {
			t.Errorf("Expected error for nonexistent file")
		}
	})

	t.Run("empty file path", func(t *testing.T) {
		commits, err := service.GetCommitHistory(repoPath, 1)
		if err != nil {
			t.Fatalf("Failed to get commit history: %v", err)
		}

		if len(commits) == 0 {
			t.Fatalf("No commits found")
		}

		_, err = service.GetFileDiff(repoPath, commits[0].Hash, "")
		if err == nil {
			t.Errorf("Expected error for empty file path")
		}
	})
}

func TestParseFileStatus(t *testing.T) {
	service := NewGitService("/tmp")

	tests := []struct {
		status   string
		expected string
	}{
		{"A", "added"},
		{"D", "deleted"},
		{"M", "modified"},
		{"R100", "renamed"},
		{"C100", "copied"},
		{"T", "type_changed"},
		{"X", "modified"}, // Unknown status defaults to modified
	}

	for _, tt := range tests {
		t.Run(tt.status, func(t *testing.T) {
			result := service.parseFileStatus(tt.status)
			if result != tt.expected {
				t.Errorf("Expected %q, got %q", tt.expected, result)
			}
		})
	}
}

func TestParseHunkHeader(t *testing.T) {
	service := NewGitService("/tmp")

	tests := []struct {
		name     string
		line     string
		expected DiffHunk
		hasError bool
	}{
		{
			name: "valid hunk header",
			line: "@@ -1,4 +1,6 @@",
			expected: DiffHunk{
				OldStart: 1,
				OldLines: 4,
				NewStart: 1,
				NewLines: 6,
				Lines:    []DiffLine{},
			},
		},
		{
			name: "single line hunk",
			line: "@@ -1 +1 @@",
			expected: DiffHunk{
				OldStart: 1,
				OldLines: 1,
				NewStart: 1,
				NewLines: 1,
				Lines:    []DiffLine{},
			},
		},
		{
			name: "hunk with context",
			line: "@@ -10,5 +12,8 @@ function test() {",
			expected: DiffHunk{
				OldStart: 10,
				OldLines: 5,
				NewStart: 12,
				NewLines: 8,
				Lines:    []DiffLine{},
			},
		},
		{
			name:     "invalid format",
			line:     "@@ invalid @@",
			hasError: true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result, err := service.parseHunkHeader(tt.line)

			if tt.hasError {
				if err == nil {
					t.Errorf("Expected error but got none")
				}
				return
			}

			if err != nil {
				t.Fatalf("Unexpected error: %v", err)
			}

			if result.OldStart != tt.expected.OldStart {
				t.Errorf("Expected OldStart %d, got %d", tt.expected.OldStart, result.OldStart)
			}
			if result.OldLines != tt.expected.OldLines {
				t.Errorf("Expected OldLines %d, got %d", tt.expected.OldLines, result.OldLines)
			}
			if result.NewStart != tt.expected.NewStart {
				t.Errorf("Expected NewStart %d, got %d", tt.expected.NewStart, result.NewStart)
			}
			if result.NewLines != tt.expected.NewLines {
				t.Errorf("Expected NewLines %d, got %d", tt.expected.NewLines, result.NewLines)
			}
		})
	}
}

func TestParseRange(t *testing.T) {
	service := NewGitService("/tmp")

	tests := []struct {
		name     string
		rangeStr string
		expStart int
		expLines int
		hasError bool
	}{
		{"range with count", "1,4", 1, 4, false},
		{"single line", "5", 5, 1, false},
		{"zero start", "0,3", 0, 3, false},
		{"invalid start", "abc,4", 0, 0, true},
		{"invalid count", "1,abc", 0, 0, true},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			start, lines, err := service.parseRange(tt.rangeStr)

			if tt.hasError {
				if err == nil {
					t.Errorf("Expected error but got none")
				}
				return
			}

			if err != nil {
				t.Fatalf("Unexpected error: %v", err)
			}

			if start != tt.expStart {
				t.Errorf("Expected start %d, got %d", tt.expStart, start)
			}
			if lines != tt.expLines {
				t.Errorf("Expected lines %d, got %d", tt.expLines, lines)
			}
		})
	}
}
