#!/usr/bin/env bash
# Prepare only the requested development capabilities, then run the caller's command.
set -euo pipefail
cd "$(dirname "$0")/../.."

usage() {
  echo '用法：bash scripts/dev/setup.sh [--firebase] [--oracles] [-- command ...]'
}

firebase=false
oracles=false
while (( $# )); do
  case "$1" in
    --firebase) firebase=true ;;
    --oracles) oracles=true ;;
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
node_version=$(node -p 'require("./package.json").engines.node')
pnpm_spec=$(node -p 'require("./package.json").packageManager')
pnpm_version=$(node -p 'require("./package.json").engines.pnpm')
exact_version='^[1-9][0-9]*[.](0|[1-9][0-9]*)[.](0|[1-9][0-9]*)$'
if [[ ! "$node_version" =~ $exact_version ]]; then
  echo "engines.node 必須為固定版本 N.M.P，收到 $node_version" >&2
  exit 1
fi
if [[ ! "$pnpm_version" =~ $exact_version || "$pnpm_spec" != "pnpm@$pnpm_version" ]]; then
  echo "engines.pnpm 必須為固定版本 N.M.P，並與 packageManager 一致" >&2
  exit 1
fi

toolchain_matches() {
  [[ $(node --version) == "v$node_version" ]] || return 1
  [[ $(pnpm --version 2>/dev/null) == "$pnpm_version" ]]
}

cache="$PWD/.data/dev"
toolchain="$cache/toolchain"
if [[ -x "$toolchain/node_modules/.bin/node" ]]; then
  export PATH="$toolchain/node_modules/.bin:$PATH"
fi

if ! toolchain_matches; then
  if ! command -v npm >/dev/null; then
    echo '請先由執行環境提供 npm。' >&2
    exit 1
  fi
  npm install --save-exact --prefix "$toolchain" --no-audit --no-fund "node@$node_version" "$pnpm_spec"
  export PATH="$toolchain/node_modules/.bin:$PATH"
  if ! toolchain_matches; then
    echo "安裝後工具版本不符，需要 Node $node_version、$pnpm_spec，實際版本如下" >&2
    node --version >&2
    pnpm --version >&2
    exit 1
  fi
fi
node --version
pnpm --version
# An existing metadata cache can hide a release-age violation that a fresh CI runner rejects.
# Reuse the content-addressable package store, but verify against fresh registry metadata.
mkdir -p "$cache"
metadata_cache=$(mktemp -d "$cache/pnpm-metadata.XXXXXXXX")
trap 'rm -rf -- "$metadata_cache"' EXIT
pnpm install --frozen-lockfile --cache-dir "$metadata_cache"
rm -rf -- "$metadata_cache"
trap - EXIT

if "$oracles"; then
  pnpm check:oracles
fi

java25() {
  local version
  version=$("$1" -version 2>&1) || return 1
  [[ "$version" =~ version\ \"25[.\"] ]]
}

if "$firebase"; then
  java_home="$cache/java25"
  if [[ -x "$java_home/bin/java" ]] && java25 "$java_home/bin/java"; then
    export JAVA_HOME="$java_home"
    export PATH="$JAVA_HOME/bin:$PATH"
  elif [[ -n ${JAVA_HOME:-} ]] && java25 "$JAVA_HOME/bin/java"; then
    export PATH="$JAVA_HOME/bin:$PATH"
  elif command -v java >/dev/null && java25 java; then
    unset JAVA_HOME
  else
    # Linux fallback uses the official Adoptium package and its published SHA-256.
    case "$(uname -s):$(uname -m)" in
      Linux:x86_64) arch=x64 ;;
      Linux:aarch64|Linux:arm64) arch=aarch64 ;;
      *) echo '請依平台官方安裝方式準備 Java 25。' >&2; exit 1 ;;
    esac
    mkdir -p "$cache"
    scratch=$(mktemp -d "$cache/java.XXXXXXXX")
    trap 'rm -rf -- "$scratch"' EXIT
    curl -fsSL --retry 2 "https://api.adoptium.net/v3/assets/latest/25/hotspot?architecture=$arch&image_type=jre&os=linux&vendor=eclipse" -o "$scratch/release.json"
    metadata=$(node -e 'const p = require(process.argv[1])[0].binary.package; if (!p.link.startsWith("https://") || !/^[a-f0-9]{64}$/.test(p.checksum)) throw Error("Invalid Java release metadata"); console.log(p.link, p.checksum)' "$scratch/release.json")
    read -r url checksum <<< "$metadata"
    curl -fsSL --retry 2 "$url" -o "$scratch/java.tar.gz"
    printf '%s  %s\n' "$checksum" "$scratch/java.tar.gz" | sha256sum -c -
    mkdir "$scratch/jre"
    tar -xzf "$scratch/java.tar.gz" --strip-components=1 -C "$scratch/jre"
    java25 "$scratch/jre/bin/java"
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

# An optional command inherits the prepared environment and its exit code is preserved.
if (( $# )); then
  exec "$@"
fi
