#!/bin/bash
set -e

echo "🚀 E-Commerce Transactional API - Setup Guide"
echo "=============================================="
echo ""

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker first."
    exit 1
fi

if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose is not installed. Please install Docker Compose first."
    exit 1
fi

echo "✅ Docker and Docker Compose found"
echo ""

# Create .env if it doesn't exist
if [ ! -f ".env" ]; then
    echo "📋 Creating .env file from template..."
    cp .env.example .env
    echo "✅ .env created"
else
    echo "✅ .env already exists"
fi

echo ""
echo "📦 Building and starting services..."
echo ""

# Build and start containers
docker-compose up --build

echo ""
echo "✅ Setup complete!"
echo ""
echo "Services are running:"
echo "  - API: http://localhost:8080"
echo "  - Database: localhost:5432"
echo ""
echo "Test the API:"
echo "  curl http://localhost:8080/health"
echo "  curl http://localhost:8080/api/products"
