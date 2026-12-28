#!/usr/bin/env bash
# Installs Terraform into ~/bin inside AWS CloudShell. Safe to re-run.
set -euo pipefail

VERSION="1.17.3"

case "${AWS_EXECUTION_ENV:-}" in
  *CloudShell*) ;;
  *) echo "Run this inside AWS CloudShell, not on your Mac." >&2; exit 1 ;;
esac

case "$(uname -m)" in
  x86_64) ARCH="amd64" ;;
  aarch64|arm64) ARCH="arm64" ;;
  *) echo "Unsupported CPU: $(uname -m)" >&2; exit 1 ;;
esac

BASE="https://releases.hashicorp.com/terraform/${VERSION}"
ZIP="terraform_${VERSION}_linux_${ARCH}.zip"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

curl -fsSL -o "$TMP/$ZIP" "$BASE/$ZIP"
curl -fsSL -o "$TMP/SHA256SUMS" "$BASE/terraform_${VERSION}_SHA256SUMS"
(cd "$TMP" && grep " $ZIP\$" SHA256SUMS | sha256sum -c -)

mkdir -p "$HOME/bin"
unzip -o -q "$TMP/$ZIP" terraform -d "$HOME/bin"
chmod +x "$HOME/bin/terraform"

if ! grep -q 'HOME/bin' "$HOME/.bashrc" 2>/dev/null; then
  echo 'export PATH="$HOME/bin:$PATH"' >> "$HOME/.bashrc"
fi
export PATH="$HOME/bin:$PATH"
terraform version
