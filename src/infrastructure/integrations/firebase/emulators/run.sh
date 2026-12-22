#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../../../.."

if [[ $# != 2 || ( "$1" != exec && "$1" != dev ) || -z "$2" ]]; then
  echo '用法：pnpm firebase:exec "<command>" 或 bash src/infrastructure/integrations/firebase/emulators/run.sh dev "<command>"' >&2
  exit 2
fi

# Reuse the JRE verified by development setup in this worktree, even when
# the Box activation still points at its former Java 21 runtime.
prepared_java="$PWD/.data/dev/java25"
if [[ -x "$prepared_java/bin/java" ]]; then
  export JAVA_HOME="$prepared_java"
  export PATH="$JAVA_HOME/bin:$PATH"
fi
runtime="$PWD/.data/firebase"
# 本地 demo 專案由 Emulator 提供身分與資料，SDK 探測雲端 metadata 會拖延 worker 啟動。
export METADATA_SERVER_DETECTION=none
export XDG_CONFIG_HOME="$runtime/config"
export FIREBASE_EMULATORS_PATH="${FIREBASE_EMULATORS_PATH:-$runtime/emulators}"
mkdir -p "$XDG_CONFIG_HOME" "$FIREBASE_EMULATORS_PATH"
unset FIRESTORE_EMULATOR_HOST FIREBASE_AUTH_EMULATOR_HOST FIREBASE_STORAGE_EMULATOR_HOST STORAGE_EMULATOR_HOST FIREBASE_TOKEN

suite=(emulators:exec --config "${FIREBASE_EMULATOR_CONFIG:-firebase.json}" --only auth,firestore,storage --project demo-app-line-mini)
if [[ "$1" == dev ]]; then
  data="$runtime/workspace"
  if [[ -f "$data/firebase-export-metadata.json" ]]; then suite+=(--import "$data"); fi
  suite+=(--ui --export-on-exit "$data")
fi
# Firebase stores its hub locator and Storage blobs under os.tmpdir().
scratch=$(mktemp -d "${TMPDIR:-/tmp}/line-firebase.XXXXXXXX")
trap 'rm -rf -- "$scratch"' EXIT
export TMPDIR="$scratch"
pnpm exec firebase "${suite[@]}" "$2"
