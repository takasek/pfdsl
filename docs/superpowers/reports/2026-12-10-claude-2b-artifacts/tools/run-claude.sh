#!/usr/bin/env bash
# run-claude.sh <sandboxDir> <promptFile> <transcriptOut>
set -uo pipefail
D=$1; PROMPT=$(cat "$2"); OUT=$3
ARGS=()
for v in PATH https_proxy HTTPS_PROXY no_proxy NO_PROXY NODE_EXTRA_CA_CERTS SSL_CERT_FILE ANTHROPIC_BASE_URL; do
  [ -n "${!v:-}" ] && ARGS+=("$v=${!v}")
done
cd "$D/repo"
env -i "${ARGS[@]}" HOME="$D/home" LANG=C.UTF-8 \
  claude -p "$PROMPT" --plugin-dir ../plugin-cache/pfdsl --model claude-opus-5-5 \
  --permission-mode acceptEdits --allowedTools Bash --disallowedTools WebFetch WebSearch \
  --output-format stream-json --verbose > "$OUT" 2> "$OUT.stderr"
echo $? > "$OUT.exit"
