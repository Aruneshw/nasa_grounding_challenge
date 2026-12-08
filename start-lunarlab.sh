#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd -- "$ROOT"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 22 LTS or newer is required. Install Node and npm for your user, then rerun this launcher."
  echo "See https://nodejs.org/en/download . Do not run this application as root."
  exit 1
fi
exec node "$ROOT/scripts/launch.mjs" "$@"
