#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
runtime="$PWD/.data/firebase"
export XDG_CONFIG_HOME="$runtime/config"
export FIREBASE_EMULATORS_PATH="${FIREBASE_EMULATORS_PATH:-$runtime/emulators}"
mkdir -p "$XDG_CONFIG_HOME"

java_version=$(java -version 2>&1 | awk -F '"' '/version "/{print $2; exit}') || true
if [[ ! "$java_version" =~ ^([0-9]+) ]] || (( BASH_REMATCH[1] < 21 )); then
  echo '請先安裝 Java 21 或更新版本，並將 java 加入 PATH。' >&2
  exit 1
fi

export PATH="$runtime/cli/node_modules/.bin:$PATH"
if ! command -v firebase >/dev/null; then
  npm install --prefix "$runtime/cli" --no-audit --no-fund firebase-tools@15.38.1
fi

workspace='pnpm firebase:seed && exec node node_modules/vite/bin/vite.js --bypass-lock --mode firebase-local --host 127.0.0.1 --strictPort --port "${LINE_WORKSPACE_PORT:-5173}"'
existing=false
if [[ "${FIRESTORE_EMULATOR_HOST:-}" == '127.0.0.1:8080' && "${FIREBASE_AUTH_EMULATOR_HOST:-}" == '127.0.0.1:9099' ]]; then
  existing=true
fi

# emulators:exec downloads the CLI's matching runtimes on first use and reuses its cache.
suite=(emulators:exec --config src/integrations/firebase/firebase.local.json --only auth,firestore,storage --project demo-line-mini-app)
case "${1:-setup}" in
  setup) exec firebase "${suite[@]}" --ui 'echo "Firebase 模擬器已就緒。"' ;;
  dev)
    if "$existing"; then exec bash -c "$workspace"; fi
    data="$runtime/workspace"
    if [[ -f "$data/firebase-export-metadata.json" ]]; then suite+=(--import "$data"); fi
    exec firebase "${suite[@]}" --ui --export-on-exit "$data" "$workspace"
    ;;
  full|incremental|node)
    command="node scripts/verify/verify.ts $1"
    ;;
  browser)
    command='pnpm exec playwright test'
    ;;
  test)
    command='node --test tests/firebase/line-identity.spec.ts && pnpm exec playwright test --config tests/firebase/playwright.config.ts'
    ;;
  *) echo '用法：emulators.sh [setup|dev|full|incremental|node|browser|test]' >&2; exit 2 ;;
esac

if "$existing"; then exec bash -c "$command"; fi
exec firebase "${suite[@]}" "$command"
