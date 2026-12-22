import { describe, expect, it } from "vitest";
import { customerAccountSchema, propertySchema } from "@buatkerja/validation";
import { formatAddress } from "./account";
import { createFakeAccountRepository } from "./testing";

const prop = propertySchema.parse({
  label: "Home",
  property_type: "condominium",
  address_line1: "12 Jalan Ampang",
  city: "Kuala Lumpur",
  state: "kuala_lumpur",
  postcode: "50450",
});

describe("formatAddress", () => {
  it("formats Malaysian addresses", () => {
    expect(formatAddress(prop)).toBe(
      "12 Jalan Ampang, 50450 Kuala Lumpur, Kuala Lumpur",
    );
  });
});

describe("account repository (fake)", () => {
  it("needs an account before a property, and archives instead of deleting", async () => {
    const repo = createFakeAccountRepository();
    expect((await repo.saveProperty(prop)).ok).toBe(false);
    expect(
      (
        await repo.createAccount(
          customerAccountSchema.parse({
            account_type: "individual",
            display_name: "Aini",
          }),
        )
      ).ok,
    ).toBe(true);
    const saved = await repo.saveProperty(prop);
    if (!saved.ok) throw new Error("save failed");
    expect((await repo.archiveProperty(saved.data.id)).ok).toBe(true);
    const list = await repo.listProperties();
    expect(list.ok && list.data).toEqual([]);
  });
});
