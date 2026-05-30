export class InputValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "InputValidationError";
  }
}

export function utcNow() {
  return new Date().toISOString().replace(/\.\d{3}Z$/u, "Z");
}

export function stableId(...parts) {
  return parts
    .filter((part) => String(part ?? "").trim())
    .map((part) => String(part).trim().replace(/\s+/gu, "_"))
    .join("/");
}

function ensureList(value) {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

function readCollection(payload, key, label) {
  const items = Array.isArray(payload) ? payload : payload?.[key] ?? [];
  if (!Array.isArray(items)) {
    throw new InputValidationError(`${label}.${key} must be a list`);
  }
  return items.map((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new InputValidationError(`${label}.${key}[${index}] must be an object`);
    }
    return { ...item };
  });
}

function requireFields(item, fields, label) {
  const missing = fields.filter((field) => !item[field]);
  if (missing.length) {
    throw new InputValidationError(`${label} missing required field(s): ${missing.join(", ")}`);
  }
}

export function canonicalTerms(payload) {
  return readCollection(payload, "terms", "glossary").map((term, index) => {
    requireFields(term, ["name"], `glossary.terms[${index}]`);
    const classifications = [...ensureList(term.classifications), ...ensureList(term.classification)]
      .filter(Boolean)
      .map(String);
    return {
      ...term,
      id: term.id || stableId("term", term.name),
      name: String(term.name).trim(),
      description: String(term.description || "").trim(),
      classifications: [...new Set(classifications)].sort(),
      tags: ensureList(term.tags).filter(Boolean).map(String)
    };
  });
}

export function canonicalMetrics(payload) {
  return readCollection(payload, "metrics", "metrics").map((metric, index) => {
    requireFields(metric, ["name"], `metrics.metrics[${index}]`);
    return {
      ...metric,
      id: metric.id || stableId("metric", metric.name),
      name: String(metric.name).trim(),
      definition: String(metric.definition || "").trim(),
      formula: String(metric.formula || "").trim(),
      related_terms: ensureList(metric.related_terms).filter(Boolean).map(String)
    };
  });
}

export function canonicalAssets(payload) {
  return readCollection(payload, "assets", "assets").map((asset, assetIndex) => {
    const tableName = asset.table || asset.name;
    requireFields({ table: tableName }, ["table"], `assets.assets[${assetIndex}]`);
    if (asset.columns != null && !Array.isArray(asset.columns)) {
      throw new InputValidationError(`assets.assets[${assetIndex}].columns must be a list`);
    }
    const assetId = asset.id || stableId("asset", asset.database, asset.schema, tableName);
    const classifications = [...ensureList(asset.classifications), ...ensureList(asset.classification)]
      .filter(Boolean)
      .map(String);
    return {
      ...asset,
      id: assetId,
      name: String(asset.name || tableName).trim(),
      table: String(tableName).trim(),
      database: String(asset.database || "").trim(),
      schema: String(asset.schema || "").trim(),
      description: String(asset.description || "").trim(),
      classifications: [...new Set(classifications)].sort(),
      columns: (asset.columns || []).map((column, columnIndex) => {
        if (!column || typeof column !== "object" || Array.isArray(column)) {
          throw new InputValidationError(
            `assets.assets[${assetIndex}].columns[${columnIndex}] must be an object`
          );
        }
        requireFields(column, ["name"], `assets.assets[${assetIndex}].columns[${columnIndex}]`);
        const columnClassifications = [
          ...ensureList(column.classifications),
          ...ensureList(column.classification)
        ].filter(Boolean).map(String);
        return {
          ...column,
          id: column.id || stableId(assetId, "column", column.name),
          name: String(column.name).trim(),
          data_type: String(column.data_type || column.type || "").trim(),
          description: String(column.description || "").trim(),
          classifications: [...new Set(columnClassifications)].sort()
        };
      })
    };
  });
}
