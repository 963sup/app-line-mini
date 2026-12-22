#!/usr/bin/env bash
set -euo pipefail

# Write and check must select the same files against the same Git tree.
if [[ $# != 1 || ( $1 != --write && $1 != --check ) ]]; then
  printf 'Usage: %s --write|--check\n' "$0" >&2
  exit 2
fi
mode=$1
base=$(git rev-parse --verify --end-of-options "${VERIFY_FORMAT_BASE:-HEAD}^{tree}")
paths=$(mktemp)
trap 'rm -f -- "$paths"' EXIT
# Finish collecting paths before allowing Oxfmt to modify anything.
git diff --name-only -z --diff-filter=ACMR "$base" -- > "$paths"
git ls-files --others --exclude-standard -z >> "$paths"
files=()
while IFS= read -r -d '' file; do
  if [[ $file =~ \.([mM][dD]|[mM][aA][rR][kK][dD][oO][wW][nN]|css|[cm]?[jt]s|[jt]sx)$ && -f $file && ! -L $file ]]; then
    files+=("$file")
  fi
done < "$paths"
if (( ${#files[@]} )); then
  pnpm exec oxfmt "$mode" -- "${files[@]}"
fi
