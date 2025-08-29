package database

import (
	"fmt"
	"log"
)

// Migration represents a database migration
type Migration struct {
	Version    int
	Name       string
	PostgreSQL string
	SQLite     string
}

// GetSQL returns the appropriate SQL for the current database driver
func (m *Migration) GetSQL() string {
	switch currentDriver {
	case "postgres":
		return m.PostgreSQL
	case "sqlite3":
		return m.SQLite
	default:
		return m.PostgreSQL // Default to PostgreSQL
	}
}

// migrations contains all database migrations in order
var migrations = []Migration{
	{
		Version: 1,
		Name:    "create_users_table",
		PostgreSQL: `
			CREATE TABLE IF NOT EXISTS users (
				id SERIAL PRIMARY KEY,
				username VARCHAR(255) NOT NULL UNIQUE,
				email VARCHAR(255) NOT NULL UNIQUE,
				password_hash VARCHAR(255) NOT NULL,
				created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
			);
			CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
			CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
		`,
		SQLite: `
			CREATE TABLE IF NOT EXISTS users (
				id INTEGER PRIMARY KEY AUTOINCREMENT,
				username TEXT NOT NULL UNIQUE,
				email TEXT NOT NULL UNIQUE,
				password_hash TEXT NOT NULL,
				created_at DATETIME DEFAULT CURRENT_TIMESTAMP
			);
			CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
			CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
		`,
	},
	{
		Version: 2,
		Name:    "create_repositories_table",
		PostgreSQL: `
			CREATE TABLE IF NOT EXISTS repositories (
				id SERIAL PRIMARY KEY,
				name VARCHAR(255) NOT NULL,
				description TEXT DEFAULT '',
				owner_id INTEGER NOT NULL,
				path VARCHAR(500) NOT NULL UNIQUE,
				created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
				updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
				CONSTRAINT fk_repositories_owner_id FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
			);
			CREATE INDEX IF NOT EXISTS idx_repositories_owner_id ON repositories(owner_id);
			CREATE INDEX IF NOT EXISTS idx_repositories_name ON repositories(name);
			CREATE UNIQUE INDEX IF NOT EXISTS idx_repositories_owner_name ON repositories(owner_id, name);
		`,
		SQLite: `
			CREATE TABLE IF NOT EXISTS repositories (
				id INTEGER PRIMARY KEY AUTOINCREMENT,
				name TEXT NOT NULL,
				description TEXT DEFAULT '',
				owner_id INTEGER NOT NULL,
				path TEXT NOT NULL UNIQUE,
				created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
				updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
				FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
			);
			CREATE INDEX IF NOT EXISTS idx_repositories_owner_id ON repositories(owner_id);
			CREATE INDEX IF NOT EXISTS idx_repositories_name ON repositories(name);
			CREATE UNIQUE INDEX IF NOT EXISTS idx_repositories_owner_name ON repositories(owner_id, name);
		`,
	},
	{
		Version: 3,
		Name:    "create_schema_migrations_table",
		PostgreSQL: `
			CREATE TABLE IF NOT EXISTS schema_migrations (
				version INTEGER PRIMARY KEY,
				name VARCHAR(255) NOT NULL,
				applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
			);
		`,
		SQLite: `
			CREATE TABLE IF NOT EXISTS schema_migrations (
				version INTEGER PRIMARY KEY,
				name TEXT NOT NULL,
				applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
			);
		`,
	},
	{
		Version: 4,
		Name:    "add_user_roles_and_status",
		PostgreSQL: `
			ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(20) DEFAULT 'user';
			ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;
			ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
			
			CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
			CREATE INDEX IF NOT EXISTS idx_users_active ON users(is_active);
		`,
		SQLite: `
			ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'user';
			ALTER TABLE users ADD COLUMN is_active INTEGER DEFAULT 1;
			ALTER TABLE users ADD COLUMN updated_at DATETIME DEFAULT CURRENT_TIMESTAMP;
			
			CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
			CREATE INDEX IF NOT EXISTS idx_users_active ON users(is_active);
		`,
	},
	{
		Version: 5,
		Name:    "create_organizations_table",
		PostgreSQL: `
			CREATE TABLE IF NOT EXISTS organizations (
				id SERIAL PRIMARY KEY,
				name VARCHAR(255) NOT NULL UNIQUE,
				display_name VARCHAR(255) NOT NULL,
				description TEXT DEFAULT '',
				created_by INTEGER NOT NULL,
				is_active BOOLEAN DEFAULT true,
				created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
				updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
				CONSTRAINT fk_organizations_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
			);
			CREATE INDEX IF NOT EXISTS idx_organizations_name ON organizations(name);
			CREATE INDEX IF NOT EXISTS idx_organizations_created_by ON organizations(created_by);
			CREATE INDEX IF NOT EXISTS idx_organizations_active ON organizations(is_active);
		`,
		SQLite: `
			CREATE TABLE IF NOT EXISTS organizations (
				id INTEGER PRIMARY KEY AUTOINCREMENT,
				name TEXT NOT NULL UNIQUE,
				display_name TEXT NOT NULL,
				description TEXT DEFAULT '',
				created_by INTEGER NOT NULL,
				is_active INTEGER DEFAULT 1,
				created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
				updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
				FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
			);
			CREATE INDEX IF NOT EXISTS idx_organizations_name ON organizations(name);
			CREATE INDEX IF NOT EXISTS idx_organizations_created_by ON organizations(created_by);
			CREATE INDEX IF NOT EXISTS idx_organizations_active ON organizations(is_active);
		`,
	},
	{
		Version: 6,
		Name:    "create_organization_members_table",
		PostgreSQL: `
			CREATE TABLE IF NOT EXISTS organization_members (
				id SERIAL PRIMARY KEY,
				organization_id INTEGER NOT NULL,
				user_id INTEGER NOT NULL,
				role VARCHAR(20) DEFAULT 'developer',
				joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
				CONSTRAINT fk_org_members_org_id FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
				CONSTRAINT fk_org_members_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
				UNIQUE(organization_id, user_id)
			);
			CREATE INDEX IF NOT EXISTS idx_org_members_org_id ON organization_members(organization_id);
			CREATE INDEX IF NOT EXISTS idx_org_members_user_id ON organization_members(user_id);
			CREATE INDEX IF NOT EXISTS idx_org_members_role ON organization_members(role);
		`,
		SQLite: `
			CREATE TABLE IF NOT EXISTS organization_members (
				id INTEGER PRIMARY KEY AUTOINCREMENT,
				organization_id INTEGER NOT NULL,
				user_id INTEGER NOT NULL,
				role TEXT DEFAULT 'developer',
				joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
				FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
				FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
				UNIQUE(organization_id, user_id)
			);
			CREATE INDEX IF NOT EXISTS idx_org_members_org_id ON organization_members(organization_id);
			CREATE INDEX IF NOT EXISTS idx_org_members_user_id ON organization_members(user_id);
			CREATE INDEX IF NOT EXISTS idx_org_members_role ON organization_members(role);
		`,
	},
	{
		Version: 7,
		Name:    "update_repositories_for_organizations",
		PostgreSQL: `
			ALTER TABLE repositories ADD COLUMN IF NOT EXISTS owner_type VARCHAR(20) DEFAULT 'user';
			ALTER TABLE repositories ADD COLUMN IF NOT EXISTS is_private BOOLEAN DEFAULT false;
			ALTER TABLE repositories ADD COLUMN IF NOT EXISTS default_branch VARCHAR(255) DEFAULT 'main';
			
			CREATE INDEX IF NOT EXISTS idx_repositories_owner_type ON repositories(owner_type);
			CREATE INDEX IF NOT EXISTS idx_repositories_private ON repositories(is_private);
		`,
		SQLite: `
			ALTER TABLE repositories ADD COLUMN owner_type TEXT DEFAULT 'user';
			ALTER TABLE repositories ADD COLUMN is_private INTEGER DEFAULT 0;
			ALTER TABLE repositories ADD COLUMN default_branch TEXT DEFAULT 'main';
			
			CREATE INDEX IF NOT EXISTS idx_repositories_owner_type ON repositories(owner_type);
			CREATE INDEX IF NOT EXISTS idx_repositories_private ON repositories(is_private);
		`,
	},
	{
		Version: 8,
		Name:    "create_repository_collaborators_table",
		PostgreSQL: `
			CREATE TABLE IF NOT EXISTS repository_collaborators (
				id SERIAL PRIMARY KEY,
				repository_id INTEGER NOT NULL,
				user_id INTEGER NOT NULL,
				permission VARCHAR(20) DEFAULT 'read',
				added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
				CONSTRAINT fk_repo_collab_repo_id FOREIGN KEY (repository_id) REFERENCES repositories(id) ON DELETE CASCADE,
				CONSTRAINT fk_repo_collab_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
				UNIQUE(repository_id, user_id)
			);
			CREATE INDEX IF NOT EXISTS idx_repo_collab_repo_id ON repository_collaborators(repository_id);
			CREATE INDEX IF NOT EXISTS idx_repo_collab_user_id ON repository_collaborators(user_id);
			CREATE INDEX IF NOT EXISTS idx_repo_collab_permission ON repository_collaborators(permission);
		`,
		SQLite: `
			CREATE TABLE IF NOT EXISTS repository_collaborators (
				id INTEGER PRIMARY KEY AUTOINCREMENT,
				repository_id INTEGER NOT NULL,
				user_id INTEGER NOT NULL,
				permission TEXT DEFAULT 'read',
				added_at DATETIME DEFAULT CURRENT_TIMESTAMP,
				FOREIGN KEY (repository_id) REFERENCES repositories(id) ON DELETE CASCADE,
				FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
				UNIQUE(repository_id, user_id)
			);
			CREATE INDEX IF NOT EXISTS idx_repo_collab_repo_id ON repository_collaborators(repository_id);
			CREATE INDEX IF NOT EXISTS idx_repo_collab_user_id ON repository_collaborators(user_id);
			CREATE INDEX IF NOT EXISTS idx_repo_collab_permission ON repository_collaborators(permission);
		`,
	},
	{
		Version: 9,
		Name:    "enhance_users_table_with_profile_fields",
		PostgreSQL: `
			ALTER TABLE users ADD COLUMN IF NOT EXISTS full_name VARCHAR(255) DEFAULT '';
			ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url VARCHAR(500) DEFAULT '';
			ALTER TABLE users ADD COLUMN IF NOT EXISTS bio TEXT DEFAULT '';
			ALTER TABLE users ADD COLUMN IF NOT EXISTS location VARCHAR(255) DEFAULT '';
			ALTER TABLE users ADD COLUMN IF NOT EXISTS website VARCHAR(500) DEFAULT '';
			ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP NULL;
			
			CREATE INDEX IF NOT EXISTS idx_users_full_name ON users(full_name);
			CREATE INDEX IF NOT EXISTS idx_users_location ON users(location);
		`,
		SQLite: `
			ALTER TABLE users ADD COLUMN full_name TEXT DEFAULT '';
			ALTER TABLE users ADD COLUMN avatar_url TEXT DEFAULT '';
			ALTER TABLE users ADD COLUMN bio TEXT DEFAULT '';
			ALTER TABLE users ADD COLUMN location TEXT DEFAULT '';
			ALTER TABLE users ADD COLUMN website TEXT DEFAULT '';
			ALTER TABLE users ADD COLUMN last_login_at DATETIME NULL;
			
			CREATE INDEX IF NOT EXISTS idx_users_full_name ON users(full_name);
			CREATE INDEX IF NOT EXISTS idx_users_location ON users(location);
		`,
	},
	{
		Version: 10,
		Name:    "enhance_organizations_table_with_profile_fields",
		PostgreSQL: `
			ALTER TABLE organizations ADD COLUMN IF NOT EXISTS avatar_url VARCHAR(500) DEFAULT '';
			ALTER TABLE organizations ADD COLUMN IF NOT EXISTS website VARCHAR(500) DEFAULT '';
			ALTER TABLE organizations ADD COLUMN IF NOT EXISTS location VARCHAR(255) DEFAULT '';
			ALTER TABLE organizations ADD COLUMN IF NOT EXISTS owner_id INTEGER NULL;
			
			-- Add foreign key constraint for owner_id
			ALTER TABLE organizations ADD CONSTRAINT fk_organizations_owner_id 
				FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE SET NULL;
			
			CREATE INDEX IF NOT EXISTS idx_organizations_owner_id ON organizations(owner_id);
			CREATE INDEX IF NOT EXISTS idx_organizations_location ON organizations(location);
		`,
		SQLite: `
			ALTER TABLE organizations ADD COLUMN avatar_url TEXT DEFAULT '';
			ALTER TABLE organizations ADD COLUMN website TEXT DEFAULT '';
			ALTER TABLE organizations ADD COLUMN location TEXT DEFAULT '';
			ALTER TABLE organizations ADD COLUMN owner_id INTEGER NULL;
			
			CREATE INDEX IF NOT EXISTS idx_organizations_owner_id ON organizations(owner_id);
			CREATE INDEX IF NOT EXISTS idx_organizations_location ON organizations(location);
		`,
	},
	{
		Version: 11,
		Name:    "create_organization_invitations_table",
		PostgreSQL: `
			CREATE TABLE IF NOT EXISTS organization_invitations (
				id SERIAL PRIMARY KEY,
				organization_id INTEGER NOT NULL,
				email VARCHAR(255) NOT NULL,
				role VARCHAR(20) DEFAULT 'developer',
				token VARCHAR(255) NOT NULL UNIQUE,
				invited_by INTEGER NOT NULL,
				created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
				expires_at TIMESTAMP NOT NULL,
				accepted_at TIMESTAMP NULL,
				CONSTRAINT fk_org_invitations_org_id FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
				CONSTRAINT fk_org_invitations_invited_by FOREIGN KEY (invited_by) REFERENCES users(id) ON DELETE CASCADE
			);
			CREATE INDEX IF NOT EXISTS idx_org_invitations_org_id ON organization_invitations(organization_id);
			CREATE INDEX IF NOT EXISTS idx_org_invitations_email ON organization_invitations(email);
			CREATE INDEX IF NOT EXISTS idx_org_invitations_token ON organization_invitations(token);
			CREATE INDEX IF NOT EXISTS idx_org_invitations_expires_at ON organization_invitations(expires_at);
		`,
		SQLite: `
			CREATE TABLE IF NOT EXISTS organization_invitations (
				id INTEGER PRIMARY KEY AUTOINCREMENT,
				organization_id INTEGER NOT NULL,
				email TEXT NOT NULL,
				role TEXT DEFAULT 'developer',
				token TEXT NOT NULL UNIQUE,
				invited_by INTEGER NOT NULL,
				created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
				expires_at DATETIME NOT NULL,
				accepted_at DATETIME NULL,
				FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
				FOREIGN KEY (invited_by) REFERENCES users(id) ON DELETE CASCADE
			);
			CREATE INDEX IF NOT EXISTS idx_org_invitations_org_id ON organization_invitations(organization_id);
			CREATE INDEX IF NOT EXISTS idx_org_invitations_email ON organization_invitations(email);
			CREATE INDEX IF NOT EXISTS idx_org_invitations_token ON organization_invitations(token);
			CREATE INDEX IF NOT EXISTS idx_org_invitations_expires_at ON organization_invitations(expires_at);
		`,
	},
	{
		Version: 12,
		Name:    "enhance_repositories_table_with_additional_fields",
		PostgreSQL: `
			ALTER TABLE repositories ADD COLUMN IF NOT EXISTS visibility VARCHAR(20) DEFAULT 'private';
			ALTER TABLE repositories ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT false;
			ALTER TABLE repositories ADD COLUMN IF NOT EXISTS size BIGINT DEFAULT 0;
			ALTER TABLE repositories ADD COLUMN IF NOT EXISTS stars_count INTEGER DEFAULT 0;
			ALTER TABLE repositories ADD COLUMN IF NOT EXISTS forks_count INTEGER DEFAULT 0;
			
			CREATE INDEX IF NOT EXISTS idx_repositories_visibility ON repositories(visibility);
			CREATE INDEX IF NOT EXISTS idx_repositories_archived ON repositories(is_archived);
			CREATE INDEX IF NOT EXISTS idx_repositories_stars ON repositories(stars_count);
		`,
		SQLite: `
			ALTER TABLE repositories ADD COLUMN visibility TEXT DEFAULT 'private';
			ALTER TABLE repositories ADD COLUMN is_archived INTEGER DEFAULT 0;
			ALTER TABLE repositories ADD COLUMN size INTEGER DEFAULT 0;
			ALTER TABLE repositories ADD COLUMN stars_count INTEGER DEFAULT 0;
			ALTER TABLE repositories ADD COLUMN forks_count INTEGER DEFAULT 0;
			
			CREATE INDEX IF NOT EXISTS idx_repositories_visibility ON repositories(visibility);
			CREATE INDEX IF NOT EXISTS idx_repositories_archived ON repositories(is_archived);
			CREATE INDEX IF NOT EXISTS idx_repositories_stars ON repositories(stars_count);
		`,
	},
	{
		Version: 13,
		Name:    "add_invited_by_to_organization_members",
		PostgreSQL: `
			ALTER TABLE organization_members ADD COLUMN IF NOT EXISTS invited_by INTEGER NULL;
			
			-- Add foreign key constraint for invited_by
			ALTER TABLE organization_members ADD CONSTRAINT fk_org_members_invited_by 
				FOREIGN KEY (invited_by) REFERENCES users(id) ON DELETE SET NULL;
			
			CREATE INDEX IF NOT EXISTS idx_org_members_invited_by ON organization_members(invited_by);
		`,
		SQLite: `
			ALTER TABLE organization_members ADD COLUMN invited_by INTEGER NULL;
			
			CREATE INDEX IF NOT EXISTS idx_org_members_invited_by ON organization_members(invited_by);
		`,
	},
	{
		Version: 14,
		Name:    "create_user_activity_logs_table",
		PostgreSQL: `
			CREATE TABLE IF NOT EXISTS user_activity_logs (
				id SERIAL PRIMARY KEY,
				user_id INTEGER NOT NULL,
				action VARCHAR(50) NOT NULL,
				resource VARCHAR(50) DEFAULT '',
				details TEXT DEFAULT '',
				ip_address VARCHAR(45) DEFAULT '',
				user_agent TEXT DEFAULT '',
				created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
				CONSTRAINT fk_user_activity_logs_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
			);
			CREATE INDEX IF NOT EXISTS idx_user_activity_logs_user_id ON user_activity_logs(user_id);
			CREATE INDEX IF NOT EXISTS idx_user_activity_logs_action ON user_activity_logs(action);
			CREATE INDEX IF NOT EXISTS idx_user_activity_logs_created_at ON user_activity_logs(created_at);
		`,
		SQLite: `
			CREATE TABLE IF NOT EXISTS user_activity_logs (
				id INTEGER PRIMARY KEY AUTOINCREMENT,
				user_id INTEGER NOT NULL,
				action TEXT NOT NULL,
				resource TEXT DEFAULT '',
				details TEXT DEFAULT '',
				ip_address TEXT DEFAULT '',
				user_agent TEXT DEFAULT '',
				created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
				FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
			);
			CREATE INDEX IF NOT EXISTS idx_user_activity_logs_user_id ON user_activity_logs(user_id);
			CREATE INDEX IF NOT EXISTS idx_user_activity_logs_action ON user_activity_logs(action);
			CREATE INDEX IF NOT EXISTS idx_user_activity_logs_created_at ON user_activity_logs(created_at);
		`,
	},
	{
		Version: 15,
		Name:    "create_audit_logs_table",
		PostgreSQL: `
			CREATE TABLE IF NOT EXISTS audit_logs (
				id SERIAL PRIMARY KEY,
				user_id INTEGER NULL,
				action VARCHAR(50) NOT NULL,
				resource VARCHAR(50) DEFAULT '',
				resource_id INTEGER NULL,
				details TEXT DEFAULT '',
				ip_address VARCHAR(45) DEFAULT '',
				user_agent TEXT DEFAULT '',
				success BOOLEAN DEFAULT true,
				error_message TEXT NULL,
				created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
				CONSTRAINT fk_audit_logs_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
			);
			CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
			CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);
			CREATE INDEX IF NOT EXISTS idx_audit_logs_resource ON audit_logs(resource, resource_id);
			CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);
			CREATE INDEX IF NOT EXISTS idx_audit_logs_success ON audit_logs(success);
		`,
		SQLite: `
			CREATE TABLE IF NOT EXISTS audit_logs (
				id INTEGER PRIMARY KEY AUTOINCREMENT,
				user_id INTEGER NULL,
				action TEXT NOT NULL,
				resource TEXT DEFAULT '',
				resource_id INTEGER NULL,
				details TEXT DEFAULT '',
				ip_address TEXT DEFAULT '',
				user_agent TEXT DEFAULT '',
				success INTEGER DEFAULT 1,
				error_message TEXT NULL,
				created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
				FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
			);
			CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
			CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);
			CREATE INDEX IF NOT EXISTS idx_audit_logs_resource ON audit_logs(resource, resource_id);
			CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);
			CREATE INDEX IF NOT EXISTS idx_audit_logs_success ON audit_logs(success);
		`,
	},
}

// RunMigrations executes all pending migrations
func RunMigrations() error {
	if DB == nil {
		return fmt.Errorf("database connection not initialized")
	}

	// First, ensure the schema_migrations table exists
	if err := createSchemaMigrationsTable(); err != nil {
		return fmt.Errorf("failed to create schema_migrations table: %w", err)
	}

	// Get current migration version
	currentVersion, err := getCurrentMigrationVersion()
	if err != nil {
		return fmt.Errorf("failed to get current migration version: %w", err)
	}

	log.Printf("Current migration version: %d", currentVersion)

	// Run pending migrations
	for _, migration := range migrations {
		if migration.Version <= currentVersion {
			continue
		}

		log.Printf("Running migration %d: %s", migration.Version, migration.Name)

		// Start transaction
		tx, err := DB.Begin()
		if err != nil {
			return fmt.Errorf("failed to start transaction for migration %d: %w", migration.Version, err)
		}

		// Execute migration SQL
		migrationSQL := migration.GetSQL()
		if _, err := tx.Exec(migrationSQL); err != nil {
			if rollbackErr := tx.Rollback(); rollbackErr != nil {
				fmt.Printf("Failed to rollback transaction: %v\n", rollbackErr)
			}
			return fmt.Errorf("failed to execute migration %d (%s): %w", migration.Version, migration.Name, err)
		}

		// Record migration in schema_migrations table
		recordSQL := getInsertSQL()
		if _, err := tx.Exec(recordSQL, migration.Version, migration.Name); err != nil {
			if rollbackErr := tx.Rollback(); rollbackErr != nil {
				fmt.Printf("Failed to rollback transaction: %v\n", rollbackErr)
			}
			return fmt.Errorf("failed to record migration %d: %w", migration.Version, err)
		}

		// Commit transaction
		if err := tx.Commit(); err != nil {
			return fmt.Errorf("failed to commit migration %d: %w", migration.Version, err)
		}

		log.Printf("Migration %d completed successfully", migration.Version)
	}

	log.Println("All migrations completed successfully")
	return nil
}

// getInsertSQL returns the appropriate INSERT SQL syntax for the database
func getInsertSQL() string {
	switch currentDriver {
	case "postgres":
		return "INSERT INTO schema_migrations (version, name) VALUES ($1, $2)"
	case "sqlite3":
		return "INSERT INTO schema_migrations (version, name) VALUES (?, ?)"
	default:
		return "INSERT INTO schema_migrations (version, name) VALUES ($1, $2)"
	}
}

// createSchemaMigrationsTable creates the schema_migrations table if it doesn't exist
func createSchemaMigrationsTable() error {
	var sql string
	switch currentDriver {
	case "postgres":
		sql = `
			CREATE TABLE IF NOT EXISTS schema_migrations (
				version INTEGER PRIMARY KEY,
				name VARCHAR(255) NOT NULL,
				applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
			);
		`
	case "sqlite3":
		sql = `
			CREATE TABLE IF NOT EXISTS schema_migrations (
				version INTEGER PRIMARY KEY,
				name TEXT NOT NULL,
				applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
			);
		`
	default:
		sql = `
			CREATE TABLE IF NOT EXISTS schema_migrations (
				version INTEGER PRIMARY KEY,
				name VARCHAR(255) NOT NULL,
				applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
			);
		`
	}

	_, err := DB.Exec(sql)
	return err
}

// getCurrentMigrationVersion returns the current migration version
func getCurrentMigrationVersion() (int, error) {
	var version int
	err := DB.QueryRow("SELECT COALESCE(MAX(version), 0) FROM schema_migrations").Scan(&version)
	if err != nil {
		return 0, err
	}
	return version, nil
}

// ResetDatabase drops all tables and re-runs migrations (for testing)
func ResetDatabase() error {
	if DB == nil {
		return fmt.Errorf("database connection not initialized")
	}

	// Drop all tables in reverse dependency order
	tables := []string{
		"audit_logs",
		"user_activity_logs",
		"repository_collaborators",
		"organization_invitations", 
		"organization_members",
		"repositories", 
		"organizations",
		"users", 
		"schema_migrations",
	}
	
	for _, table := range tables {
		var dropSQL string
		if currentDriver == "postgres" {
			dropSQL = fmt.Sprintf("DROP TABLE IF EXISTS %s CASCADE", table)
		} else {
			dropSQL = fmt.Sprintf("DROP TABLE IF EXISTS %s", table)
		}
		
		if _, err := DB.Exec(dropSQL); err != nil {
			return fmt.Errorf("failed to drop table %s: %w", table, err)
		}
	}

	log.Println("Database reset completed")

	// Re-run migrations
	return RunMigrations()
}

// GetCurrentMigrationVersion returns the current migration version (exported for use in other packages)
func GetCurrentMigrationVersion() (int, error) {
	return getCurrentMigrationVersion()
}

// GetLatestMigrationVersion returns the latest available migration version
func GetLatestMigrationVersion() int {
	if len(migrations) == 0 {
		return 0
	}
	return migrations[len(migrations)-1].Version
}
