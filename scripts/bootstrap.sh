#!/usr/bin/env sh
# bootstrap.sh
#
# Regenerates package-lock.json for every service.
# Run this after cloning the repo or when a service's package.json has changed
# but no lockfile exists yet (e.g., on a machine without Node.js installed,
# this script uses Docker to generate them).
#
# Usage:
#   ./scripts/bootstrap.sh              # uses Docker (no local Node.js required)
#   USE_LOCAL_NPM=1 ./scripts/bootstrap.sh  # uses local npm if available

set -e

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"

SERVICES="landing-service ab-assignment-service metrics-service admin-service"

# Services that require native build tools (python3/make/g++) during install
NATIVE_SERVICES="ab-assignment-service metrics-service admin-service"

needs_native() {
  for svc in $NATIVE_SERVICES; do
    [ "$svc" = "$1" ] && return 0
  done
  return 1
}

if [ "${USE_LOCAL_NPM:-0}" = "1" ]; then
  command -v npm >/dev/null 2>&1 || { echo "ERROR: npm not found. Run without USE_LOCAL_NPM=1 to use Docker."; exit 1; }
  echo "Using local npm ($(npm --version))"
  for svc in $SERVICES; do
    echo ""
    echo "==> Bootstrapping $svc"
    (cd "$REPO_ROOT/$svc" && npm install --package-lock-only --ignore-scripts)
    echo "    package-lock.json written"
  done
else
  command -v docker >/dev/null 2>&1 || { echo "ERROR: docker not found."; exit 1; }
  echo "Using Docker node:20-alpine (no local Node.js required)"
  for svc in $SERVICES; do
    echo ""
    echo "==> Bootstrapping $svc"
    if needs_native "$svc"; then
      docker run --rm \
        -v "$REPO_ROOT/$svc:/app" \
        -w /app \
        node:20-alpine \
        sh -c "apk add --no-cache python3 make g++ --quiet && npm install --package-lock-only --ignore-scripts"
    else
      docker run --rm \
        -v "$REPO_ROOT/$svc:/app" \
        -w /app \
        node:20-alpine \
        npm install --package-lock-only --ignore-scripts
    fi
    echo "    package-lock.json written"
  done
fi

echo ""
echo "Bootstrap complete. All package-lock.json files are up to date."
echo "You can now run: docker compose up --build"
