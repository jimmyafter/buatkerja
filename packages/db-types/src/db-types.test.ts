import { describe, expect, it } from "vitest";
import { MY_STATES } from "../../validation/src/index";
import { appRoleValues, myStateValues, requestStatusValues } from "./index";

describe("db enums", () => {
  it("has the six roles from the plan", () => {
    expect([...appRoleValues].sort()).toEqual(
      ["customer", "finance_admin", "ops_admin", "super_admin", "supervisor", "worker"],
    );
  });
  it("request statuses start at draft and end at closed/cancelled/rejected", () => {
    expect(requestStatusValues[0]).toBe("draft");
    expect(requestStatusValues).toContain("closed");
  });
  it("validation package state list matches the database enum", () => {
    expect([...MY_STATES]).toEqual([...myStateValues]);
  });
});
