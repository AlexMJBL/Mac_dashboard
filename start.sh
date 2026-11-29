#!/usr/bin/env bash
set -euo pipefail

# Sante de mon Mac - Lanceur local macOS
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"

PORT="${PORT:-4321}"
export PORT

echo "--------------------------------------------------------"
echo " Sante de mon Mac - Demarrage en cours..."
echo " (Laissez cette petite fenetre ouverte pendant l'usage)"
echo "--------------------------------------------------------"

if [ ! -d "node_modules" ]; then
  echo "Premiere ouverture : preparation des fichiers..."
  npm install
fi

if [ ! -f "dist/index.html" ] || [ -n "$(find src index.html vite.config.js -newer dist/index.html 2>/dev/null)" ]; then
  echo "Mise a jour de l'affichage..."
  npm run build
fi

# If already running in background, simply reopen the browser tab without error
if nc -z 127.0.0.1 "${PORT}" >/dev/null 2>&1; then
  echo "L'assistant est deja ouvert. Affichage dans votre navigateur..."
  open "http://127.0.0.1:${PORT}"
  exit 0
fi

(
  for _ in $(seq 1 25); do
    if nc -z 127.0.0.1 "${PORT}" >/dev/null 2>&1; then
      open "http://127.0.0.1:${PORT}"
      exit 0
    fi
    sleep 0.2
  done
) &

exec node server/index.js
