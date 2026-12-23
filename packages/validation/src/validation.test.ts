import { describe, expect, it } from "vitest";
import {
  cancelReasonSchema, customerAccountSchema, loginSchema, propertySchema, registerSchema,
  serviceRequestDraftSchema, serviceRequestSubmitSchema,
} from "./index";

const uuid = "123e4567-e89b-42d3-a456-426614174000";

describe("auth schemas", () => {
  it("normalises email and rejects short passwords", () => {
    expect(loginSchema.parse({ email: " A@X.MY ", password: "x" }).email).toBe("a@x.my");
    expect(registerSchema.safeParse({ full_name: "Ali", email: "a@x.my", password: "short" }).success).toBe(false);
    expect(registerSchema.safeParse({ full_name: "Ali", phone: "012-345 6789", email: "a@x.my", password: "longenough1" }).success).toBe(true);
    expect(registerSchema.safeParse({ full_name: "Ali", phone: "abc", email: "a@x.my", password: "longenough1" }).success).toBe(false);
  });
});

describe("customer account", () => {
  it("business needs a company name, individual does not", () => {
    expect(customerAccountSchema.safeParse({ account_type: "business", display_name: "Budi" }).success).toBe(false);
    expect(customerAccountSchema.safeParse({ account_type: "business", display_name: "Budi", company_name: "Budi Sdn Bhd" }).success).toBe(true);
    expect(customerAccountSchema.safeParse({ account_type: "individual", display_name: "Ali" }).success).toBe(true);
  });
});

describe("property", () => {
  const ok = { label: "Home", property_type: "landed_house", address_line1: "1 Jalan A", city: "Shah Alam", state: "selangor", postcode: "40000" };
  it("accepts a Malaysian address and rejects bad postcode or state", () => {
    expect(propertySchema.safeParse(ok).success).toBe(true);
    expect(propertySchema.safeParse({ ...ok, postcode: "4000" }).success).toBe(false);
    expect(propertySchema.safeParse({ ...ok, state: "singapore" }).success).toBe(false);
  });
});

describe("service request", () => {
  const base = { category_id: uuid, property_id: uuid, title: "Kitchen sink leaking" };
  it("the description is optional, for drafts and submissions", () => {
    expect(serviceRequestDraftSchema.safeParse(base).success).toBe(true);
    expect(serviceRequestSubmitSchema.safeParse(base).success).toBe(true);
    expect(serviceRequestSubmitSchema.safeParse({ ...base, description: "Water leaks every morning" }).success).toBe(true);
  });
  it("validates phone and date order like the database does", () => {
    expect(serviceRequestDraftSchema.safeParse({ ...base, contact_phone: "abc" }).success).toBe(false);
    expect(serviceRequestDraftSchema.safeParse({ ...base, contact_phone: "012-345 6789" }).success).toBe(true);
    expect(serviceRequestDraftSchema.safeParse({ ...base, preferred_from: "2026-12-10", preferred_to: "2026-12-01" }).success).toBe(false);
  });
  it("requires a reason to cancel", () => {
    expect(cancelReasonSchema.safeParse({ reason: "x" }).success).toBe(false);
    expect(cancelReasonSchema.safeParse({ reason: "Fixed it myself" }).success).toBe(true);
  });
});

import { forgotSchema } from "./index";
describe("forgotSchema", () => {
  it("normalises email and rejects junk", () => {
    expect(forgotSchema.parse({ email: " A@B.com " }).email).toBe("a@b.com");
    expect(forgotSchema.safeParse({ email: "x" }).success).toBe(false);
  });
});
