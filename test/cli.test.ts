import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { jest } from "@jest/globals";
import { main } from "../src/cli.js";
import type { ServerOptions } from "../src/index.js";
import { assets, glossary, metrics } from "./fixtures.js";

async function writeJson(path, payload) {
  await writeFile(path, `${JSON.stringify(payload)}\n`, "utf8");
}

describe("cli", () => {
  let directory;
  let logSpy;
  let errorSpy;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "wtc-semantic-layer-cli-"));
    logSpy = jest.spyOn(console, "log").mockImplementation(() => {});
    errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(async () => {
    logSpy.mockRestore();
    errorSpy.mockRestore();
    await rm(directory, { recursive: true, force: true });
  });

  test("prints version and help", async () => {
    await expect(main(["--version"])).resolves.toBe(0);
    expect(logSpy).toHaveBeenLastCalledWith("wtc-semantic-layer 1.0.0");

    await expect(main([])).resolves.toBe(0);
    expect(logSpy.mock.calls.at(-1)[0]).toContain("Usage:");

    await expect(main(["--help"])).resolves.toBe(0);
    expect(logSpy.mock.calls.at(-1)[0]).toContain("generate-model");
  });

  test("runs generate, suggest, and approve commands", async () => {
    const glossaryPath = join(directory, "glossary.json");
    const metricsPath = join(directory, "metrics.json");
    const assetsPath = join(directory, "assets.json");
    const modelPath = join(directory, "model.json");
    const suggestionsPath = join(directory, "suggestions.json");
    const graphPath = join(directory, "graph.json");

    await writeJson(glossaryPath, glossary);
    await writeJson(metricsPath, metrics);
    await writeJson(assetsPath, assets);

    await expect(main([
      "generate-model",
      "--glossary", glossaryPath,
      "--metrics", metricsPath,
      "--assets", assetsPath,
      "--output", modelPath
    ])).resolves.toBe(0);

    await expect(main([
      "suggest-mappings",
      "--model", modelPath,
      "--assets", assetsPath,
      "--output", suggestionsPath
    ])).resolves.toBe(0);

    const explicitSuggestionsPath = join(directory, "explicit-suggestions.json");
    await expect(main([
      "suggest-mappings",
      "--model", modelPath,
      "--assets", assetsPath,
      "--threshold", "0.5",
      "--top-k", "1",
      "--output", explicitSuggestionsPath
    ])).resolves.toBe(0);

    await expect(main([
      "approve-mappings",
      "--suggestions", suggestionsPath,
      "--model", modelPath,
      "--assets", assetsPath,
      "--auto-accept-threshold", "0.5",
      "--output", graphPath
    ])).resolves.toBe(0);

    expect(JSON.parse(await readFile(graphPath, "utf8")).summary.approved_edges).toBe(2);

    const manualGraphPath = join(directory, "manual-graph.json");
    await expect(main([
      "approve-mappings",
      "--suggestions", suggestionsPath,
      "--output", manualGraphPath
    ])).resolves.toBe(0);
    expect(JSON.parse(await readFile(manualGraphPath, "utf8")).summary.approved_edges).toBe(0);
  });

  test("runs serve command through injectable dependency", async () => {
    const fakeServe = jest.fn(async (_options?: ServerOptions) => ({}));

    await expect(main([
      "serve",
      "--host", "0.0.0.0",
      "--port", "9090",
      "--state-dir", "/tmp/state"
    ], { serve: fakeServe as (options?: ServerOptions) => Promise<unknown>, keepAlive: false })).resolves.toBe(0);

    expect(fakeServe).toHaveBeenCalledWith({
      host: "0.0.0.0",
      port: "9090",
      stateDir: "/tmp/state"
    });

    await expect(main(["serve"], { serve: fakeServe as (options?: ServerOptions) => Promise<unknown> })).resolves.toBe(0);
    expect(fakeServe.mock.calls.at(-1)[0]).toEqual({
      host: "127.0.0.1",
      port: 8088,
      stateDir: ""
    });
  });

  test("returns errors for bad commands and missing inputs", async () => {
    await expect(main(["unknown"])).resolves.toBe(1);
    expect(errorSpy.mock.calls.at(-1)[0]).toBe("Unknown command: unknown");

    await expect(main(["generate-model"])).resolves.toBe(1);
    expect(errorSpy.mock.calls.at(-1)[0]).toContain("Missing required option --glossary");

    await expect(main(["serve"], {
      serve: async () => {
        throw "server unavailable";
      }
    })).resolves.toBe(1);
    expect(errorSpy.mock.calls.at(-1)[0]).toBe("server unavailable");
  });
});
