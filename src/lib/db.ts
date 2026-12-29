/**
 * Database helpers.
 *
 * The generated types (src/types/database.ts) describe SQL function arguments as non-null strings,
 * because Postgres can't say whether an argument accepts NULL. Some of LanDu's functions do take
 * NULL on purpose (no note, no linked test order). Wrap those values with sqlNullable so the intent
 * is visible at the call site instead of hiding behind a broad cast.
 */
export function sqlNullable<T>(value: T | null | undefined): T {
  return (value ?? null) as T;
}
