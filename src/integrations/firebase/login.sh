#!/usr/bin/env bash
set -euo pipefail
set +x
umask 077

mode=${1:-login}
case "$mode" in
  login|start|finish) ;;
  *) echo '用法：pnpm firebase:login [start|finish]' >&2; exit 2 ;;
esac

# Keep CLI diagnostics (which can include command arguments) outside the repository.
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
cd "$scratch"

if ! command -v firebase >/dev/null; then
  npm install --global firebase-tools@15.38.1
  export PATH="$(npm prefix --global)/bin:$PATH"
fi

if [[ "$mode" != finish ]]; then
  accounts=$(NO_COLOR=1 firebase login:list)
  if [[ "$accounts" == *'Logged in as '* ]]; then
    printf '%s\n' "$accounts"
    exit 0
  fi
  firebase login --non-interactive --no-localhost
  if [[ "$mode" == start ]]; then exit 0; fi
fi

printf '請輸入網頁提供的 Firebase 授權碼：' >&2
IFS= read -rs code
printf '\n' >&2
if [[ -z "$code" ]]; then echo '授權碼為空。' >&2; exit 1; fi
firebase login "$code"
unset code
firebase login:list
