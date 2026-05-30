const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "by",
  "for",
  "from",
  "in",
  "is",
  "of",
  "on",
  "or",
  "the",
  "to",
  "with"
]);

const ABBREVIATIONS = new Map<string, string>([
  ["amt", "amount"],
  ["avg", "average"],
  ["cd", "code"],
  ["cnt", "count"],
  ["cust", "customer"],
  ["dt", "date"],
  ["desc", "description"],
  ["dim", "dimension"],
  ["dob", "birth date"],
  ["id", "identifier"],
  ["num", "number"],
  ["qty", "quantity"],
  ["src", "source"],
  ["ts", "timestamp"],
  ["txn", "transaction"],
  ["yr", "year"]
]);

export function normalizeText(value: unknown): string {
  return String(value ?? "")
    .replace(/(?<=[a-z0-9])(?=[A-Z])/gu, " ")
    .replace(/[^A-Za-z0-9]+/gu, " ")
    .toLowerCase()
    .trim()
    .replace(/\s+/gu, " ");
}

export function tokenize(value: unknown): string[] {
  const tokens: string[] = [];
  for (const token of normalizeText(value).split(" ").filter(Boolean)) {
    if (STOP_WORDS.has(token)) continue;
    const expansion = ABBREVIATIONS.get(token);
    if (expansion) {
      for (const part of expansion.split(" ")) {
        if (!STOP_WORDS.has(part)) tokens.push(part);
      }
    }
    tokens.push(token);
  }
  return tokens;
}

export function tokenSet(...values: unknown[]): Set<string> {
  const tokens = new Set<string>();
  for (const value of values) {
    if (Array.isArray(value)) {
      for (const item of value) {
        for (const token of tokenize(item)) tokens.add(token);
      }
    } else {
      for (const token of tokenize(value)) tokens.add(token);
    }
  }
  return tokens;
}

export function jaccard(left: Iterable<string>, right: Iterable<string>): number {
  const leftSet = new Set(left);
  const rightSet = new Set(right);
  if (!leftSet.size || !rightSet.size) return 0;
  let intersection = 0;
  for (const token of leftSet) {
    if (rightSet.has(token)) intersection += 1;
  }
  return intersection / new Set([...leftSet, ...rightSet]).size;
}

export function sequenceSimilarity(left: unknown, right: unknown): number {
  const a = normalizeText(left);
  const b = normalizeText(right);
  if (!a || !b) return 0;
  const dp = Array.from({ length: a.length + 1 }, () => Array<number>(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1] + 1
        : Math.max(dp[i - 1][j], dp[i][j - 1]);
    }
  }
  return (2 * dp[a.length][b.length]) / (a.length + b.length);
}

export function titleFromIdentifier(identifier: unknown): string {
  const tokens = tokenize(identifier).filter((token) => !ABBREVIATIONS.has(token));
  if (!tokens.length) return "Unnamed";
  return tokens.map((part) => `${part[0].toUpperCase()}${part.slice(1)}`).join(" ");
}

export function overlapTerms(left: string[], right: string[]): string[] {
  const rightSet = new Set(right);
  return [...new Set(left)].filter((token) => rightSet.has(token)).sort();
}
