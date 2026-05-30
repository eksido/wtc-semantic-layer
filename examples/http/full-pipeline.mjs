#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const required = ["GLOSSARY_JSON", "METRICS_JSON", "ASSETS_JSON"];
for (const name of required) {
  if (!process.env[name]) {
    throw new Error(`Set ${name} to a governed metadata JSON file`);
  }
}

const apiBase = process.env.API_BASE || "http://localhost:8088";
const outputDir = process.env.OUTPUT_DIR || "semantic-layer-output";
const modelName = process.env.MODEL_NAME || "enterprise";
const threshold = Number(process.env.THRESHOLD || 0.62);
const topK = Number(process.env.TOP_K || 3);

async function readJson(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

async function writeJson(path, payload) {
  await writeFile(path, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
}

async function postJson(path, payload) {
  const response = await fetch(`${apiBase}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || `HTTP ${response.status}`);
  }
  return result;
}

await mkdir(outputDir, { recursive: true });

const glossary = await readJson(process.env.GLOSSARY_JSON);
const metrics = await readJson(process.env.METRICS_JSON);
const assets = await readJson(process.env.ASSETS_JSON);

const model = await postJson("/v1/models/generate", {
  model_name: modelName,
  glossary,
  metrics,
  assets
});
const suggestions = await postJson("/v1/mappings/suggest", {
  semantic_model: model,
  assets,
  threshold,
  top_k: topK
});
const graph = await postJson("/v1/mappings/approve", {
  suggestions,
  semantic_model: model,
  assets,
  auto_accept_threshold: process.env.AUTO_ACCEPT_THRESHOLD === undefined
    ? undefined
    : Number(process.env.AUTO_ACCEPT_THRESHOLD)
});

await writeJson(join(outputDir, "semantic-model.json"), model);
await writeJson(join(outputDir, "mapping-suggestions.json"), suggestions);
await writeJson(join(outputDir, "metadata-graph.json"), graph);

console.log(JSON.stringify({
  apiBase,
  outputDir,
  suggestions: suggestions.summary.suggestions,
  approvedEdges: graph.summary.approved_edges
}, null, 2));
