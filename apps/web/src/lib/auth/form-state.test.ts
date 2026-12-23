import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "@buatkerja/validation";
import { parseForm } from "./form-state";
import { unconnectedAuthClient } from "./auth-client";

describe("parseForm", () => {
  it("returns first message per field", () => {
    const r = parseForm(registerSchema, {
      full_name: "A",
      phone: "12",
      email: "nope",
      password: "short",
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.full_name).toBeDefined();
      expect(r.errors.email).toBe("Enter a valid email address");
      expect(r.errors.password).toBe("Use at least 10 characters");
    }
  });
  it("normalises valid input", () => {
    const r = parseForm(loginSchema, { email: " A@B.COM ", password: "x" });
    expect(r).toEqual({ ok: true, data: { email: "a@b.com", password: "x" } });
  });
});

describe("unconnectedAuthClient", () => {
  it("never signs anyone in", async () => {
    const r = await unconnectedAuthClient.signIn({
      email: "a@b.com",
      password: "x",
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe("not_configured");
  });
});
