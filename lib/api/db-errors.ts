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
  return /could not find the table|does not exist/i.test(error.message ?? "");
}

/** Error text for logs: the migration hint when a table is missing, else the raw message. */
export function describeDbError(error: MaybePostgrestError, migrationFile: string) {
  if (isMissingTableError(error)) {
    return `tablo yok — ${migrationFile} migration'ı çalıştırılmalı`;
  }
  return error?.message ?? "unknown_error";
}
