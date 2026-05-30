import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { approveMappings, generateModel, suggestMappings } from "./semantic-layer.js";
import { writeJsonFile } from "./io.js";
import { InputValidationError, type JsonObject } from "./models.js";

const VERSION = "1.0.0";

export interface ServerOptions {
  host?: string;
  port?: number | string;
  stateDir?: string;
}

function sendJson(response: ServerResponse, statusCode: number, payload: unknown): void {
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

async function readJson(request: IncomingMessage): Promise<JsonObject> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.from(chunk as Buffer));
  if (!chunks.length) return {};
  const payload = JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  return payload && typeof payload === "object" && !Array.isArray(payload) ? payload as JsonObject : {};
}

async function persist(stateDir: string, name: string, payload: unknown): Promise<void> {
  if (!stateDir) return;
  await mkdir(stateDir, { recursive: true });
  await writeJsonFile(join(stateDir, name), payload);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "internal_server_error";
}

export function createSemanticLayerServer(options: ServerOptions = {}): Server {
  const stateDir = options.stateDir || "";
  const handleRequest = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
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
          modelName: String(body.model_name || "enterprise")
        });
        await persist(stateDir, "semantic-model.json", payload);
        sendJson(response, 200, payload);
        return;
      }
      if (request.url === "/v1/mappings/suggest") {
        const payload = suggestMappings(body.semantic_model || {}, body.assets || {}, {
          threshold: body.threshold === undefined ? 0.62 : Number(body.threshold),
          topK: body.top_k === undefined ? 3 : Number(body.top_k)
        });
        await persist(stateDir, "mapping-suggestions.json", payload);
        sendJson(response, 200, payload);
        return;
      }
      if (request.url === "/v1/mappings/approve") {
        const payload = approveMappings(body.suggestions || {}, {
          semanticModel: body.semantic_model as never,
          assetPayload: body.assets,
          autoAcceptThreshold: body.auto_accept_threshold === undefined ? undefined : Number(body.auto_accept_threshold)
        });
        await persist(stateDir, "metadata-graph.json", payload);
        sendJson(response, 200, payload);
        return;
      }
      sendJson(response, 404, { error: "not_found" });
    } catch (error) {
      const statusCode = error instanceof SyntaxError || error instanceof InputValidationError ? 400 : 500;
      sendJson(response, statusCode, { error: errorMessage(error) });
    }
  };
  return createServer((request, response) => {
    void handleRequest(request, response);
  });
}

export async function serve(options: ServerOptions = {}): Promise<Server> {
  const resolvedOptions = { host: "127.0.0.1", port: 8088, ...options };
  const server = createSemanticLayerServer(resolvedOptions);
  const port = Number(resolvedOptions.port);
  const host = resolvedOptions.host;
  await new Promise<void>((resolve) => {
    server.listen(port, host, resolve);
  });
  console.error(`WTC Semantic Layer API listening on http://${host}:${port}`);
  return server;
}
