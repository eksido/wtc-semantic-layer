#!/usr/bin/env node

import { readFile } from "node:fs/promises";
import { generateModel } from "@wetakecontrol/semantic-layer";

const required = ["GLOSSARY_JSON", "METRICS_JSON", "ASSETS_JSON"];
for (const name of required) {
  if (!process.env[name]) {
    throw new Error(`Set ${name} to a governed metadata JSON file`);
  }
}

async function readJson(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

const model = generateModel(
  await readJson(process.env.GLOSSARY_JSON),
  await readJson(process.env.METRICS_JSON),
  await readJson(process.env.ASSETS_JSON),
  { modelName: process.env.MODEL_NAME || "validation" }
);

console.log(JSON.stringify({
  status: "valid",
  sourceCounts: model.lineage.source_counts
}, null, 2));
