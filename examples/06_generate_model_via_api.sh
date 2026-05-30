#!/usr/bin/env bash
set -euo pipefail

: "${GLOSSARY_JSON:?Set GLOSSARY_JSON to a glossary JSON file}"
: "${METRICS_JSON:?Set METRICS_JSON to a metric catalog JSON file}"
: "${ASSETS_JSON:?Set ASSETS_JSON to a physical metadata JSON file}"

API_BASE="${API_BASE:-http://localhost:8088}"
MODEL_NAME="${MODEL_NAME:-enterprise}"

python3 - "${API_BASE}" "${MODEL_NAME}" "${GLOSSARY_JSON}" "${METRICS_JSON}" "${ASSETS_JSON}" "${OUTPUT_JSON:-}" <<'PY'
import json
import sys
import urllib.request

api_base, model_name, glossary_path, metrics_path, assets_path, output_path = sys.argv[1:]

def load(path):
    with open(path, "r", encoding="utf-8") as handle:
        return json.load(handle)

payload = {
    "model_name": model_name,
    "glossary": load(glossary_path),
    "metrics": load(metrics_path),
    "assets": load(assets_path),
}
request = urllib.request.Request(
    f"{api_base.rstrip('/')}/v1/models/generate",
    data=json.dumps(payload).encode("utf-8"),
    headers={"Content-Type": "application/json"},
    method="POST",
)
with urllib.request.urlopen(request, timeout=30) as response:
    result = json.loads(response.read().decode("utf-8"))

if output_path:
    with open(output_path, "w", encoding="utf-8") as handle:
        json.dump(result, handle, indent=2, sort_keys=True)
        handle.write("\n")
else:
    print(json.dumps(result, indent=2, sort_keys=True))
PY
