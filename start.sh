#!/usr/bin/env bash

# Mac Memory & Storage Dashboard Launcher
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"

echo "🍎 Démarrage du Mac Memory & Storage Dashboard..."

# Verify node modules
if [ ! -d "node_modules" ]; then
  echo "📦 Installation des dépendances..."
  npm install
fi

# Verify build
if [ ! -d "dist" ]; then
  echo "⚡ Construction de l'interface..."
  npm run build
fi

PORT=4321
export PORT

# Open browser after 1 second in background
(
  sleep 1.2
  echo "🌐 Ouverture du Dashboard dans votre navigateur..."
  open "http://localhost:${PORT}"
) &

# Start backend server
node server/index.js
