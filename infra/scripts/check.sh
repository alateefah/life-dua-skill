#!/usr/bin/env bash
# Offline Terraform checks. Never touches AWS: no credentials, no ~/.aws mount, no plan/apply
# against a real backend. Usage: bash infra/scripts/check.sh (needs Docker)
set -euo pipefail

TERRAFORM_IMAGE="hashicorp/terraform:1.17.3"
TFLINT_IMAGE="ghcr.io/terraform-linters/tflint:v0.66.0"

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$REPO_ROOT"

# Writable, gitignored cache dirs (bind-mounted) so containers run as the host user.
mkdir -p infra/.cache/home infra/.cache/tf-plugins infra/.tflint.d/plugins

docker_run() {
  local workdir="$1" image="$2"
  shift 2
  local extra=()
  [ -n "${GITHUB_TOKEN:-}" ] && extra+=(-e GITHUB_TOKEN) # GitHub API rate limits for tflint --init
  docker run --rm --user "$(id -u):$(id -g)" -v "$REPO_ROOT":/w -w "/w/$workdir" \
    -e HOME=/w/infra/.cache/home \
    -e TF_PLUGIN_CACHE_DIR=/w/infra/.cache/tf-plugins \
    -e TFLINT_PLUGIN_DIR=/w/infra/.tflint.d/plugins \
    "${extra[@]+"${extra[@]}"}" "$image" "$@"
}
tf() { local d="$1"; shift; docker_run "$d" "$TERRAFORM_IMAGE" "$@"; }
tflint_run() { local d="$1"; shift; docker_run "$d" "$TFLINT_IMAGE" "$@"; }

dirs=(infra/bootstrap infra/skill)
fail=0

echo "== gate: no account ids or emails in committed terraform =="
# Test files use a fake account id on purpose; fixtures are binary.
while IFS= read -r f; do
  if grep -Eq '[0-9]{12}' "$f"; then
    echo "forbidden: 12-digit number (account id?) in $f"
    fail=1
  fi
done < <(find infra \( -name '*.tf' -o -name '*.tfvars' \) \
  -not -path '*/.terraform/*' -not -path '*/.cache/*' -not -path '*/.tflint.d/*' -not -path '*/tests/*')
# The founder's gitignored private.auto.tfvars holds the budget email; only tracked or
# untracked-but-not-ignored tfvars are checked, and examples are skipped.
while IFS= read -r f; do
  [ -f "$f" ] || continue
  case "$f" in *.example) continue ;; esac
  if grep -q '@' "$f"; then
    echo "forbidden: '@' in tfvars file $f (no emails in committed tfvars)"
    fail=1
  fi
done < <(git ls-files --cached --others --exclude-standard -- 'infra/*.tfvars' 'infra/*.tfvars.json' 2>/dev/null || true)

for d in "${dirs[@]}"; do
  echo "== $d =="
  tf "$d" fmt -check -recursive || fail=1
  tf "$d" init -backend=false -input=false >/dev/null || fail=1
  tf "$d" validate || fail=1
  tf "$d" test || fail=1
done

echo "== tflint =="
tflint_run infra --init --config=/w/infra/.tflint.hcl >/dev/null || fail=1
tflint_run infra --recursive --config=/w/infra/.tflint.hcl || fail=1

echo "== cloudshell-setup.sh syntax =="
bash -n infra/scripts/cloudshell-setup.sh || fail=1

if [ "$fail" -ne 0 ]; then
  echo "check.sh: FAILED"
  exit 1
fi
echo "check.sh: OK"
