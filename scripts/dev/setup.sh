#!/usr/bin/env bash
# Prepare only the requested development capabilities, then run the caller's command.
set -euo pipefail
cd "$(dirname "$0")/../.."

usage() {
  echo '用法：bash scripts/dev/setup.sh [--firebase] [--browser] [-- command ...]'
}

firebase=false
browser=false
while (( $# )); do
  case "$1" in
    --firebase) firebase=true ;;
    --browser) browser=true ;;
    --help|-h) usage; exit 0 ;;
    --) shift; break ;;
    *) usage >&2; exit 2 ;;
  esac
  shift
done

# package.json is the version authority; bootstrap is intentionally callable without pnpm.
if ! command -v node >/dev/null; then
  echo '請先由執行環境提供 Node.js 與 npm。' >&2
  exit 1
fi
node_range=$(node -p 'require("./package.json").engines.node')
pnpm_spec=$(node -p 'require("./package.json").packageManager')
[[ "$node_range" =~ ^([0-9]+)\.x$ && "$pnpm_spec" == pnpm@* ]]
node_major=${node_range%.x}
pnpm_version=${pnpm_spec#pnpm@}
cache="$PWD/.data/dev"
toolchain="$cache/toolchain"
if [[ -x "$toolchain/node_modules/.bin/node" ]]; then
  export PATH="$toolchain/node_modules/.bin:$PATH"
fi

if [[ $(node -p 'process.versions.node.split(".")[0]') != "$node_major" ]] ||
   [[ $(pnpm --version 2>/dev/null || true) != "$pnpm_version" ]]; then
  if ! command -v npm >/dev/null; then
    echo '請先由執行環境提供 npm。' >&2
    exit 1
  fi
  npm install --prefix "$toolchain" --no-audit --no-fund "node@$node_range" "$pnpm_spec"
  export PATH="$toolchain/node_modules/.bin:$PATH"
fi
[[ $(node -p 'process.versions.node.split(".")[0]') == "$node_major" ]]
[[ $(pnpm --version) == "$pnpm_version" ]]
node --version
pnpm --version
pnpm install --frozen-lockfile

java21() {
  local version
  version=$("$1" -version 2>&1) || return 1
  [[ "$version" =~ version\ \"21[.\"] ]]
}

if "$firebase"; then
  java_home="$cache/java21"
  if [[ -x "$java_home/bin/java" ]] && java21 "$java_home/bin/java"; then
    export JAVA_HOME="$java_home"
    export PATH="$JAVA_HOME/bin:$PATH"
  elif [[ -n ${JAVA_HOME:-} ]] && java21 "$JAVA_HOME/bin/java"; then
    export PATH="$JAVA_HOME/bin:$PATH"
  elif command -v java >/dev/null && java21 java; then
    unset JAVA_HOME
  else
    # Linux fallback uses the official Adoptium package and its published SHA-256.
    case "$(uname -s):$(uname -m)" in
      Linux:x86_64) arch=x64 ;;
      Linux:aarch64|Linux:arm64) arch=aarch64 ;;
      *) echo '請依平台官方安裝方式準備 Java 21。' >&2; exit 1 ;;
    esac
    mkdir -p "$cache"
    scratch=$(mktemp -d "$cache/java.XXXXXXXX")
    trap 'rm -rf -- "$scratch"' EXIT
    curl -fsSL --retry 2 "https://api.adoptium.net/v3/assets/latest/21/hotspot?architecture=$arch&image_type=jre&os=linux&vendor=eclipse" -o "$scratch/release.json"
    metadata=$(node -e 'const p = require(process.argv[1])[0].binary.package; if (!p.link.startsWith("https://") || !/^[a-f0-9]{64}$/.test(p.checksum)) throw Error("Invalid Java release metadata"); console.log(p.link, p.checksum)' "$scratch/release.json")
    read -r url checksum <<< "$metadata"
    curl -fsSL --retry 2 "$url" -o "$scratch/java.tar.gz"
    printf '%s  %s\n' "$checksum" "$scratch/java.tar.gz" | sha256sum -c -
    mkdir "$scratch/jre"
    tar -xzf "$scratch/java.tar.gz" --strip-components=1 -C "$scratch/jre"
    java21 "$scratch/jre/bin/java"
    if [[ -e "$java_home" ]]; then
      echo "Java 快取無效，請核對並清理此工作樹的 $java_home。" >&2
      exit 1
    fi
    mv "$scratch/jre" "$java_home"
    rm -rf -- "$scratch"
    trap - EXIT
    export JAVA_HOME="$java_home"
    export PATH="$JAVA_HOME/bin:$PATH"
  fi
  java -version
fi

if "$browser"; then
  # Use the same selection supported by the existing Playwright configurations.
  if [[ -n ${CHROMIUM_PATH:-} ]]; then
    [[ -x "$CHROMIUM_PATH" ]]
  elif ! node --input-type=module -e 'import { existsSync } from "node:fs"; import { chromium } from "@playwright/test"; process.exit(existsSync(chromium.executablePath()) || existsSync("/usr/bin/chromium") ? 0 : 1)'; then
    pnpm exec playwright install --with-deps chromium
  fi
fi

# An optional command inherits the prepared environment and its exit code is preserved.
if (( $# )); then
  exec "$@"
fi
