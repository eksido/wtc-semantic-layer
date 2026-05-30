#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

: "${GLOSSARY_JSON:?Set GLOSSARY_JSON to a governed glossary JSON file}"
: "${METRICS_JSON:?Set METRICS_JSON to a governed metric catalog JSON file}"
: "${ASSETS_JSON:?Set ASSETS_JSON to a governed physical metadata JSON file}"

OUTPUT_DIR="${OUTPUT_DIR:-semantic-layer-output}"
MODEL_NAME="${MODEL_NAME:-enterprise}"
THRESHOLD="${THRESHOLD:-0.62}"
TOP_K="${TOP_K:-3}"

mkdir -p "${OUTPUT_DIR}"

MODEL_JSON="${OUTPUT_DIR}/semantic-model.json"
SUGGESTIONS_JSON="${OUTPUT_DIR}/mapping-suggestions.json"
GRAPH_JSON="${OUTPUT_DIR}/metadata-graph.json"

node "${ROOT_DIR}/bin/wtc-semantic-layer.js" generate-model \
  --glossary "${GLOSSARY_JSON}" \
  --metrics "${METRICS_JSON}" \
  --assets "${ASSETS_JSON}" \
  --model-name "${MODEL_NAME}" \
  --output "${MODEL_JSON}"

node "${ROOT_DIR}/bin/wtc-semantic-layer.js" suggest-mappings \
  --model "${MODEL_JSON}" \
  --assets "${ASSETS_JSON}" \
  --threshold "${THRESHOLD}" \
  --top-k "${TOP_K}" \
  --output "${SUGGESTIONS_JSON}"

approve_args=(
  approve-mappings
  --suggestions "${SUGGESTIONS_JSON}"
  --model "${MODEL_JSON}"
  --assets "${ASSETS_JSON}"
  --output "${GRAPH_JSON}"
)

if [[ -n "${AUTO_ACCEPT_THRESHOLD:-}" ]]; then
  approve_args+=(--auto-accept-threshold "${AUTO_ACCEPT_THRESHOLD}")
fi

node "${ROOT_DIR}/bin/wtc-semantic-layer.js" "${approve_args[@]}"

printf 'Wrote:\n  %s\n  %s\n  %s\n' "${MODEL_JSON}" "${SUGGESTIONS_JSON}" "${GRAPH_JSON}"
