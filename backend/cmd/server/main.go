package main

import (
	"log"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/rusik69/govnogit/backend/internal/database"
	"github.com/rusik69/govnogit/backend/internal/handlers"
	"github.com/rusik69/govnogit/backend/internal/middleware"
	"github.com/rusik69/govnogit/backend/internal/services"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)

// getCORSOrigins returns the allowed CORS origins from environment variable
func getCORSOrigins() []string {
	corsOrigins := os.Getenv("CORS_ORIGINS")
	if corsOrigins == "" {
		// Default origins for development
		return []string{
			"http://localhost:3000",
			"http://localhost:8080",
			"http://127.0.0.1:3000",
			"http://127.0.0.1:8080",
		}
	}

	// Split by comma and trim whitespace
	origins := strings.Split(corsOrigins, ",")
	for i, origin := range origins {
		origins[i] = strings.TrimSpace(origin)
	}

	return origins
}

func main() {
	// Initialize database with configuration
	dbConfig := database.GetDatabaseConfig()
	if err := database.InitDB(dbConfig); err != nil {
		log.Fatal("Failed to initialize database:", err)
	}
	defer func() {
		if err := database.CloseDB(); err != nil {
			log.Printf("Error closing database: %v", err)
		}
	}()

	// Initialize system (migrations, root user, health checks)
	initService := services.NewInitializationService()
	initResult, err := initService.InitializeSystem()
	if err != nil {
		log.Fatal("Failed to initialize system:", err)
	}

	// Log initialization results
	if initResult.RootUserCreated {
		log.Printf("System initialization completed - Root user created")
	} else {
		log.Printf("System initialization completed - Root user already exists")
	}

	if len(initResult.Warnings) > 0 {
		for _, warning := range initResult.Warnings {
			log.Printf("Warning: %s", warning)
		}
	}

	// Initialize repository service
	handlers.InitRepositoryService()

	// Initialize user service
	handlers.InitUserService()

	// Initialize organization service
	handlers.InitOrganizationService()

	// Initialize admin service
	handlers.InitAdminService()

	// Initialize Git HTTP handler
	handlers.InitGitHTTPHandler()

	// Initialize web handlers and templates
	handlers.InitWebHandlers()

	// Initialize Gin router
	r := gin.Default()

	// Configure CORS middleware  
	corsOrigins := getCORSOrigins()
	log.Printf("CORS Origins configured: %v", corsOrigins)
	
	// Check if we're in development mode
	ginMode := os.Getenv("GIN_MODE")
	if ginMode == "debug" {
		// Use wildcard pattern for development but still allow credentials
		config := cors.Config{
			AllowOriginFunc: func(origin string) bool {
				// Allow localhost and 127.0.0.1 on any port for development
				return strings.Contains(origin, "localhost") || strings.Contains(origin, "127.0.0.1")
			},
			AllowMethods:     []string{"GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"},
			AllowHeaders:     []string{"Origin", "Content-Length", "Content-Type", "Authorization", "Accept", "X-Requested-With", "X-CSRF-Token"},
			ExposeHeaders:    []string{"Content-Length", "X-Total-Count", "X-Page-Count", "X-Rate-Limit-Remaining", "X-Rate-Limit-Reset"},
			AllowCredentials: true,
			MaxAge:           12 * time.Hour,
		}
		r.Use(cors.New(config))
	} else {
		// Production CORS with specific origins
		config := cors.Config{
			AllowOrigins:     corsOrigins,
			AllowMethods:     []string{"GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"},
			AllowHeaders:     []string{"Origin", "Content-Length", "Content-Type", "Authorization", "Accept", "X-Requested-With", "X-CSRF-Token"},
			ExposeHeaders:    []string{"Content-Length", "X-Total-Count", "X-Page-Count", "X-Rate-Limit-Remaining", "X-Rate-Limit-Reset"},
			AllowCredentials: true,
			MaxAge:           12 * time.Hour,
		}
		r.Use(cors.New(config))
	}

	// Serve static files
	r.Static("/static", "./static")

	// Basic health check endpoint
	r.GET("/health", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{
			"status":  "ok",
			"message": "Govnogit API is running",
		})
	})

	// Database health check endpoint
	r.GET("/health/db", func(c *gin.Context) {
		db := database.GetDB()
		if err := db.Ping(); err != nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{
				"status":  "error",
				"message": "Database connection failed",
				"error":   err.Error(),
			})
			return
		}
		c.JSON(http.StatusOK, gin.H{
			"status":  "ok",
			"message": "Database connection healthy",
		})
	})

	// System status endpoint
	r.GET("/health/system", func(c *gin.Context) {
		status, err := initService.GetSystemStatus()
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{
				"status":  "error",
				"message": "Failed to get system status",
				"error":   err.Error(),
			})
			return
		}
		c.JSON(http.StatusOK, gin.H{
			"status": "ok",
			"data":   status,
		})
	})

	// System initialization status endpoint
	r.GET("/health/init", func(c *gin.Context) {
		initialized, err := initService.IsSystemInitialized()
		if err != nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{
				"status":      "error",
				"initialized": false,
				"message":     "System not properly initialized",
				"error":       err.Error(),
			})
			return
		}
		c.JSON(http.StatusOK, gin.H{
			"status":      "ok",
			"initialized": initialized,
			"message":     "System is properly initialized",
		})
	})

	// Web routes (HTML pages)
	{
		// Public routes
		r.GET("/", handlers.ShowHomePage)
		r.GET("/login", handlers.ShowLoginPage)
		r.POST("/login", handlers.HandleLogin)
		r.GET("/register", handlers.ShowRegisterPage)
		r.POST("/register", handlers.HandleRegister)
		r.GET("/logout", handlers.HandleLogout)

		// Protected web routes
		webProtected := r.Group("/")
		webProtected.Use(middleware.AuthMiddleware())
		{
			webProtected.GET("/repositories", handlers.ShowRepositories)
			webProtected.GET("/repositories/new", handlers.ShowNewRepository)
			webProtected.POST("/repositories", handlers.HandleCreateRepository)
			webProtected.GET("/repositories/:id", handlers.ShowRepository)
			webProtected.GET("/repositories/:id/tree/*path", handlers.ShowRepositoryTree)
		}
	}

	// API Authentication routes
	auth := r.Group("/auth")
	{
		auth.POST("/register", handlers.Register)
		auth.POST("/login", handlers.Login)
		auth.POST("/refresh", handlers.RefreshToken)
	}

	// Protected routes
	protected := r.Group("/api")
	protected.Use(middleware.AuthMiddleware())
	{

		// User management routes
		users := protected.Group("/users")
		{
			// User CRUD operations (admin/root only)
			users.POST("", handlers.CreateUser)
			users.GET("", handlers.ListUsers)
			users.GET("/search", handlers.SearchUsers)
			users.GET("/statistics", handlers.GetUserStatistics)
			users.GET("/:id", handlers.GetUser)
			users.PUT("/:id", handlers.UpdateUser)
			users.DELETE("/:id", handlers.DeleteUser)
			users.PATCH("/:id/status", handlers.UpdateUserStatus)
			users.POST("/:id/password", handlers.AdminChangePassword)

			// Availability checks
			users.GET("/check/username", handlers.CheckUsernameAvailability)
			users.GET("/check/email", handlers.CheckEmailAvailability)
		}

		// Organization management routes
		organizations := protected.Group("/organizations")
		{
			// Organization CRUD operations
			organizations.POST("", handlers.CreateOrganization)
			organizations.GET("", handlers.ListUserOrganizations)
			organizations.GET("/all", handlers.ListAllOrganizations) // Admin only
			organizations.GET("/:id", handlers.GetOrganization)
			organizations.PUT("/:id", handlers.UpdateOrganization)
			organizations.DELETE("/:id", handlers.DeleteOrganization)

			// Member management
			organizations.GET("/:id/members", handlers.ListMembers)
			organizations.POST("/:id/members", handlers.AddMember)
			organizations.DELETE("/:id/members/:user_id", handlers.RemoveMember)
			organizations.PUT("/:id/members/:user_id/role", handlers.UpdateMemberRole)

			// Invitation management
			organizations.POST("/:id/invitations", handlers.CreateInvitation)
			organizations.GET("/:id/invitations", handlers.ListInvitations)
			organizations.DELETE("/invitations/:invitation_id", handlers.CancelInvitation)

			// Statistics and dashboard data
			organizations.GET("/:id/statistics", handlers.GetOrganizationStatistics)
			organizations.GET("/:id/activity", handlers.GetMemberActivity)
		}

		// Organization invitation endpoints
		protected.GET("/invitations/:token", handlers.GetInvitationDetails)
		protected.POST("/invitations/:token/accept", handlers.AcceptInvitation)

		// Admin dashboard routes (root/admin only)
		admin := protected.Group("/admin")
		{
			// System statistics and monitoring
			admin.GET("/statistics", handlers.GetSystemStatistics)
			admin.GET("/health", handlers.GetSystemHealthMetrics)
			admin.GET("/dashboard", handlers.GetDashboardSummary)
			admin.GET("/configuration", handlers.GetSystemConfiguration)

			// User activity and audit logs
			admin.GET("/activity/users", handlers.GetUserActivityLogs)
			admin.GET("/audit", handlers.GetAuditLogs)

			// Organization oversight
			admin.GET("/organizations", handlers.GetOrganizationOversight)

			// Bulk operations
			admin.POST("/users/bulk", handlers.BulkUserActions)
			admin.POST("/organizations/bulk", handlers.BulkOrganizationActions)
		}

		// User profile routes (self-management)
		profile := protected.Group("/profile")
		{
			profile.GET("", func(c *gin.Context) {
				userID, exists := middleware.GetUserID(c)
				if !exists {
					c.JSON(http.StatusUnauthorized, gin.H{
						"error":   "unauthorized",
						"message": "User not authenticated",
					})
					return
				}
				// Set the user ID as a parameter and call GetUser
				c.Params = append(c.Params, gin.Param{Key: "id", Value: strconv.Itoa(userID)})
				handlers.GetUser(c)
			})
			profile.PUT("", handlers.UpdateUserProfile)
			profile.POST("/password", handlers.ChangePassword)
		}

		// Repository routes
		repositories := protected.Group("/repositories")
		{
			repositories.POST("", handlers.CreateRepository)
			repositories.GET("", handlers.ListRepositories)
			repositories.GET("/stats", handlers.GetRepositoryStats)
			repositories.GET("/:id", handlers.GetRepository)
			repositories.PUT("/:id", handlers.UpdateRepository)
			repositories.DELETE("/:id", handlers.DeleteRepository)
			repositories.POST("/:id/transfer", handlers.TransferRepository)

			// Repository browsing routes
			repositories.GET("/:id/tree", handlers.GetRepositoryFileTree)
			repositories.GET("/:id/content", handlers.GetRepositoryFileContent)
			repositories.GET("/:id/commits", handlers.GetRepositoryCommitHistory)
			repositories.GET("/:id/commits/:commit", handlers.GetRepositoryCommit)

			// Commit and diff routes
			repositories.GET("/:id/commits/:commit/diff", handlers.GetRepositoryCommitDiff)
			repositories.GET("/:id/commits/:commit/files", handlers.GetRepositoryFileDiff)
			repositories.GET("/:id/compare", handlers.GetRepositoryDiffBetweenCommits)
		}
	}

	// Git HTTP protocol routes (smart HTTP)
	// Use Git-specific authentication middleware to support both JWT Bearer tokens and HTTP Basic Auth
	git := r.Group("/git")
	git.Use(middleware.GitAuthMiddleware())
	{
		// Info/refs endpoint for Git protocol negotiation
		git.GET("/:owner/:repo/info/refs", handlers.GitInfoRefs)

		// Git upload-pack (clone/fetch operations)
		git.POST("/:owner/:repo/git-upload-pack", handlers.GitUploadPack)

		// Git receive-pack (push operations) - authentication is enforced within the handler
		git.POST("/:owner/:repo/git-receive-pack", handlers.GitReceivePack)
	}

	// Start server
	log.Println("Starting server on :8080")
	if err := r.Run(":8080"); err != nil {
		log.Fatal("Failed to start server:", err)
	}
}
