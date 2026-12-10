#!/usr/bin/env bash
# Copy CI's record of what Lean checked into the app: tools/pull-lean-status.sh [run-id]
# Without a run id, it takes the latest completed run of the formalising-machine workflow.
set -euo pipefail
repo=eleadlau-commits/Proof-Breaker
here="$(cd "$(dirname "$0")/.." && pwd)"
run="${1:-$(gh api "repos/$repo/actions/workflows/formalising-machine.yml/runs?status=completed&per_page=1" --jq '.workflow_runs[0].id')}"
url=$(gh api "repos/$repo/actions/runs/$run/artifacts" --jq '.artifacts[] | select(.name=="lean-status") | .archive_download_url')
[ -n "$url" ] || { echo "run $run has no lean-status artifact" >&2; exit 1; }
tmp=$(mktemp -d)
gh api "$url" > "$tmp/a.zip"
unzip -q -o "$tmp/a.zip" -d "$tmp"
cp "$tmp/lean-status.json" "$here/app/lean-status.json"
echo "app/lean-status.json from run $run"
