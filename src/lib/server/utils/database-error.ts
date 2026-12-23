import { DrizzleQueryError } from "drizzle-orm";

export function getDatabaseErrorDetails(error: DrizzleQueryError) {
  const cause = error.cause;
  const details: {
    code?: string;
    constraint?: string;
    column?: string;
    table?: string;
  } = {};

  if (cause && typeof cause === "object") {
    if ("code" in cause && typeof cause.code === "string" && /^[A-Z0-9]{5}$/.test(cause.code)) {
      details.code = cause.code;
    }

    for (const [source, target] of [
      ["constraint_name", "constraint"],
      ["column_name", "column"],
      ["table_name", "table"],
    ] as const) {
      const value: unknown = Reflect.get(cause, source);
      if (typeof value === "string" && /^[a-zA-Z_][a-zA-Z0-9_$]{0,62}$/.test(value)) {
        details[target] = value;
      }
    }
  }

  return details;
}
