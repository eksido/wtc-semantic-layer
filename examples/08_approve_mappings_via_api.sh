#!/usr/bin/env bash
set -euo pipefail

: "${SUGGESTIONS_JSON:?Set SUGGESTIONS_JSON to a mapping suggestions JSON file}"

API_BASE="${API_BASE:-http://localhost:8088}"

python3 - "${API_BASE}" "${SUGGESTIONS_JSON}" "${MODEL_JSON:-}" "${ASSETS_JSON:-}" "${AUTO_ACCEPT_THRESHOLD:-}" "${OUTPUT_JSON:-}" <<'PY'
import json
import sys
import urllib.request

api_base, suggestions_path, model_path, assets_path, threshold, output_path = sys.argv[1:]

def load(path):
    with open(path, "r", encoding="utf-8") as handle:
        return json.load(handle)

payload = {"suggestions": load(suggestions_path)}
if model_path:
    payload["semantic_model"] = load(model_path)
if assets_path:
    payload["assets"] = load(assets_path)
if threshold:
    payload["auto_accept_threshold"] = float(threshold)

request = urllib.request.Request(
    f"{api_base.rstrip('/')}/v1/mappings/approve",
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
