#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
actionlint
zizmor --offline --persona=auditor .github/workflows
test "$(git rev-parse --is-shallow-repository)" = false
test "$(git rev-list --count HEAD)" -gt 0
gitleaks git --redact --log-opts="HEAD" .
gitleaks dir --redact --no-banner src
