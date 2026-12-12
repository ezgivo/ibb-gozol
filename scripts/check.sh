#!/usr/bin/env bash
# Usage: scripts/check.sh [all|backend|web|app]
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

# Node 22 is required; fall back to the nvm install if the default node is older.
node_major() { node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0; }
if [ "$(node_major)" -lt 22 ]; then
  for dir in "$HOME"/.nvm/versions/node/v22*/bin; do
    [ -x "$dir/node" ] && PATH="$dir:$PATH"
  done
fi

check_backend() {
  cd "$ROOT/backend" || return 1
  if [ ! -x .venv/bin/pytest ] || [ ! -x .venv/bin/ruff ]; then
    python3 -m venv .venv && .venv/bin/pip install -q -r requirements-dev.txt || return 1
  fi
  .venv/bin/ruff check . && .venv/bin/pytest -q
}

check_web() {
  cd "$ROOT/desk-web" || return 1
  [ -d node_modules ] || npm ci || return 1
  npm run lint && npm run build
}

check_app() {
  cd "$ROOT/app" || return 1
  [ -d node_modules ] || npm ci || return 1
  npm run typecheck &&
    npm test &&
    EXPO_OFFLINE=1 npx expo config --type public &&
    EXPO_OFFLINE=1 npx expo export --platform ios --output-dir /tmp/gozol-export
}

case "${1:-all}" in
  all) sections="backend web app" ;;
  backend | web | app) sections="$1" ;;
  *)
    echo "Usage: scripts/check.sh [all|backend|web|app]" >&2
    exit 2
    ;;
esac

log="$(mktemp)"
trap 'rm -f "$log"' EXIT
failed=0
for section in $sections; do
  if ("check_$section") >"$log" 2>&1; then
    echo "PASS $section"
  else
    cat "$log"
    echo "FAIL $section"
    failed=1
  fi
done

if [ "$failed" -eq 0 ]; then
  echo "ALL CHECKS PASSED"
else
  echo "CHECKS FAILED"
  exit 1
fi
