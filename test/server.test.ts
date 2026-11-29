import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import type { AddressInfo } from "node:net";
import { jest } from "@jest/globals";
import { createSemanticLayerServer, serve } from "../src/server.js";
import type { MetadataGraph, MappingSuggestions, SemanticModel, ServerOptions } from "../src/index.js";
import { assets, glossary, metrics } from "./fixtures.js";

async function startServer(options: ServerOptions = {}) {
  const server = createSemanticLayerServer(options);
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  const { port } = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve()))
  };
}

async function requestJson<TPayload = Record<string, unknown>>(
  baseUrl: string,
  path: string,
  options: RequestInit = {}
): Promise<{ response: Response; payload: TPayload }> {
  const response = await fetch(`${baseUrl}${path}`, {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options
  });
  const payload = await response.json() as TPayload;
  return { response, payload };
}

describe("server", () => {
  let directory;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "wtc-semantic-layer-server-"));
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  test("serves health, CORS preflight, and not found responses", async () => {
    const server = await startServer();
    try {
      await expect(requestJson(server.baseUrl, "/health")).resolves.toEqual({
        response: expect.objectContaining({ status: 200 }),
        payload: { status: "ok", version: "1.0.1" }
      });

      const optionsResponse = await fetch(`${server.baseUrl}/v1/models/generate`, { method: "OPTIONS" });
      expect(optionsResponse.status).toBe(204);
      expect(optionsResponse.headers.get("access-control-allow-origin")).toBe("*");

      expect((await requestJson(server.baseUrl, "/missing")).response.status).toBe(404);
      expect((await requestJson(server.baseUrl, "/missing", {
        method: "POST",
        body: JSON.stringify({})
      })).response.status).toBe(404);
    } finally {
      await server.close();
    }
  });

  test("runs generate, suggest, and approve API endpoints with persistence", async () => {
    const server = await startServer({ stateDir: directory });
    try {
      const generated = await requestJson<SemanticModel>(server.baseUrl, "/v1/models/generate", {
        method: "POST",
        body: JSON.stringify({
          model_name: "regulated",
          glossary,
          metrics,
          assets
        })
      });
      expect(generated.response.status).toBe(200);
      expect(generated.payload.entities).toHaveLength(1);

      const suggested = await requestJson<MappingSuggestions>(server.baseUrl, "/v1/mappings/suggest", {
        method: "POST",
        body: JSON.stringify({
          semantic_model: generated.payload,
          assets,
          threshold: 0.5,
          top_k: 1
        })
      });
      expect(suggested.payload.summary.suggestions).toBe(2);

      const approved = await requestJson<MetadataGraph>(server.baseUrl, "/v1/mappings/approve", {
        method: "POST",
        body: JSON.stringify({
          suggestions: suggested.payload,
          semantic_model: generated.payload,
          assets,
          auto_accept_threshold: 0.5
        })
      });
      expect(approved.payload.summary.approved_edges).toBe(2);

      expect(JSON.parse(await readFile(join(directory, "semantic-model.json"), "utf8")).entities).toHaveLength(1);
      expect(JSON.parse(await readFile(join(directory, "mapping-suggestions.json"), "utf8")).summary.suggestions).toBe(2);
      expect(JSON.parse(await readFile(join(directory, "metadata-graph.json"), "utf8")).summary.approved_edges).toBe(2);
    } finally {
      await server.close();
    }
  });

  test("supports empty request bodies and disabled persistence", async () => {
    const server = await startServer();
    try {
      const generated = await requestJson<SemanticModel>(server.baseUrl, "/v1/models/generate", { method: "POST" });
      expect(generated.response.status).toBe(200);
      expect(generated.payload.lineage.source_counts.physical_assets).toBe(0);

      const generatedFromPrimitiveBody = await requestJson<SemanticModel>(server.baseUrl, "/v1/models/generate", {
        method: "POST",
        body: "null"
      });
      expect(generatedFromPrimitiveBody.response.status).toBe(200);
      expect(generatedFromPrimitiveBody.payload.entities).toEqual([]);

      const suggested = await requestJson<MappingSuggestions>(server.baseUrl, "/v1/mappings/suggest", { method: "POST" });
      expect(suggested.response.status).toBe(200);
      expect(suggested.payload.summary.suggestions).toBe(0);

      const approved = await requestJson<MetadataGraph>(server.baseUrl, "/v1/mappings/approve", { method: "POST" });
      expect(approved.response.status).toBe(200);
      expect(approved.payload.summary.approved_edges).toBe(0);
    } finally {
      await server.close();
    }
  });

  test("returns validation, JSON parsing, and persistence errors", async () => {
    const invalidStatePath = join(directory, "state-file");
    await writeFile(invalidStatePath, "not a directory", "utf8");
    const server = await startServer({ stateDir: invalidStatePath });
    try {
      const invalidJson = await fetch(`${server.baseUrl}/v1/models/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{"
      });
      expect(invalidJson.status).toBe(400);

      const validation = await requestJson<{ error: string }>(server.baseUrl, "/v1/models/generate", {
        method: "POST",
        body: JSON.stringify({ assets: { assets: [{ columns: [] }] } })
      });
      expect(validation.response.status).toBe(400);
      expect(validation.payload.error).toContain("missing required field");

      const persistence = await requestJson(server.baseUrl, "/v1/models/generate", {
        method: "POST",
        body: JSON.stringify({ glossary: { terms: [] }, metrics: { metrics: [] }, assets: { assets: [] } })
      });
      expect(persistence.response.status).toBe(500);
    } finally {
      await server.close();
    }
  });

  test("serve starts and returns a closeable server", async () => {
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    const server = await serve({ host: "127.0.0.1", port: 0 });
    try {
      expect((server.address() as AddressInfo).port).toBeGreaterThan(0);
      expect(errorSpy.mock.calls.at(-1)[0]).toContain("WTC Semantic Layer API listening");
    } finally {
      await new Promise((resolve) => server.close(resolve));
      errorSpy.mockRestore();
    }
  });
});
