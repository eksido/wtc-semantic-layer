import {
  jaccard,
  normalizeText,
  overlapTerms,
  sequenceSimilarity,
  titleFromIdentifier,
  tokenSet,
  tokenize
} from "../src/normalizer.js";

describe("normalizer", () => {
  test("normalizes camel case, punctuation, and whitespace", () => {
    expect(normalizeText("AccountID value\n--Current")).toBe("account id value current");
    expect(normalizeText(null)).toBe("");
  });

  test("tokenizes abbreviations and removes stop words", () => {
    expect(tokenize("avg_amt_for_acct")).toEqual([
      "average",
      "avg",
      "amount",
      "amt",
      "acct"
    ]);
  });

  test("builds token sets from scalars and arrays", () => {
    expect([...tokenSet("Account ID", ["Current Balance"])]).toEqual([
      "account",
      "identifier",
      "id",
      "current",
      "balance"
    ]);
  });

  test("scores token and string similarities", () => {
    expect(jaccard(["a"], [])).toBe(0);
    expect(jaccard(["account", "id"], ["account", "balance"])).toBeCloseTo(1 / 3);
    expect(sequenceSimilarity("", "account")).toBe(0);
    expect(sequenceSimilarity("account_id", "account identifier")).toBeGreaterThan(0.5);
  });

  test("creates titles and overlap evidence", () => {
    expect(titleFromIdentifier("account_balance")).toBe("Account Balance");
    expect(titleFromIdentifier("")).toBe("Unnamed");
    expect(overlapTerms(["b", "a", "a"], ["a", "c"])).toEqual(["a"]);
  });
});
