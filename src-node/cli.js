import { approveMappings, generateModel, suggestMappings } from "./semantic-layer.js";
import { loadJsonFile, writeJsonFile } from "./io.js";
import { serve } from "./server.js";

const VERSION = "1.0.0";

function usage() {
  return `wtc-semantic-layer ${VERSION}

Usage:
  wtc-semantic-layer generate-model --glossary <file> --metrics <file> --assets <file> --output <file> [--model-name <name>]
  wtc-semantic-layer suggest-mappings --model <file> --assets <file> --output <file> [--threshold <number>] [--top-k <number>]
  wtc-semantic-layer approve-mappings --suggestions <file> --output <file> [--model <file>] [--assets <file>] [--auto-accept-threshold <number>]
  wtc-semantic-layer serve [--host <host>] [--port <port>] [--state-dir <dir>]

Options:
  --version  Print package version
  --help     Print this help
`;
}

function parseArgs(args) {
  const parsed = { _: [] };
  for (let index = 0; index < args.length; index += 1) {
    const value = args[index];
    if (!value.startsWith("--")) {
      parsed._.push(value);
      continue;
    }
    const key = value.slice(2);
    const next = args[index + 1];
    if (next == null || next.startsWith("--")) {
      parsed[key] = true;
    } else {
      parsed[key] = next;
      index += 1;
    }
  }
  return parsed;
}

function requireArg(parsed, name) {
  if (!parsed[name]) throw new Error(`Missing required option --${name}`);
  return parsed[name];
}

export async function main(argv) {
  const parsed = parseArgs(argv);
  const command = parsed._[0];
  try {
    if (parsed.version) {
      console.log(`wtc-semantic-layer ${VERSION}`);
      return 0;
    }
    if (parsed.help || !command) {
      console.log(usage());
      return 0;
    }
    if (command === "generate-model") {
      const payload = generateModel(
        await loadJsonFile(requireArg(parsed, "glossary")),
        await loadJsonFile(requireArg(parsed, "metrics")),
        await loadJsonFile(requireArg(parsed, "assets")),
        { modelName: parsed["model-name"] || "enterprise" }
      );
      await writeJsonFile(requireArg(parsed, "output"), payload);
      return 0;
    }
    if (command === "suggest-mappings") {
      const payload = suggestMappings(
        await loadJsonFile(requireArg(parsed, "model")),
        await loadJsonFile(requireArg(parsed, "assets")),
        {
          threshold: parsed.threshold == null ? 0.62 : Number(parsed.threshold),
          topK: parsed["top-k"] == null ? 3 : Number(parsed["top-k"])
        }
      );
      await writeJsonFile(requireArg(parsed, "output"), payload);
      return 0;
    }
    if (command === "approve-mappings") {
      const payload = approveMappings(await loadJsonFile(requireArg(parsed, "suggestions")), {
        semanticModel: parsed.model ? await loadJsonFile(parsed.model) : undefined,
        assetPayload: parsed.assets ? await loadJsonFile(parsed.assets) : undefined,
        autoAcceptThreshold: parsed["auto-accept-threshold"] == null
          ? undefined
          : Number(parsed["auto-accept-threshold"])
      });
      await writeJsonFile(requireArg(parsed, "output"), payload);
      return 0;
    }
    if (command === "serve") {
      await serve({
        host: parsed.host || "127.0.0.1",
        port: parsed.port || 8088,
        stateDir: parsed["state-dir"] || ""
      });
      return await new Promise(() => {});
    }
    throw new Error(`Unknown command: ${command}`);
  } catch (error) {
    console.error(error.message);
    return 1;
  }
}
