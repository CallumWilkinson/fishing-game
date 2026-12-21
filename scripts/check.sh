#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

bash scripts/check-workflows.sh
node --test scripts/*.test.mjs
npm run format
npm run lint
if grep -rEin --include='*.ts' '(v8|c8|istanbul)[[:space:]]+ignore|stryker[[:space:]]+disable|@ts-(ignore|nocheck|expect-error)' src tests e2e; then
  echo 'Test and compiler opt-outs are prohibited' >&2
  exit 1
else
  test "$?" = 1
fi
npm run architecture
npm run unused
npm run build
npm run budgets
npm test -- --coverage
npm run mutation
npm run test:browser
npm audit
