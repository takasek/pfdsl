#!/usr/bin/env bash
# series.sh <task U1|U2> <cond...>  -- runs sequentially, appends to out/mapping.tsv
set -u
T=$1; shift
for C in "$@"; do
  ID=$(python3 -c "import secrets;print('r'+secrets.token_hex(4))")
  printf '%s\t%s\t%s\t%s\n' "$ID" "$T" "$C" "$(date -u +%FT%TZ)" >> /srv/ablation/out/mapping.tsv
  bash /srv/ablation/tools/mk-sandbox.sh /srv/ablation/runs/$ID $C
  mkdir -p /srv/ablation/out/runs/$ID
  bash /srv/ablation/tools/run-claude.sh /srv/ablation/runs/$ID /srv/ablation/inputs/$T.txt /srv/ablation/out/runs/$ID/transcript.jsonl
  echo "done $ID $T $C exit=$(cat /srv/ablation/out/runs/$ID/transcript.jsonl.exit)"
done
