#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

: "${GLOSSARY_JSON:?Set GLOSSARY_JSON to a glossary JSON file}"
: "${METRICS_JSON:?Set METRICS_JSON to a metric catalog JSON file}"
: "${ASSETS_JSON:?Set ASSETS_JSON to a physical metadata JSON file}"
: "${OUTPUT_JSON:?Set OUTPUT_JSON to the destination semantic model JSON file}"

MODEL_NAME="${MODEL_NAME:-enterprise}"

node "${ROOT_DIR}/bin/wtc-semantic-layer.js" generate-model \
  --glossary "${GLOSSARY_JSON}" \
  --metrics "${METRICS_JSON}" \
  --assets "${ASSETS_JSON}" \
  --model-name "${MODEL_NAME}" \
  --output "${OUTPUT_JSON}"

printf 'Wrote semantic model: %s\n' "${OUTPUT_JSON}"
