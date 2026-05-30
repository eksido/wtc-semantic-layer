#!/usr/bin/env bash
set -euo pipefail

API_BASE="${API_BASE:-http://localhost:8088}"

curl -fsS "${API_BASE}/health"
printf '\n'
