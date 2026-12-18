interface PgErrorInfo {
  code?: string;
  constraint?: string;
}

/**
 * Drizzle membungkus error Postgres di `cause`, dan nama propertinya snake_case
 * (constraint_name, bukan constraintName). Fungsi ini menelusuri rantainya.
 */
export function pgError(error: unknown): PgErrorInfo {
  let node: unknown = error;
  for (let depth = 0; depth < 5 && node; depth++) {
    const record = node as Record<string, unknown>;
    if (typeof record.code === "string") {
      return {
        code: record.code,
        constraint: typeof record.constraint_name === "string" ? record.constraint_name : undefined,
      };
    }
    node = record.cause;
  }
  return {};
}

/** True kalau penyebabnya pelanggaran constraint UNIQUE. */
export function isUniqueViolation(error: unknown): boolean {
  return pgError(error).code === "23505";
}
