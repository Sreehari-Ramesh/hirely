#!/bin/sh
# Starts the API and the web app together. Ctrl+C stops both.
#   pnpm dev            sign in as usual     http://localhost:5175
#   pnpm dev --preview  also a no-sign-in copy on http://localhost:5174 (open to your network)
cd "$(dirname "$0")/.." || exit 1
[ -f .env ] || { echo "No .env file. Run: cp .env.example .env"; exit 1; }
set -a; . ./.env; set +a
API_PORT="${HIRELY_API_PORT:-8090}"
WEB_PORT="${HIRELY_WEB_PORT:-5175}"
export API_PROXY="http://localhost:$API_PORT" BASE_PATH=/
[ "$1" = "--preview" ] && export LOCAL_PREVIEW_USER_ID="${LOCAL_PREVIEW_USER_ID:-1}"

trap 'trap - INT TERM EXIT; kill 0' INT TERM EXIT
PORT="$API_PORT" pnpm --filter @workspace/api-server run dev &
PORT="$WEB_PORT" pnpm --filter @workspace/web run dev &
if [ "$1" = "--preview" ]; then
  VITE_LOCAL_PREVIEW=1 PORT=5174 pnpm --filter @workspace/web run dev &
fi
wait
