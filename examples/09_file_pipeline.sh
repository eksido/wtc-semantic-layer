#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

: "${GLOSSARY_JSON:?Set GLOSSARY_JSON to a glossary JSON file}"
: "${METRICS_JSON:?Set METRICS_JSON to a metric catalog JSON file}"
: "${ASSETS_JSON:?Set ASSETS_JSON to a physical metadata JSON file}"

OUTPUT_DIR="${OUTPUT_DIR:-$(mktemp -d)}"
MODEL_JSON="${OUTPUT_DIR}/semantic-model.json"
SUGGESTIONS_JSON="${OUTPUT_DIR}/mapping-suggestions.json"
GRAPH_JSON="${OUTPUT_DIR}/metadata-graph.json"
MODEL_NAME="${MODEL_NAME:-enterprise}"
THRESHOLD="${THRESHOLD:-0.62}"
TOP_K="${TOP_K:-3}"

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

node "${ROOT_DIR}/bin/wtc-semantic-layer.js" approve-mappings \
  --suggestions "${SUGGESTIONS_JSON}" \
  --model "${MODEL_JSON}" \
  --assets "${ASSETS_JSON}" \
  --output "${GRAPH_JSON}"

printf 'Pipeline outputs:\n'
printf '  %s\n' "${MODEL_JSON}" "${SUGGESTIONS_JSON}" "${GRAPH_JSON}"
