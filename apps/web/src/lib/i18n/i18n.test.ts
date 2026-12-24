import { describe, expect, it } from "vitest";
import { langFromHeader, translate } from "./core";
import { ms } from "./ms";

describe("translate", () => {
  it("falls back to English when there is no Malay entry", () => {
    expect(translate(ms, "A sentence nobody translated")).toBe("A sentence nobody translated");
  });
  it("fills in values", () => {
    expect(translate(ms, "Step {step} of {total}", { step: 2, total: 5 })).toBe("Langkah 2 daripada 5");
  });
  it("uses English as is when the dictionary is empty", () => {
    expect(translate({}, "Hi {name}", { name: "Aina" })).toBe("Hi Aina");
  });
  it("keeps every placeholder in the Malay text", () => {
    for (const [en, my] of Object.entries(ms)) {
      const holes = (s: string) => (s.match(/\{[a-z]+\}/g) ?? []).sort().join();
      expect(holes(my), en).toBe(holes(en));
    }
  });
});

describe("langFromHeader", () => {
  it("picks Malay for Malay phones, English otherwise", () => {
    expect(langFromHeader("ms-MY,ms;q=0.9,en;q=0.8")).toBe("ms");
    expect(langFromHeader("en-GB,en;q=0.9")).toBe("en");
    expect(langFromHeader(null)).toBe("en");
  });
});
