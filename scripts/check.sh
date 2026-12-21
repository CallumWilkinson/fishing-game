#!/usr/bin/env bash
# Foundation suites only. The full merge gate remains disabled until audited.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$PWD/node_modules/.bin:$PATH"

node --test scripts/*.test.mjs
prettier --check src e2e tests index.html ./*.ts commitlint.config.mjs
npm run build
npm test -- --coverage
npm run test:browser
npm audit
