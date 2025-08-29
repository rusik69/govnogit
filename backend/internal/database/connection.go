package database

import (
	"context"
	"database/sql"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"strconv"
	"time"

	_ "github.com/lib/pq"
)

var DB *sql.DB
var currentDriver string

// DatabaseConfig holds database configuration
type DatabaseConfig struct {
	Host     string
	Port     int
	User     string
	Password string
	DBName   string
	SSLMode  string
	Driver   string
}

// GetDatabaseConfig returns database configuration from environment variables
func GetDatabaseConfig() DatabaseConfig {
	config := DatabaseConfig{
		Host:     getEnv("DB_HOST", "localhost"),
		Port:     getEnvInt("DB_PORT", 5432),
		User:     getEnv("DB_USER", "postgres"),
		Password: getEnv("DB_PASSWORD", "password"),
		DBName:   getEnv("DB_NAME", "govnogit"),
		SSLMode:  getEnv("DB_SSLMODE", "disable"),
		Driver:   getEnv("DB_DRIVER", "postgres"),
	}

	// Support legacy SQLite configuration for development/testing
	if dbPath := getEnv("DB_PATH", ""); dbPath != "" {
		config.Driver = "sqlite3"
		config.DBName = dbPath
	}

	// Default to PostgreSQL in production
	if config.Driver == "" {
		config.Driver = "postgres"
	}

	return config
}

// InitDB initializes the database connection (PostgreSQL or SQLite)
func InitDB(config DatabaseConfig) error {
	var dsn string
	var err error

	switch config.Driver {
	case "postgres":
		dsn = fmt.Sprintf("host=%s port=%d user=%s password=%s dbname=%s sslmode=%s",
			config.Host, config.Port, config.User, config.Password, config.DBName, config.SSLMode)
		DB, err = sql.Open("postgres", dsn)
	case "sqlite3":
		// Create database directory if it doesn't exist for SQLite
		dbDir := filepath.Dir(config.DBName)
		if dbDir != "." && dbDir != "" {
			if err := os.MkdirAll(dbDir, 0755); err != nil {
				return fmt.Errorf("failed to create database directory: %w", err)
			}
		}
		DB, err = sql.Open("sqlite3", config.DBName)
	default:
		return fmt.Errorf("unsupported database driver: %s", config.Driver)
	}

	if err != nil {
		return fmt.Errorf("failed to open database: %w", err)
	}

	// Configure connection pool
	DB.SetMaxOpenConns(25)
	DB.SetMaxIdleConns(5)
	DB.SetConnMaxLifetime(5 * time.Minute)

	// Test the connection with retry logic
	maxRetries := 10
	for i := 0; i < maxRetries; i++ {
		if err := DB.Ping(); err != nil {
			if i == maxRetries-1 {
				return fmt.Errorf("failed to ping database after %d retries: %w", maxRetries, err)
			}
			log.Printf("Database connection attempt %d failed, retrying in 5 seconds...", i+1)
			time.Sleep(5 * time.Second)
			continue
		}
		break
	}

	// Store the current driver for use in migrations
	currentDriver = config.Driver

	log.Printf("Database connected successfully: %s (driver: %s)", config.DBName, config.Driver)
	return nil
}

// getEnv gets environment variable with default value
func getEnv(key, defaultValue string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return defaultValue
}

// getEnvInt gets environment variable as integer with default value
func getEnvInt(key string, defaultValue int) int {
	if value := os.Getenv(key); value != "" {
		if intValue, err := strconv.Atoi(value); err == nil {
			return intValue
		}
	}
	return defaultValue
}

// CloseDB closes the database connection
func CloseDB() error {
	if DB != nil {
		return DB.Close()
	}
	return nil
}

// GetDB returns the database connection
func GetDB() *sql.DB {
	return DB
}

// GetDriverName returns the current database driver name
func GetDriverName() string {
	return currentDriver
}

// GetTestDatabaseConfig returns database configuration for testing
func GetTestDatabaseConfig() DatabaseConfig {
	return DatabaseConfig{
		Driver: "sqlite3",
		DBName: ":memory:", // Use in-memory SQLite for tests
	}
}

// GetContextWithTimeout returns a context with timeout for database operations
func GetContextWithTimeout(timeout time.Duration) (context.Context, context.CancelFunc) {
	return context.WithTimeout(context.Background(), timeout)
}
