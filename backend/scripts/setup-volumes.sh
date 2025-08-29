#!/bin/bash

# Govnogit - Volume Setup Script
# This script creates the necessary directories and sets proper permissions
# for Docker volume mounts to ensure persistent data storage.

set -e

echo "🐳 Setting up Govnogit Docker volumes..."

# Create volume directories
VOLUME_DIRS=(
    "volumes/postgres_data"
    "volumes/app_data"
    "volumes/git_repositories"
    "volumes/nginx_logs"
    "volumes/ssl_certificates"
    "backups"
)

for dir in "${VOLUME_DIRS[@]}"; do
    if [ ! -d "$dir" ]; then
        echo "Creating directory: $dir"
        mkdir -p "$dir"
    else
        echo "Directory already exists: $dir"
    fi
done

# Set proper permissions
echo "Setting permissions..."
chmod -R 755 volumes/
chmod -R 755 backups/

# Create .gitkeep files to preserve directory structure in git
for dir in "${VOLUME_DIRS[@]}"; do
    if [ ! -f "$dir/.gitkeep" ]; then
        touch "$dir/.gitkeep"
    fi
done

# Create environment file if it doesn't exist
if [ ! -f ".env" ]; then
    echo "Creating .env file from template..."
    cp .env.example .env
    echo "⚠️  Please update .env with your configuration before starting services!"
fi

echo "✅ Volume setup completed successfully!"
echo ""
echo "📁 Created directories:"
for dir in "${VOLUME_DIRS[@]}"; do
    echo "  - $dir"
done
echo ""
echo "🚀 You can now start the services:"
echo "   make docker-compose-up"
echo "   or"
echo "   docker-compose up -d"