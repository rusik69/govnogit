#!/bin/bash
# Production startup script for Govnogit

set -e

echo "🚀 Starting Govnogit in production mode..."

# Check if Docker is running
if ! docker info >/dev/null 2>&1; then
    echo "❌ Docker is not running. Please start Docker first."
    exit 1
fi

# Check if .env file exists
if [ ! -f ".env" ]; then
    echo "❌ .env file not found. Please copy .env.example to .env and configure it."
    exit 1
fi

# Load environment variables
source .env

# Validate required environment variables
if [ -z "$JWT_SECRET" ] || [ "$JWT_SECRET" = "change-this-jwt-secret-key-in-production" ]; then
    echo "❌ JWT_SECRET must be set to a secure value in .env"
    exit 1
fi

if [ -z "$DB_PASSWORD" ] || [ "$DB_PASSWORD" = "password" ]; then
    echo "❌ DB_PASSWORD must be set to a secure value in .env"
    exit 1
fi

# Create volumes directory if it doesn't exist
mkdir -p volumes/{postgres_data,app_data,git_repositories}

# Stop any existing containers
echo "🛑 Stopping existing containers..."
docker-compose down || true

# Pull latest images and start services
echo "🔨 Building and starting services..."
docker-compose up --build -d

# Wait for services to be healthy
echo "⏳ Waiting for services to be ready..."
sleep 15

# Check service status
echo "📊 Service Status:"
docker-compose ps

# Show logs
echo ""
echo "📝 To view logs, run:"
echo "   docker-compose logs -f [service_name]"
echo ""
echo "🌐 Services are available at:"
echo "   Frontend: http://localhost:${FRONTEND_PORT:-3000}"
echo "   Backend:  http://localhost:${BACKEND_PORT:-8080}"
echo ""
echo "🔧 To stop services, run:"
echo "   docker-compose down"