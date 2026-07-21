#!/bin/bash

# Database Migration Script
# This script applies the new composite indexes to your database

set -e  # Exit on error

echo "🚀 Starting database migration..."
echo ""

# Change to backend directory
cd apps/backend

# Check if .env exists
if [ ! -f .env ]; then
    echo "❌ Error: .env file not found in apps/backend/"
    echo "Please create .env with DATABASE_URL"
    exit 1
fi

# Show current migration status
echo "📊 Current migration status:"
npx prisma migrate status
echo ""

# Ask for confirmation
read -p "Do you want to apply pending migrations? (y/n) " -n 1 -r
echo ""

if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo "⚙️  Applying migrations..."
    npx prisma migrate deploy
    
    echo ""
    echo "🔄 Regenerating Prisma Client..."
    npx prisma generate
    
    echo ""
    echo "✅ Migration completed successfully!"
    echo ""
    echo "📋 New migration status:"
    npx prisma migrate status
    
    echo ""
    echo "🎉 Done! You can now restart your application."
    echo ""
    echo "To restart with Docker:"
    echo "  docker-compose restart backend worker"
    echo ""
    echo "To restart locally:"
    echo "  npm run build && npm start"
else
    echo "❌ Migration cancelled"
    exit 0
fi
