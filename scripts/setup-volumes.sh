#!/bin/bash

# GitLab Clone - Volume Setup Script
# Creates necessary directories for Docker volumes

set -e

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${GREEN}Setting up Docker volumes for GitLab Clone...${NC}"

# Create volume directories
VOLUME_DIRS=(
    "volumes/postgres_data"
    "volumes/app_data"
    "volumes/git_repositories"
    "backups"
)

for dir in "${VOLUME_DIRS[@]}"; do
    if [ ! -d "$dir" ]; then
        echo -e "${YELLOW}Creating directory: $dir${NC}"
        mkdir -p "$dir"
    else
        echo -e "${GREEN}Directory already exists: $dir${NC}"
    fi
done

# Set proper permissions
echo -e "${GREEN}Setting proper permissions...${NC}"

# PostgreSQL data directory needs specific permissions
if [ -d "volumes/postgres_data" ]; then
    chmod 755 volumes/postgres_data
fi

# Git repositories directory
if [ -d "volumes/git_repositories" ]; then
    chmod 755 volumes/git_repositories
fi

# App data directory
if [ -d "volumes/app_data" ]; then
    chmod 755 volumes/app_data
fi

# Backups directory
if [ -d "backups" ]; then
    chmod 755 backups
fi

echo -e "${GREEN}✅ Volume setup completed successfully!${NC}"
echo ""
echo -e "${YELLOW}Volume directories created:${NC}"
for dir in "${VOLUME_DIRS[@]}"; do
    echo "  📁 $dir"
done