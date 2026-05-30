import {
  approveMappings,
  generateModel,
  type MappingSuggestions,
  type SemanticModel,
  suggestMappings
} from "./semantic-layer.js";
import { loadJsonFile, writeJsonFile } from "./io.js";
import { serve } from "./server.js";

const VERSION = "1.0.0";

type ParsedArgs = Record<string, string | boolean | string[]> & { _: string[] };
type ServeOptions = Parameters<typeof serve>[0];

interface MainDependencies {
  serve?: (options: ServeOptions) => Promise<unknown>;
  keepAlive?: boolean;
}

function usage(): string {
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

function parseArgs(args: string[]): ParsedArgs {
  const parsed: ParsedArgs = { _: [] };
  for (let index = 0; index < args.length; index += 1) {
    const value = args[index];
    if (!value.startsWith("--")) {
      parsed._.push(value);
      continue;
    }
    const key = value.slice(2);
    const next = args[index + 1];
    if (next === null || next === undefined || next.startsWith("--")) {
      parsed[key] = true;
    } else {
      parsed[key] = next;
      index += 1;
    }
  }
  return parsed;
}

function optionalString(parsed: ParsedArgs, name: string): string | undefined {
  const value = parsed[name];
  return typeof value === "string" ? value : undefined;
}

function requireArg(parsed: ParsedArgs, name: string): string {
  const value = optionalString(parsed, name);
  if (!value) throw new Error(`Missing required option --${name}`);
  return value;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function main(argv: string[], dependencies: MainDependencies = {}): Promise<number> {
  const runServer = dependencies.serve || serve;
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
        { modelName: optionalString(parsed, "model-name") || "enterprise" }
      );
      await writeJsonFile(requireArg(parsed, "output"), payload);
      return 0;
    }
    if (command === "suggest-mappings") {
      const threshold = optionalString(parsed, "threshold");
      const topK = optionalString(parsed, "top-k");
      const payload = suggestMappings(
        await loadJsonFile(requireArg(parsed, "model")) as Partial<SemanticModel>,
        await loadJsonFile(requireArg(parsed, "assets")),
        {
          threshold: threshold === undefined ? 0.62 : Number(threshold),
          topK: topK === undefined ? 3 : Number(topK)
        }
      );
      await writeJsonFile(requireArg(parsed, "output"), payload);
      return 0;
    }
    if (command === "approve-mappings") {
      const autoAcceptThreshold = optionalString(parsed, "auto-accept-threshold");
      const model = optionalString(parsed, "model");
      const assets = optionalString(parsed, "assets");
      const payload = approveMappings(await loadJsonFile(requireArg(parsed, "suggestions")) as Partial<MappingSuggestions>, {
        semanticModel: model ? await loadJsonFile(model) as Partial<SemanticModel> : undefined,
        assetPayload: assets ? await loadJsonFile(assets) : undefined,
        autoAcceptThreshold: autoAcceptThreshold === undefined ? undefined : Number(autoAcceptThreshold)
      });
      await writeJsonFile(requireArg(parsed, "output"), payload);
      return 0;
    }
    if (command === "serve") {
      await runServer({
        host: optionalString(parsed, "host") || "127.0.0.1",
        port: optionalString(parsed, "port") || 8088,
        stateDir: optionalString(parsed, "state-dir") || ""
      });
      if (dependencies.keepAlive === false) return 0;
      return 0;
    }
    throw new Error(`Unknown command: ${command}`);
  } catch (error) {
    console.error(errorMessage(error));
    return 1;
  }
}
