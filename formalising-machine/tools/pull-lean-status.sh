#!/usr/bin/env bash
# Copy CI's record of what Lean checked into the app: tools/pull-lean-status.sh [run-id]
# Without a run id, it takes the latest completed run of the formalising-machine workflow.
# It tries the "lean-status" artifact first, then the copy the Lean job prints into its log (artifact
# storage is a different host, which some networks do not allow).
set -euo pipefail
repo=eleadlau-commits/Proof-Breaker
here="$(cd "$(dirname "$0")/.." && pwd)"
run="${1:-$(gh api "repos/$repo/actions/workflows/formalising-machine.yml/runs?status=completed&per_page=1" --jq '.workflow_runs[0].id')}"
tmp=$(mktemp -d)
url=$(gh api "repos/$repo/actions/runs/$run/artifacts" --jq '.artifacts[] | select(.name=="lean-status") | .archive_download_url')
if [ -n "$url" ] && gh api "$url" > "$tmp/a.zip" 2>/dev/null && unzip -q -o "$tmp/a.zip" -d "$tmp" 2>/dev/null; then
  cp "$tmp/lean-status.json" "$here/app/lean-status.json"
  echo "app/lean-status.json from run $run (artifact)"; exit 0
fi
job=$(gh api "repos/$repo/actions/runs/$run/jobs" --jq '.jobs[] | select(.name=="lean") | .id')
gh api "repos/$repo/actions/jobs/$job/logs" > "$tmp/log.txt"
line=$(grep -o 'LEAN-STATUS-B64 [A-Za-z0-9+/=]*' "$tmp/log.txt" | grep -v '\$(' | tail -1 | cut -d' ' -f2)
[ -n "$line" ] || { echo "run $run has neither the artifact nor the log copy" >&2; exit 1; }
echo "$line" | base64 -d > "$tmp/lean-status.json"
node -e "JSON.parse(require('fs').readFileSync('$tmp/lean-status.json','utf8'))"
cp "$tmp/lean-status.json" "$here/app/lean-status.json"
echo "app/lean-status.json from run $run (job log)"
