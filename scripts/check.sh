#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

bash scripts/check-workflows.sh
# Each protected suite must remain present and execute its own cases.
for suite in scripts/{frozen-gates,behaviour,check-suites}.test.mjs tests/{clock,session}.test.ts e2e/{scene,recovery}.spec.ts; do
  test -s "$suite" || { echo "Missing required suite $suite" >&2; exit 1; }
done
mkdir -p reports
rm -f reports/{unit,browser}.json reports/mutation/mutation.json
for suite in scripts/*.test.mjs; do
  node --test --test-reporter=tap "$suite" | tee reports/node.tap
  grep -Eq '^ok [0-9]+ - Given_.+_When_.+_Then_' reports/node.tap
  grep -qx '# skipped 0' reports/node.tap
  grep -qx '# todo 0' reports/node.tap
done
npm run format
npm run lint
if grep -rEin --include='*.ts' '(v8|c8|istanbul)[[:space:]]+ignore|stryker[[:space:]]+disable|@ts-(ignore|nocheck|expect-error)' src tests e2e; then
  echo 'Test and compiler opt-outs are prohibited' >&2
  exit 1
else
  test "$?" = 1
fi
npm run architecture
npm run assets
npm run unused
npm run build
npm run budgets
npm test -- --coverage --reporter=default --reporter=json --outputFile.json=reports/unit.json
npm run mutation
PLAYWRIGHT_JSON_OUTPUT_FILE=reports/browser.json npm run test:browser -- --reporter=list,json
npm run check:suites
npm audit
npm audit --prefix tools/lighthouse
