#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"
CREATED_ENV=0

if [ ! -f "$BACKEND_DIR/.env" ]; then
  cp "$BACKEND_DIR/.env.example" "$BACKEND_DIR/.env"
  sed -i.bak 's|postgresql+asyncpg://postgres:password@localhost:5432/sentinelmesh|sqlite+aiosqlite:///./sentinelmesh.db|g' "$BACKEND_DIR/.env" && rm -f "$BACKEND_DIR/.env.bak"
  CREATED_ENV=1
fi

if [ ! -f "$FRONTEND_DIR/.env.local" ]; then
  cp "$FRONTEND_DIR/.env.example" "$FRONTEND_DIR/.env.local"
fi

if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
  echo "[SentinelMesh] Installing frontend dependencies..."
  (cd "$FRONTEND_DIR" && npm ci)
fi

if [ "${1:-}" = "--migrate" ] || [ "$CREATED_ENV" = "1" ] || { grep -q "sqlite+aiosqlite" "$BACKEND_DIR/.env" && [ ! -f "$BACKEND_DIR/sentinelmesh.db" ]; }; then
  echo "[SentinelMesh] Initializing database..."
  (cd "$BACKEND_DIR" && python -m app.db.migrations)
fi

echo "[SentinelMesh] Starting Backend (http://localhost:8000) & Frontend Turbopack (http://localhost:3000)..."
(cd "$BACKEND_DIR" && python -m uvicorn app.main:app --reload --reload-dir app --port 8000) &
BACKEND_PID=$!

(cd "$FRONTEND_DIR" && npm run dev) &
FRONTEND_PID=$!

trap 'kill $BACKEND_PID $FRONTEND_PID 2>/dev/null || true' EXIT INT TERM
wait $BACKEND_PID $FRONTEND_PID
