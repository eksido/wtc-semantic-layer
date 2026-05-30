export type JsonObject = Record<string, unknown>;

export interface CanonicalTerm extends JsonObject {
  id: string;
  name: string;
  description: string;
  classifications: string[];
  tags: string[];
}

export interface CanonicalMetric extends JsonObject {
  id: string;
  name: string;
  definition: string;
  formula: string;
  related_terms: string[];
}

export interface CanonicalColumn extends JsonObject {
  id: string;
  name: string;
  data_type: string;
  description: string;
  classifications: string[];
}

export interface CanonicalAsset extends JsonObject {
  id: string;
  name: string;
  table: string;
  database: string;
  schema: string;
  description: string;
  classifications: string[];
  columns: CanonicalColumn[];
}

export class InputValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InputValidationError";
  }
}

export function utcNow(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/u, "Z");
}

export function stableId(...parts: unknown[]): string {
  return parts
    .filter((part) => String(part ?? "").trim())
    .map((part) => String(part).trim().replace(/\s+/gu, "_"))
    .join("/");
}

function asObject(value: unknown, label: string): JsonObject {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new InputValidationError(`${label} must be an object`);
  }
  return { ...(value as JsonObject) };
}

function ensureList(value: unknown): unknown[] {
  if (value === null || value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

function readCollection(payload: unknown, key: string, label: string): JsonObject[] {
  const source = Array.isArray(payload) ? payload : asObject(payload ?? {}, label)[key] ?? [];
  if (!Array.isArray(source)) {
    throw new InputValidationError(`${label}.${key} must be a list`);
  }
  return source.map((item, index) => asObject(item, `${label}.${key}[${index}]`));
}

function requireFields(item: JsonObject, fields: string[], label: string): void {
  const missing = fields.filter((field) => !item[field]);
  if (missing.length) {
    throw new InputValidationError(`${label} missing required field(s): ${missing.join(", ")}`);
  }
}

function strings(value: unknown): string[] {
  return ensureList(value).filter(Boolean).map(String);
}

export function canonicalTerms(payload: unknown): CanonicalTerm[] {
  return readCollection(payload, "terms", "glossary").map((term, index) => {
    requireFields(term, ["name"], `glossary.terms[${index}]`);
    const classifications = [...strings(term.classifications), ...strings(term.classification)];
    return {
      ...term,
      id: String(term.id || stableId("term", term.name)),
      name: String(term.name).trim(),
      description: String(term.description || "").trim(),
      classifications: [...new Set(classifications)].sort(),
      tags: strings(term.tags)
    };
  });
}

export function canonicalMetrics(payload: unknown): CanonicalMetric[] {
  return readCollection(payload, "metrics", "metrics").map((metric, index) => {
    requireFields(metric, ["name"], `metrics.metrics[${index}]`);
    return {
      ...metric,
      id: String(metric.id || stableId("metric", metric.name)),
      name: String(metric.name).trim(),
      definition: String(metric.definition || "").trim(),
      formula: String(metric.formula || "").trim(),
      related_terms: strings(metric.related_terms)
    };
  });
}

export function canonicalAssets(payload: unknown): CanonicalAsset[] {
  return readCollection(payload, "assets", "assets").map((asset, assetIndex) => {
    const tableName = asset.table || asset.name;
    requireFields({ table: tableName }, ["table"], `assets.assets[${assetIndex}]`);
    if (asset.columns !== null && asset.columns !== undefined && !Array.isArray(asset.columns)) {
      throw new InputValidationError(`assets.assets[${assetIndex}].columns must be a list`);
    }
    const assetId = String(asset.id || stableId("asset", asset.database, asset.schema, tableName));
    const classifications = [...strings(asset.classifications), ...strings(asset.classification)];
    const columns = ensureList(asset.columns).map((rawColumn, columnIndex): CanonicalColumn => {
      const column = asObject(rawColumn, `assets.assets[${assetIndex}].columns[${columnIndex}]`);
      requireFields(column, ["name"], `assets.assets[${assetIndex}].columns[${columnIndex}]`);
      const columnClassifications = [...strings(column.classifications), ...strings(column.classification)];
      return {
        ...column,
        id: String(column.id || stableId(assetId, "column", column.name)),
        name: String(column.name).trim(),
        data_type: String(column.data_type || column.type || "").trim(),
        description: String(column.description || "").trim(),
        classifications: [...new Set(columnClassifications)].sort()
      };
    });
    return {
      ...asset,
      id: assetId,
      name: String(asset.name || tableName).trim(),
      table: String(tableName).trim(),
      database: String(asset.database || "").trim(),
      schema: String(asset.schema || "").trim(),
      description: String(asset.description || "").trim(),
      classifications: [...new Set(classifications)].sort(),
      columns
    };
  });
}
