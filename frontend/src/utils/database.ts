import type { DatabaseProvider } from "../types/api";

export interface DatabaseLabels {
  providerName: string;
  persistedLabel: string;
  auditLabel: string;
  snapshotDescription: string;
}

export function getDatabaseLabels(provider?: DatabaseProvider | null): DatabaseLabels {
  if (provider === "postgresql") {
    return {
      providerName: "PostgreSQL",
      persistedLabel: "Persisted in PostgreSQL",
      auditLabel: "Audit trail persisted in PostgreSQL",
      snapshotDescription: "Persisted in PostgreSQL. Switch active snapshot anytime.",
    };
  }
  if (provider === "sqlite") {
    return {
      providerName: "SQLite",
      persistedLabel: "Persisted locally in SQLite",
      auditLabel: "Audit trail persisted in SQLite",
      snapshotDescription: "Persisted locally in SQLite. Switch active snapshot anytime.",
    };
  }
  return {
    providerName: "database",
    persistedLabel: "Persisted in active database",
    auditLabel: "Audit trail persisted in active database",
    snapshotDescription: "Persisted in active database. Switch active snapshot anytime.",
  };
}
