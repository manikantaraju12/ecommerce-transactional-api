@echo off
setlocal enabledelayedexpansion

echo 🚀 E-Commerce Transactional API - Setup Guide
echo =============================================
echo.

REM Check if Docker is installed
docker --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Docker is not installed. Please install Docker first.
    exit /b 1
)

docker-compose --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Docker Compose is not installed. Please install Docker Compose first.
    exit /b 1
)

echo ✅ Docker and Docker Compose found
echo.

REM Create .env if it doesn't exist
if not exist ".env" (
    echo 📋 Creating .env file from template...
    copy .env.example .env
    echo ✅ .env created
) else (
    echo ✅ .env already exists
)

echo.
echo 📦 Building and starting services...
echo.

REM Build and start containers
docker-compose up --build

echo.
echo ✅ Setup complete!
echo.
echo Services are running:
echo   - API: http://localhost:8080
echo   - Database: localhost:5432
echo.
echo Test the API:
echo   curl http://localhost:8080/health
echo   curl http://localhost:8080/api/products
