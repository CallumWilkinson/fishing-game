#!/usr/bin/env bash
# Pinned Linux x64 utilities for the hosted Ubuntu runner.
set -euo pipefail
cd "${RUNNER_TEMP:?}"
install_archive() {
  local name=$1 url=$2 hash=$3
  curl --fail --silent --show-error --location --retry 3 "$url" -o "$name.tgz"
  printf '%s  %s.tgz\n' "$hash" "$name" | sha256sum --check -
  tar -xzf "$name.tgz" "$name"
}
install_archive actionlint \
  https://github.com/rhysd/actionlint/releases/download/v1.7.12/actionlint_1.7.12_linux_amd64.tar.gz \
  8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8
install_archive gitleaks \
  https://github.com/gitleaks/gitleaks/releases/download/v8.30.0/gitleaks_8.30.0_linux_x64.tar.gz \
  79a3ab579b53f71efd634f3aaf7e04a0fa0cf206b7ed434638d1547a2470a66e
python3 -m venv "$RUNNER_TEMP/audit"
audit/bin/pip install --only-binary=:all: zizmor==1.33.1
printf '%s\n' "$RUNNER_TEMP" "$RUNNER_TEMP/audit/bin" >> "${GITHUB_PATH:?}"
