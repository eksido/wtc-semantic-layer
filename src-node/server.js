import { createServer } from "node:http";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { approveMappings, generateModel, suggestMappings } from "./semantic-layer.js";
import { writeJsonFile } from "./io.js";

const VERSION = "1.0.0";

function sendJson(response, statusCode, payload) {
  const body = `${JSON.stringify(payload, null, 2)}\n`;
  response.writeHead(statusCode, {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(body),
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  });
  response.end(body);
}

async function readJson(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

async function persist(stateDir, name, payload) {
  if (!stateDir) return;
  await mkdir(stateDir, { recursive: true });
  await writeJsonFile(join(stateDir, name), payload);
}

export function createSemanticLayerServer(options = {}) {
  const stateDir = options.stateDir || "";
  return createServer(async (request, response) => {
    try {
      if (request.method === "OPTIONS") {
        sendJson(response, 204, {});
        return;
      }
      if (request.method === "GET" && request.url === "/health") {
        sendJson(response, 200, { status: "ok", version: VERSION });
        return;
      }
      if (request.method !== "POST") {
        sendJson(response, 404, { error: "not_found" });
        return;
      }
      const body = await readJson(request);
      if (request.url === "/v1/models/generate") {
        const payload = generateModel(body.glossary || {}, body.metrics || {}, body.assets || {}, {
          modelName: body.model_name || "enterprise"
        });
        await persist(stateDir, "semantic-model.json", payload);
        sendJson(response, 200, payload);
        return;
      }
      if (request.url === "/v1/mappings/suggest") {
        const payload = suggestMappings(body.semantic_model || {}, body.assets || {}, {
          threshold: body.threshold ?? 0.62,
          topK: body.top_k ?? 3
        });
        await persist(stateDir, "mapping-suggestions.json", payload);
        sendJson(response, 200, payload);
        return;
      }
      if (request.url === "/v1/mappings/approve") {
        const payload = approveMappings(body.suggestions || {}, {
          semanticModel: body.semantic_model,
          assetPayload: body.assets,
          autoAcceptThreshold: body.auto_accept_threshold
        });
        await persist(stateDir, "metadata-graph.json", payload);
        sendJson(response, 200, payload);
        return;
      }
      sendJson(response, 404, { error: "not_found" });
    } catch (error) {
      const statusCode = error instanceof SyntaxError ? 400 : 500;
      sendJson(response, statusCode, { error: error.message || "internal_server_error" });
    }
  });
}

export async function serve(options = {}) {
  const host = options.host || "127.0.0.1";
  const port = Number(options.port || 8088);
  const server = createSemanticLayerServer(options);
  await new Promise((resolve) => server.listen(port, host, resolve));
  console.error(`WTC Semantic Layer API listening on http://${host}:${port}`);
  return server;
}
