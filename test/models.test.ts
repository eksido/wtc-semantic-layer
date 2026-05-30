import {
  InputValidationError,
  canonicalAssets,
  canonicalMetrics,
  canonicalTerms,
  stableId,
  utcNow
} from "../src/models.js";

describe("models", () => {
  test("creates stable IDs and UTC timestamps", () => {
    expect(stableId("asset", "", "core table")).toBe("asset/core_table");
    expect(utcNow()).toMatch(/Z$/u);
  });

  test("canonicalizes glossary, metrics, and assets", () => {
    expect(canonicalTerms(undefined)).toEqual([]);

    expect(canonicalTerms([{ name: "Customer ID", classification: "identifier", tags: "customer" }])).toEqual([
      expect.objectContaining({
        id: "term/Customer_ID",
        classifications: ["identifier"],
        tags: ["customer"]
      })
    ]);

    expect(canonicalMetrics({ metrics: [{ name: "Revenue", related_terms: "Sales" }] })).toEqual([
      expect.objectContaining({
        id: "metric/Revenue",
        related_terms: ["Sales"]
      })
    ]);

    expect(canonicalAssets({
      assets: [
        {
          database: "warehouse",
          schema: "finance",
          name: "ledger",
          classification: "financial",
          columns: [{ name: "ledger_id", type: "varchar", classification: "identifier" }]
        }
      ]
    })).toEqual([
      expect.objectContaining({
        id: "asset/warehouse/finance/ledger",
        table: "ledger",
        classifications: ["financial"],
        columns: [
          expect.objectContaining({
            id: "asset/warehouse/finance/ledger/column/ledger_id",
            data_type: "varchar",
            classifications: ["identifier"]
          })
        ]
      })
    ]);
  });

  test("rejects invalid collections and required fields", () => {
    expect(() => canonicalTerms({ terms: "bad" })).toThrow(InputValidationError);
    expect(() => canonicalTerms([null])).toThrow("glossary.terms[0] must be an object");
    expect(() => canonicalTerms([{ description: "missing name" }])).toThrow("missing required field");
    expect(() => canonicalAssets({ assets: [{ table: "x", columns: "bad" }] })).toThrow("columns must be a list");
    expect(() => canonicalAssets({ assets: [{ table: "x", columns: [null] }] })).toThrow("must be an object");
  });
});
