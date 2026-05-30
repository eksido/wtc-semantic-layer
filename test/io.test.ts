import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { loadJsonFile, writeJsonFile } from "../src/io.js";

describe("io", () => {
  let directory;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "wtc-semantic-layer-"));
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  test("loads and writes JSON atomically", async () => {
    const destination = join(directory, "nested", "payload.json");

    await writeJsonFile(destination, { ok: true });

    expect(JSON.parse(await readFile(destination, "utf8"))).toEqual({ ok: true });
    await expect(loadJsonFile(destination)).resolves.toEqual({ ok: true });
  });

  test("reports missing and invalid JSON files", async () => {
    await expect(loadJsonFile(join(directory, "missing.json"))).rejects.toThrow("File not found");

    const invalid = join(directory, "invalid.json");
    await writeFile(invalid, "{", "utf8");
    await expect(loadJsonFile(invalid)).rejects.toThrow("Invalid JSON");

    await expect(loadJsonFile(directory)).rejects.toThrow();
  });
});
