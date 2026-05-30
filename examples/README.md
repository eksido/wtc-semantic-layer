# Usage Examples

These examples are executable usage scripts for real metadata inputs. They do not ship business datasets. Scripts that need metadata files read paths from environment variables.

Run from the repository root unless noted otherwise:

```bash
./examples/01_health_check.sh
```

## Scripts

- `01_health_check.sh` checks the running API.
- `02_cli_version_and_help.sh` checks the local CLI surface.
- `03_generate_model_from_files.sh` generates a semantic model from JSON files.
- `04_suggest_mappings_from_files.sh` generates mapping suggestions from a model and asset file.
- `05_approve_mappings_from_files.sh` promotes accepted suggestions into a graph.
- `06_generate_model_via_api.sh` calls the model generation API with JSON files.
- `07_suggest_mappings_via_api.sh` calls the mapping API with JSON files.
- `08_approve_mappings_via_api.sh` calls the approval API with JSON files.
- `09_file_pipeline.sh` runs generate, suggest, and approve as one file-based pipeline.
- `10_inspect_npm_package.sh` inspects the npm package contents before publish.

The `frontend/` folder contains a static browser console for running the same workflows against a live API.

## Required Input Variables

File-based model generation:

```bash
GLOSSARY_JSON=/secure/path/glossary.json \
METRICS_JSON=/secure/path/metrics.json \
ASSETS_JSON=/secure/path/assets.json \
OUTPUT_JSON=/secure/path/semantic-model.json \
./examples/03_generate_model_from_files.sh
```

Mapping suggestions:

```bash
MODEL_JSON=/secure/path/semantic-model.json \
ASSETS_JSON=/secure/path/assets.json \
OUTPUT_JSON=/secure/path/mapping-suggestions.json \
./examples/04_suggest_mappings_from_files.sh
```

Approval:

```bash
SUGGESTIONS_JSON=/secure/path/mapping-suggestions.json \
MODEL_JSON=/secure/path/semantic-model.json \
ASSETS_JSON=/secure/path/assets.json \
OUTPUT_JSON=/secure/path/metadata-graph.json \
./examples/05_approve_mappings_from_files.sh
```
