#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

: "${SUGGESTIONS_JSON:?Set SUGGESTIONS_JSON to a mapping suggestions JSON file}"
: "${OUTPUT_JSON:?Set OUTPUT_JSON to the destination metadata graph JSON file}"

args=(
  approve-mappings
  --suggestions "${SUGGESTIONS_JSON}"
  --output "${OUTPUT_JSON}"
)

if [[ -n "${MODEL_JSON:-}" ]]; then
  args+=(--model "${MODEL_JSON}")
fi

if [[ -n "${ASSETS_JSON:-}" ]]; then
  args+=(--assets "${ASSETS_JSON}")
fi

if [[ -n "${AUTO_ACCEPT_THRESHOLD:-}" ]]; then
  args+=(--auto-accept-threshold "${AUTO_ACCEPT_THRESHOLD}")
fi

node "${ROOT_DIR}/bin/wtc-semantic-layer.js" "${args[@]}"

printf 'Wrote metadata graph: %s\n' "${OUTPUT_JSON}"
