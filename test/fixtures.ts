export const glossary = {
  terms: [
    {
      id: "term/account_identifier",
      name: "Account Identifier",
      description: "Stable identifier for an account record.",
      classifications: ["identifier"],
      tags: ["account id"]
    },
    {
      id: "term/account_balance",
      name: "Account Balance",
      description: "Current monetary balance for an account.",
      classifications: ["financial"]
    },
    {
      id: "term/account",
      name: "Account",
      description: "Financial account.",
      classifications: ["financial"]
    }
  ]
};

export const metrics = {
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

export const assets = {
  assets: [
    {
      id: "asset/core/account",
      schema: "core",
      table: "account",
      owner: "finance",
      description: "Financial account table.",
      classifications: ["financial"],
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
