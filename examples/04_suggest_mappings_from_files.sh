#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

: "${MODEL_JSON:?Set MODEL_JSON to a semantic model JSON file}"
: "${ASSETS_JSON:?Set ASSETS_JSON to a physical metadata JSON file}"
: "${OUTPUT_JSON:?Set OUTPUT_JSON to the destination mapping suggestions JSON file}"

THRESHOLD="${THRESHOLD:-0.62}"
TOP_K="${TOP_K:-3}"

node "${ROOT_DIR}/bin/wtc-semantic-layer.js" suggest-mappings \
  --model "${MODEL_JSON}" \
  --assets "${ASSETS_JSON}" \
  --threshold "${THRESHOLD}" \
  --top-k "${TOP_K}" \
  --output "${OUTPUT_JSON}"

printf 'Wrote mapping suggestions: %s\n' "${OUTPUT_JSON}"
