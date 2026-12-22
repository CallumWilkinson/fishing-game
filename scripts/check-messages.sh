#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${BASE_SHA:?Missing PR base}" "${HEAD_SHA:?Missing PR head}" "${PR_TITLE:?Missing PR title}"
[[ "$BASE_SHA" =~ ^[0-9a-f]{40}$ && "$HEAD_SHA" =~ ^[0-9a-f]{40}$ ]]
test "$(git rev-list --count "$BASE_SHA..$HEAD_SHA")" -gt 0

# Read the rules from the base, even when a PR proposes a new config.
config=$(mktemp --suffix=.mjs .commitlint-XXXXXXXX)
trap 'rm -f "$config"' EXIT
if [[ "$BASE_SHA" == 82b960b68d10bc4c2879709f8b847293d4eee2d6 ]]; then
  # The initial base only contains the file guard. Freeze the installation config.
  echo '91f294c4d07dc5227876d545109cf314a4285e407abf740bc5214977c20aec8d  commitlint.config.mjs' | sha256sum --check -
  cat commitlint.config.mjs > "$config"
else
  git show "$BASE_SHA:commitlint.config.mjs" > "$config"
fi

lint=(npm run --silent check:message -- --config "./$config")
"${lint[@]}" --from "$BASE_SHA" --to "$HEAD_SHA"
printf '%s\n' "$PR_TITLE" | "${lint[@]}"
if [[ -v SQUASH_MESSAGE ]]; then
  printf '%s\n' "${SQUASH_MESSAGE:?Empty squash message}" | "${lint[@]}"
fi
