import { DrizzleQueryError } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { getDatabaseErrorDetails } from "./database-error";

describe("getDatabaseErrorDetails", () => {
  it("returns PostgreSQL diagnostics without query parameters or error messages", () => {
    const cause = Object.assign(new Error("secret token"), {
      code: "23505",
      constraint_name: "user_session_session_token_unique",
      table_name: "user_session",
      detail: "Key contains a secret token",
    });
    const error = new DrizzleQueryError("insert secret token", ["secret token"], cause);

    expect(getDatabaseErrorDetails(error)).toEqual({
      code: "23505",
      constraint: "user_session_session_token_unique",
      table: "user_session",
    });
  });

  it("ignores unrecognized or unsafe diagnostic values", () => {
    const cause = Object.assign(new Error("secret token"), {
      code: "secret token",
      constraint_name: "secret token",
    });
    expect(getDatabaseErrorDetails(new DrizzleQueryError("query", [], cause))).toEqual({});
    expect(getDatabaseErrorDetails(new DrizzleQueryError("query", []))).toEqual({});
  });
});
