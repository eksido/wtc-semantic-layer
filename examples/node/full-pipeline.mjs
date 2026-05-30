#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { approveMappings, generateModel, suggestMappings } from "@wetakecontrol/semantic-layer";

const required = ["GLOSSARY_JSON", "METRICS_JSON", "ASSETS_JSON"];
for (const name of required) {
  if (!process.env[name]) {
    throw new Error(`Set ${name} to a governed metadata JSON file`);
  }
}

const outputDir = process.env.OUTPUT_DIR || "semantic-layer-output";
const modelName = process.env.MODEL_NAME || "enterprise";
const threshold = Number(process.env.THRESHOLD || 0.62);
const topK = Number(process.env.TOP_K || 3);
const autoAcceptThreshold = process.env.AUTO_ACCEPT_THRESHOLD === undefined
  ? undefined
  : Number(process.env.AUTO_ACCEPT_THRESHOLD);

async function readJson(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

async function writeJson(path, payload) {
  await writeFile(path, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
}

await mkdir(outputDir, { recursive: true });

const glossary = await readJson(process.env.GLOSSARY_JSON);
const metrics = await readJson(process.env.METRICS_JSON);
const assets = await readJson(process.env.ASSETS_JSON);

const model = generateModel(glossary, metrics, assets, { modelName });
const suggestions = suggestMappings(model, assets, { threshold, topK });
const graph = approveMappings(suggestions, {
  semanticModel: model,
  assetPayload: assets,
  autoAcceptThreshold
});

await writeJson(join(outputDir, "semantic-model.json"), model);
await writeJson(join(outputDir, "mapping-suggestions.json"), suggestions);
await writeJson(join(outputDir, "metadata-graph.json"), graph);

console.log(JSON.stringify({
  outputDir,
  sourceCounts: model.lineage.source_counts,
  suggestions: suggestions.summary.suggestions,
  approvedEdges: graph.summary.approved_edges
}, null, 2));
