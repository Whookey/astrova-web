// "This table does not exist" arrives in more than one shape.
//
// Postgres raises 42P01 (undefined_table), but PostgREST usually answers from
// its cached schema first and returns PGRST205 with a prose message instead —
// which is what you actually see when a migration has not been applied yet.
// Matching only 42P01 means the helpful "run this migration" hint never fires
// in the one case it exists for.

type MaybePostgrestError = {
  code?: string | null;
  message?: string | null;
} | null;

export function isMissingTableError(error: MaybePostgrestError) {
  if (!error) return false;
  if (error.code === "42P01" || error.code === "PGRST205") return true;

  // Matched against what actually names a table, not against "does not exist"
  // on its own. Postgres words a missing column the same way — `column
  // natal_orders.foo does not exist` — so the looser pattern reported every
  // missing column as a missing table, and any caller that checks for a
  // missing table first would swallow the column case before its own handler
  // could see it. That is not hypothetical: it silently disabled the
  // duplicate-payment check in lib/orders/claim.ts.
  return /could not find the table|relation .* does not exist/i.test(error.message ?? "");
}

/** Error text for logs: the migration hint when a table is missing, else the raw message. */
export function describeDbError(error: MaybePostgrestError, migrationFile: string) {
  if (isMissingTableError(error)) {
    return `tablo yok — ${migrationFile} migration'ı çalıştırılmalı`;
  }
  return error?.message ?? "unknown_error";
}

/**
 * True when the failure is "that column does not exist".
 *
 * Same shape of problem as a missing table and the same cause — code deployed
 * ahead of its migration — but it needs its own answer. A missing table means
 * the feature cannot work at all; a missing column usually means one *new*
 * field cannot be written while everything the row already had still can. The
 * caller can drop that field and retry, which turns a broken checkout into a
 * checkout that records slightly less until the migration lands.
 *
 * PostgREST answers 42703 from Postgres, or PGRST204 from its own schema cache.
 */
export function isMissingColumnError(error: MaybePostgrestError) {
  if (!error) return false;
  if (error.code === "42703" || error.code === "PGRST204") return true;
  return /could not find the .* column|column .* does not exist/i.test(error.message ?? "");
}
