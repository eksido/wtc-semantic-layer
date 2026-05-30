import { approveMappings, generateModel, suggestMappings } from "../src/index.js";
import { assets, glossary, metrics } from "./fixtures.js";

describe("semantic layer workflow", () => {
  test("generates a semantic model with business terms and KPI links", () => {
    const model = generateModel(glossary, metrics, assets, { modelName: "regulated" });

    expect(model.model).toEqual(expect.objectContaining({
      id: "model/regulated",
      name: "regulated",
      version: "1.0.0"
    }));
    expect(model.lineage.source_counts).toEqual({
      business_terms: 3,
      metrics: 1,
      physical_assets: 1,
      physical_columns: 2
    });
    expect(model.entities).toHaveLength(1);
    expect(model.entities[0].name).toBe("Account");
    expect(model.entities[0].attributes[1].business_terms[0].term_name).toBe("Account Balance");
    expect(model.entities[0].attributes[1].kpis[0].metric_name).toBe("Total Balance");
  });

  test("uses identifier-derived titles when terms are unavailable", () => {
    const model = generateModel({ terms: [] }, { metrics: [] }, {
      assets: [{ table: "audit_log", columns: [{ name: "event_ts" }] }]
    });

    expect(model.entities[0].name).toBe("Audit Log");
    expect(model.entities[0].attributes[0]).toEqual(expect.objectContaining({
      name: "Event Timestamp",
      confidence: 0.5,
      business_terms: [],
      kpis: []
    }));
  });

  test("covers defensive defaults and fallback descriptions", () => {
    const model = generateModel({
      terms: [{ name: "Fallback Term" }]
    }, {
      metrics: [{ name: "Unlinked Metric", definition: "No overlap" }]
    }, {
      assets: [
        {
          table: "fallback_table",
          columns: [
            { name: "fallback_term" },
            { name: "raw_value" }
          ]
        }
      ]
    });

    expect(model.entities[0]).toEqual(expect.objectContaining({
      classifications: [],
      owner: ""
    }));
    expect(model.entities[0].attributes[0].description).toBe("Fallback Term");
    expect(model.entities[0].attributes[1].description).toBe("Raw Value");
  });

  test("suggests mappings with thresholds and top-k limits", () => {
    const model = generateModel(glossary, metrics, assets);

    expect(suggestMappings(model, assets, { threshold: 1, topK: 1 }).suggestions).toEqual([]);

    const suggestions = suggestMappings(model, assets, { threshold: 0.5, topK: 1 });
    expect(suggestions.summary).toEqual({
      physical_columns: 2,
      candidate_attributes: 2,
      suggestions: 2
    });
    expect(suggestions.suggestions[0]).toEqual(expect.objectContaining({
      decision: "pending",
      evidence: expect.arrayContaining(["classification agreement", "data type agreement"])
    }));

    expect(suggestMappings(model, assets).threshold).toBe(0.62);
    expect(suggestMappings({}, assets, { threshold: 0, topK: 1 }).summary.candidate_attributes).toBe(0);
    expect(suggestMappings({ entities: [{}] }, assets, { threshold: 0, topK: 1 }).summary.candidate_attributes).toBe(0);

    const sparseSuggestions = suggestMappings({
      entities: [
        {
          id: "entity/sparse",
          attributes: [{ id: "attribute/sparse", name: "Sparse Attribute" }]
        }
      ]
    }, {
      assets: [{ table: "sparse", columns: [{ name: "sparse_attribute", classification: "missing" }] }]
    }, { threshold: 0, topK: 1 });
    expect(sparseSuggestions.suggestions[0].evidence).toContain("shared tokens: attribute, sparse");

    const missingEntityIdSuggestions = suggestMappings({
      entities: [
        {
          name: "Sparse",
          attributes: [{ id: "attribute/sparse-without-entity-id", name: "Sparse Attribute" }]
        }
      ]
    }, {
      assets: [{ table: "sparse", columns: [{ name: "sparse_attribute" }] }]
    }, { threshold: 0, topK: 1 });
    expect(missingEntityIdSuggestions.suggestions[0].semantic_entity_id).toBe("");

    const noisyClassifications = suggestMappings({
      entities: [
        {
          id: "entity/noisy",
          name: "Noisy",
          attributes: [{
            id: "attribute/noisy",
            name: "Noisy Value",
            classifications: [null, "classification"],
            business_terms: []
          }]
        }
      ]
    }, {
      assets: [{
        table: "noisy",
        columns: [{ name: "noisy_value", classification: "classification" }]
      }]
    }, { threshold: 0, topK: 1 });
    expect(noisyClassifications.suggestions[0].confidence).toBeGreaterThan(0);
  });

  test("approves accepted and threshold-qualified mappings", () => {
    const model = generateModel(glossary, metrics, assets);
    const suggestions = suggestMappings(model, assets, { threshold: 0.5, topK: 1 });
    const acceptedOnly = approveMappings({
      suggestions: [{ ...suggestions.suggestions[0], decision: "accepted" }]
    });

    expect(acceptedOnly.summary).toEqual({ received_suggestions: 1, approved_edges: 1 });
    expect(acceptedOnly.nodes).toEqual([]);

    const graph = approveMappings(suggestions.suggestions, {
      semanticModel: model,
      assetPayload: assets,
      autoAcceptThreshold: 0.5
    });
    expect(graph.edges).toHaveLength(2);
    expect(graph.nodes.map((node) => node.type)).toEqual(expect.arrayContaining([
      "semantic_entity",
      "semantic_attribute",
      "physical_asset",
      "physical_column"
    ]));

    const sparseGraph = approveMappings({
      suggestions: [
        {
          decision: "accepted",
          physical_column_ref: "physical/missing",
          semantic_attribute_id: "semantic/missing"
        },
        {
          decision: "pending",
          confidence: 0.1,
          physical_column_ref: "physical/pending",
          semantic_attribute_id: "semantic/pending"
        }
      ]
    }, {
      semanticModel: { entities: [{}] },
      assetPayload: { assets: [{ table: "empty_asset" }] }
    });
    expect(sparseGraph.summary).toEqual({ received_suggestions: 2, approved_edges: 1 });
    expect(sparseGraph.edges[0]).toEqual(expect.objectContaining({
      confidence: 0,
      evidence: []
    }));

    const fallbackGraph = approveMappings({
      suggestions: [{ decision: "accepted" }]
    }, {
      semanticModel: {
        entities: [
          { id: "entity/empty", name: "Empty Entity" },
          {
            id: "entity/no-id-attribute",
            name: "Entity Without Complete Attributes",
            attributes: [{ name: "Missing Id" }]
          }
        ]
      }
    });
    expect(fallbackGraph.nodes).toEqual([
      { id: "entity/empty", type: "semantic_entity", name: "Empty Entity" },
      {
        id: "entity/no-id-attribute",
        type: "semantic_entity",
        name: "Entity Without Complete Attributes"
      }
    ]);
    expect(fallbackGraph.edges[0]).toEqual(expect.objectContaining({
      from: "",
      to: ""
    }));

    expect(approveMappings({}).summary).toEqual({ received_suggestions: 0, approved_edges: 0 });
    expect(approveMappings([{ decision: "pending", confidence: 1 }], {
      semanticModel: {},
      autoAcceptThreshold: null
    }).summary.approved_edges).toBe(0);
    expect(approveMappings([{
      decision: "pending",
      physical_column_ref: "physical/no-confidence",
      semantic_attribute_id: "semantic/no-confidence"
    }], {
      autoAcceptThreshold: 0
    }).summary.approved_edges).toBe(1);
  });
});
