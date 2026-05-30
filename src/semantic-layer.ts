import {
  type CanonicalAsset,
  type CanonicalColumn,
  type CanonicalMetric,
  type CanonicalTerm,
  canonicalAssets,
  canonicalMetrics,
  canonicalTerms,
  stableId,
  utcNow
} from "./models.js";
import {
  jaccard,
  overlapTerms,
  sequenceSimilarity,
  titleFromIdentifier,
  tokenSet,
  tokenize
} from "./normalizer.js";

export interface TermLink {
  term_id: string;
  term_name: string;
  confidence: number;
  evidence: string[];
}

export interface MetricLink {
  metric_id: string;
  metric_name: string;
  confidence: number;
  evidence: string[];
}

export interface SemanticAttribute {
  id: string;
  name: string;
  description: string;
  data_type: string;
  classifications: string[];
  physical_column_ref: string;
  business_terms: TermLink[];
  kpis: MetricLink[];
  confidence: number;
  evidence: string[];
}

export interface SemanticEntity {
  id: string;
  name: string;
  description: string;
  classifications: string[];
  owner: string;
  physical_asset_ref: string;
  business_terms: TermLink[];
  attributes: SemanticAttribute[];
}

export interface SemanticModel {
  model: {
    id: string;
    name: string;
    version: string;
    generated_at: string;
  };
  entities: SemanticEntity[];
  kpis: CanonicalMetric[];
  lineage: {
    source_counts: {
      business_terms: number;
      metrics: number;
      physical_assets: number;
      physical_columns: number;
    };
  };
}

export interface MappingSuggestion {
  id: string;
  physical_asset_ref: string;
  physical_column_ref: string;
  semantic_attribute_id: string;
  semantic_entity_id: string;
  confidence: number;
  decision: "pending" | "accepted" | "rejected";
  evidence: string[];
}

export interface MappingSuggestions {
  generated_at: string;
  threshold: number;
  top_k: number;
  suggestions: MappingSuggestion[];
  summary: {
    physical_columns: number;
    candidate_attributes: number;
    suggestions: number;
  };
}

export interface GraphNode {
  id: string;
  type: "semantic_entity" | "semantic_attribute" | "physical_asset" | "physical_column";
  name: string;
}

export interface GraphEdge {
  id: string;
  from: string;
  to: string;
  type: "maps_to";
  confidence: number;
  evidence: string[];
  approved_at: string;
}

export interface MetadataGraph {
  generated_at: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  summary: {
    received_suggestions: number;
    approved_edges: number;
  };
}

interface GenerateModelOptions {
  modelName?: string;
}

interface SuggestMappingsOptions {
  threshold?: number;
  topK?: number;
}

interface ApproveMappingsOptions {
  semanticModel?: LooseSemanticModel;
  assetPayload?: unknown;
  autoAcceptThreshold?: number | null;
}

type ScorableMetadata = Pick<CanonicalColumn, "name" | "description" | "classifications">;
type LooseSemanticAttribute = Partial<SemanticAttribute> & { id?: string; name?: string };
type LooseSemanticEntity = Partial<Omit<SemanticEntity, "attributes">> & { attributes?: LooseSemanticAttribute[] };
type LooseSemanticModel = Omit<Partial<SemanticModel>, "entities"> & { entities?: LooseSemanticEntity[] };
type AttributeWithEntity = Partial<SemanticAttribute> & {
  id: string;
  name: string;
  entity: Pick<SemanticEntity, "id" | "name">;
};

function classifications(item: { classifications?: unknown[] }): string[] {
  return (item.classifications || []).filter(Boolean).map((value) => String(value).toLowerCase());
}

function clamp(score: number): number {
  return Math.round(Math.max(0, Math.min(1, score)) * 10000) / 10000;
}

function termScore(column: ScorableMetadata, term: CanonicalTerm): [number, string[]] {
  const columnTokens = tokenize([
    column.name,
    column.description,
    ...column.classifications
  ].join(" "));
  const termTokens = tokenize([
    term.name,
    term.description,
    ...term.classifications,
    ...term.tags
  ].join(" "));
  const tokenScore = jaccard(columnTokens, termTokens);
  const sequenceScore = Math.max(
    sequenceSimilarity(column.name, term.name),
    sequenceSimilarity(column.description, term.description)
  );
  const classScore = classifications(column).some((value) => classifications(term).includes(value)) ? 1 : 0;
  const score = clamp((0.48 * tokenScore) + (0.34 * sequenceScore) + (0.18 * classScore));
  const evidence: string[] = [];
  const matches = overlapTerms(columnTokens, termTokens);
  if (matches.length) evidence.push(`shared tokens: ${matches.slice(0, 8).join(", ")}`);
  if (classScore) evidence.push("classification agreement");
  if (sequenceScore >= 0.82) evidence.push("strong name similarity");
  return [score, evidence];
}

function bestTerms(column: ScorableMetadata, terms: CanonicalTerm[], threshold = 0.35): TermLink[] {
  return terms
    .map((term) => {
      const [confidence, evidence] = termScore(column, term);
      return { term_id: term.id, term_name: term.name, confidence, evidence };
    })
    .filter((item) => item.confidence >= threshold)
    .sort((left, right) => right.confidence - left.confidence)
    .slice(0, 5);
}

function metricLinks(attribute: SemanticAttribute, metrics: CanonicalMetric[]): MetricLink[] {
  const attributeTokens = tokenSet(
    attribute.name,
    attribute.description,
    attribute.business_terms.map((term) => term.term_name)
  );
  return metrics
    .map((metric) => {
      const metricTokens = tokenSet(metric.name, metric.definition, metric.formula, metric.related_terms);
      const confidence = clamp(jaccard(attributeTokens, metricTokens));
      return {
        metric_id: metric.id,
        metric_name: metric.name,
        confidence,
        evidence: [
          `metric token overlap: ${overlapTerms([...attributeTokens], [...metricTokens]).slice(0, 8).join(", ")}`
        ]
      };
    })
    .filter((item) => item.confidence >= 0.25)
    .sort((left, right) => right.confidence - left.confidence)
    .slice(0, 5);
}

export function generateModel(
  glossaryPayload: unknown,
  metricPayload: unknown,
  assetPayload: unknown,
  options: GenerateModelOptions = {}
): SemanticModel {
  const modelName = options.modelName || "enterprise";
  const terms = canonicalTerms(glossaryPayload);
  const metrics = canonicalMetrics(metricPayload);
  const assets = canonicalAssets(assetPayload);
  const entities = assets.map((asset): SemanticEntity => {
    const entityId = stableId("entity", asset.id);
    const entityTerms = bestTerms({
      name: asset.table,
      description: asset.description,
      classifications: asset.classifications
    }, terms, 0.28);
    const entityName = entityTerms[0]?.confidence >= 0.74
      ? entityTerms[0].term_name
      : titleFromIdentifier(asset.table);
    const attributes = asset.columns.map((column): SemanticAttribute => {
      const businessTerms = bestTerms(column, terms);
      const attributeName = businessTerms[0]?.confidence >= 0.74
        ? businessTerms[0].term_name
        : titleFromIdentifier(column.name);
      const attribute: SemanticAttribute = {
        id: stableId(entityId, "attribute", column.name),
        name: attributeName,
        description: column.description || businessTerms[0]?.term_name || attributeName,
        data_type: column.data_type,
        classifications: [...new Set([...asset.classifications, ...column.classifications])].sort(),
        physical_column_ref: column.id,
        business_terms: businessTerms,
        kpis: [],
        confidence: businessTerms[0]?.confidence ?? 0.5,
        evidence: ["generated from physical metadata", ...(businessTerms[0]?.evidence || [])]
      };
      attribute.kpis = metricLinks(attribute, metrics);
      return attribute;
    });
    return {
      id: entityId,
      name: entityName,
      description: asset.description || entityName,
      classifications: asset.classifications,
      owner: String(asset.owner || ""),
      physical_asset_ref: asset.id,
      business_terms: entityTerms,
      attributes
    };
  });
  return {
    model: {
      id: stableId("model", modelName),
      name: modelName,
      version: "1.0.0",
      generated_at: utcNow()
    },
    entities,
    kpis: metrics,
    lineage: {
      source_counts: {
        business_terms: terms.length,
        metrics: metrics.length,
        physical_assets: assets.length,
        physical_columns: assets.reduce((total, asset) => total + asset.columns.length, 0)
      }
    }
  };
}

function flattenAttributes(semanticModel: LooseSemanticModel): AttributeWithEntity[] {
  return (semanticModel.entities || []).flatMap((entity) =>
    (entity.attributes || []).filter((attribute) => attribute.id && attribute.name).map((attribute) => ({
      ...attribute,
      id: String(attribute.id),
      name: String(attribute.name),
      entity: { id: String(entity.id || ""), name: String(entity.name || "") }
    }))
  );
}

function scoreMapping(asset: CanonicalAsset, column: CanonicalColumn, attribute: AttributeWithEntity): MappingSuggestion {
  const columnTokens = tokenize([
    asset.table,
    asset.description,
    column.name,
    column.description,
    ...column.classifications
  ].join(" "));
  const attributeTokens = tokenize([
    attribute.name,
    attribute.description,
    attribute.entity?.name,
    ...(attribute.classifications || []),
    ...(attribute.business_terms || []).map((term) => term.term_name)
  ].join(" "));
  const tokenScore = jaccard(columnTokens, attributeTokens);
  const nameScore = Math.max(
    sequenceSimilarity(column.name, attribute.name),
    sequenceSimilarity(column.description, attribute.description)
  );
  const classScore = classifications(column).some((value) => classifications(attribute).includes(value)) ? 1 : 0;
  const typeScore = column.data_type && attribute.data_type
    && String(column.data_type).toLowerCase() === String(attribute.data_type).toLowerCase()
    ? 1
    : 0;
  const entityScore = sequenceSimilarity(asset.table, attribute.entity?.name || "");
  const confidence = clamp(
    (0.38 * tokenScore) + (0.26 * nameScore) + (0.16 * classScore) + (0.12 * typeScore) + (0.08 * entityScore)
  );
  const matches = overlapTerms(columnTokens, attributeTokens);
  const evidence: string[] = [];
  if (matches.length) evidence.push(`shared tokens: ${matches.slice(0, 8).join(", ")}`);
  if (classScore) evidence.push("classification agreement");
  if (typeScore) evidence.push("data type agreement");
  if (nameScore >= 0.82) evidence.push("strong name similarity");
  return {
    id: stableId("suggestion", column.id, attribute.id),
    physical_asset_ref: asset.id,
    physical_column_ref: column.id,
    semantic_attribute_id: attribute.id,
    semantic_entity_id: attribute.entity.id,
    confidence,
    decision: "pending",
    evidence
  };
}

export function suggestMappings(
  semanticModel: LooseSemanticModel,
  assetPayload: unknown,
  options: SuggestMappingsOptions = {}
): MappingSuggestions {
  const threshold = Number(options.threshold ?? 0.62);
  const topK = Number(options.topK ?? 3);
  const assets = canonicalAssets(assetPayload);
  const attributes = flattenAttributes(semanticModel);
  const suggestions: MappingSuggestion[] = [];
  for (const asset of assets) {
    for (const column of asset.columns) {
      suggestions.push(
        ...attributes
          .map((attribute) => scoreMapping(asset, column, attribute))
          .filter((suggestion) => suggestion.confidence >= threshold)
          .sort((left, right) => right.confidence - left.confidence)
          .slice(0, topK)
      );
    }
  }
  return {
    generated_at: utcNow(),
    threshold,
    top_k: topK,
    suggestions,
    summary: {
      physical_columns: assets.reduce((total, asset) => total + asset.columns.length, 0),
      candidate_attributes: attributes.length,
      suggestions: suggestions.length
    }
  };
}

function graphNodes(semanticModel: LooseSemanticModel | undefined, assetPayload: unknown): GraphNode[] {
  const nodes: GraphNode[] = [];
  if (semanticModel) {
    for (const entity of semanticModel.entities || []) {
      if (!entity.id || !entity.name) continue;
      nodes.push({ id: entity.id, type: "semantic_entity", name: entity.name });
      for (const attribute of entity.attributes || []) {
        if (attribute.id && attribute.name) {
          nodes.push({ id: attribute.id, type: "semantic_attribute", name: attribute.name });
        }
      }
    }
  }
  if (assetPayload) {
    for (const asset of canonicalAssets(assetPayload)) {
      nodes.push({ id: asset.id, type: "physical_asset", name: asset.name });
      for (const column of asset.columns) {
        nodes.push({ id: column.id, type: "physical_column", name: column.name });
      }
    }
  }
  return nodes;
}

type SuggestionsPayload = Partial<MappingSuggestion>[] | {
  suggestions?: Partial<MappingSuggestion>[];
};

function suggestionsFrom(payload: SuggestionsPayload): Partial<MappingSuggestion>[] {
  return Array.isArray(payload) ? payload : payload.suggestions || [];
}

export function approveMappings(
  suggestionsPayload: SuggestionsPayload,
  options: ApproveMappingsOptions = {}
): MetadataGraph {
  const suggestions = suggestionsFrom(suggestionsPayload);
  const threshold = options.autoAcceptThreshold;
  const approved = suggestions.filter((suggestion) =>
    suggestion.decision === "accepted"
    || (threshold !== null && threshold !== undefined && Number(suggestion.confidence || 0) >= Number(threshold))
  );
  const approvedAt = utcNow();
  return {
    generated_at: approvedAt,
    nodes: graphNodes(options.semanticModel, options.assetPayload),
    edges: approved.map((suggestion) => ({
      id: stableId("edge", suggestion.physical_column_ref, "maps_to", suggestion.semantic_attribute_id),
      from: String(suggestion.physical_column_ref || ""),
      to: String(suggestion.semantic_attribute_id || ""),
      type: "maps_to",
      confidence: suggestion.confidence || 0,
      evidence: suggestion.evidence || [],
      approved_at: approvedAt
    })),
    summary: {
      received_suggestions: suggestions.length,
      approved_edges: approved.length
    }
  };
}
