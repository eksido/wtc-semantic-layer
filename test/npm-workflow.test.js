import assert from "node:assert/strict";
import { test } from "node:test";
import { approveMappings, generateModel, suggestMappings } from "../src-node/index.js";

const glossary = {
  terms: [
    {
      id: "term/account_identifier",
      name: "Account Identifier",
      description: "Stable identifier for an account record.",
      classifications: ["identifier"]
    },
    {
      id: "term/account_balance",
      name: "Account Balance",
      description: "Current monetary balance for an account.",
      classifications: ["financial"]
    }
  ]
};

const metrics = {
  metrics: [
    {
      id: "metric/total_balance",
      name: "Total Balance",
      definition: "Sum of account balances.",
      formula: "sum(account_balance)",
      related_terms: ["Account Balance"]
    }
  ]
};

const assets = {
  assets: [
    {
      id: "asset/core/account",
      schema: "core",
      table: "account",
      columns: [
        {
          id: "asset/core/account/column/account_id",
          name: "account_id",
          data_type: "varchar",
          description: "Stable account identifier.",
          classifications: ["identifier"]
        },
        {
          id: "asset/core/account/column/account_balance",
          name: "account_balance",
          data_type: "decimal",
          description: "Current account balance.",
          classifications: ["financial"]
        }
      ]
    }
  ]
};

test("npm package generates model, suggestions, and approved graph", () => {
  const model = generateModel(glossary, metrics, assets, { modelName: "regulated" });
  assert.equal(model.model.version, "1.0.0");
  assert.equal(model.entities.length, 1);
  assert.equal(model.entities[0].attributes.length, 2);

  const suggestions = suggestMappings(model, assets, { threshold: 0.5, topK: 1 });
  assert.ok(suggestions.summary.suggestions >= 2);

  const graph = approveMappings(suggestions, {
    semanticModel: model,
    assetPayload: assets,
    autoAcceptThreshold: 0.5
  });
  assert.ok(graph.summary.approved_edges >= 2);
  assert.ok(graph.edges.every((edge) => edge.type === "maps_to"));
});
