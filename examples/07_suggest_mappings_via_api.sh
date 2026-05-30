#!/usr/bin/env bash
set -euo pipefail

: "${MODEL_JSON:?Set MODEL_JSON to a semantic model JSON file}"
: "${ASSETS_JSON:?Set ASSETS_JSON to a physical metadata JSON file}"

API_BASE="${API_BASE:-http://localhost:8088}"
THRESHOLD="${THRESHOLD:-0.62}"
TOP_K="${TOP_K:-3}"

python3 - "${API_BASE}" "${MODEL_JSON}" "${ASSETS_JSON}" "${THRESHOLD}" "${TOP_K}" "${OUTPUT_JSON:-}" <<'PY'
import json
import sys
import urllib.request

api_base, model_path, assets_path, threshold, top_k, output_path = sys.argv[1:]

def load(path):
    with open(path, "r", encoding="utf-8") as handle:
        return json.load(handle)

payload = {
    "semantic_model": load(model_path),
    "assets": load(assets_path),
    "threshold": float(threshold),
    "top_k": int(top_k),
}
request = urllib.request.Request(
    f"{api_base.rstrip('/')}/v1/mappings/suggest",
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
