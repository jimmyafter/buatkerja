import { describe, expect, it } from "vitest";
import {
  areaForRole,
  areaOfPath,
  decideRoute,
  homeForRole,
  safeNext,
} from "./routing";

describe("role routing", () => {
  it("sends each role to its own area", () => {
    expect(homeForRole("customer")).toBe("/portal");
    expect(homeForRole("worker")).toBe("/work");
    for (const r of [
      "supervisor",
      "ops_admin",
      "finance_admin",
      "super_admin",
    ] as const)
      expect(areaForRole(r)).toBe("admin");
  });

  it("recognises protected areas", () => {
    expect(areaOfPath("/admin/reports")).toBe("admin");
    expect(areaOfPath("/portal")).toBe("portal");
    expect(areaOfPath("/work/schedule")).toBe("work");
    expect(areaOfPath("/login")).toBeNull();
    expect(areaOfPath("/")).toBeNull();
  });

  it("asks visitors who are not signed in to sign in, and remembers where they were going", () => {
    expect(decideRoute("/admin/reports", null)).toEqual({
      action: "redirect",
      to: "/login?next=%2Fadmin%2Freports",
    });
    expect(decideRoute("/", null)).toEqual({ action: "allow" });
    expect(decideRoute("/login", null)).toEqual({ action: "allow" });
  });

  it("keeps people out of other roles' areas", () => {
    expect(decideRoute("/admin", "customer")).toEqual({
      action: "redirect",
      to: "/portal",
    });
    expect(decideRoute("/portal", "worker")).toEqual({
      action: "redirect",
      to: "/work",
    });
    expect(decideRoute("/work", "ops_admin")).toEqual({
      action: "redirect",
      to: "/admin",
    });
    expect(decideRoute("/admin/jobs", "supervisor")).toEqual({
      action: "allow",
    });
  });

  it("moves signed-in people off the sign-in pages", () => {
    expect(decideRoute("/login", "customer")).toEqual({
      action: "redirect",
      to: "/portal",
    });
    expect(decideRoute("/register", "super_admin")).toEqual({
      action: "redirect",
      to: "/admin",
    });
  });

  it("only accepts same-site return paths", () => {
    expect(safeNext("/portal/requests")).toBe("/portal/requests");
    expect(safeNext("//evil.example")).toBeNull();
    expect(safeNext("https://evil.example")).toBeNull();
    expect(safeNext("/\\evil")).toBeNull();
    expect(safeNext(null)).toBeNull();
  });
});
