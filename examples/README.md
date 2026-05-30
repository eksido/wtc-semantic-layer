# Examples

These examples are organized by how a production consumer would use the package.
They do not ship business metadata. Set the documented environment variables to point at your own governed JSON files.

## Layout

```text
cli/       Command-line workflows for batch jobs and steward review
http/      API client workflows for a running service
node/      Programmatic package usage from Node.js
ops/       Operational checks and package inspection
frontend/  Browser console for interactive workflows
```

## Required Metadata Inputs

Most workflow examples use these environment variables:

```bash
export GLOSSARY_JSON=/secure/path/glossary.json
export METRICS_JSON=/secure/path/metrics.json
export ASSETS_JSON=/secure/path/assets.json
```

Optional output location:

```bash
export OUTPUT_DIR=/secure/path/semantic-layer-output
```

## Run A Local API

```bash
npm run dev:api
```

## Useful Examples

Run an operational health check:

```bash
node examples/ops/health-check.mjs
```

Run the full pipeline through the Node API:

```bash
GLOSSARY_JSON=/secure/path/glossary.json \
METRICS_JSON=/secure/path/metrics.json \
ASSETS_JSON=/secure/path/assets.json \
OUTPUT_DIR=/secure/path/output \
node examples/node/full-pipeline.mjs
```

Run the full pipeline through the CLI:

```bash
GLOSSARY_JSON=/secure/path/glossary.json \
METRICS_JSON=/secure/path/metrics.json \
ASSETS_JSON=/secure/path/assets.json \
OUTPUT_DIR=/secure/path/output \
./examples/cli/full-pipeline.sh
```

Run the full pipeline against the HTTP API:

```bash
API_BASE=http://localhost:8088 \
GLOSSARY_JSON=/secure/path/glossary.json \
METRICS_JSON=/secure/path/metrics.json \
ASSETS_JSON=/secure/path/assets.json \
OUTPUT_DIR=/secure/path/output \
node examples/http/full-pipeline.mjs
```

