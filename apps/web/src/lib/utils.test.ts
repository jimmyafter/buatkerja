import { describe, expect, it } from "vitest";
import manifest from "../app/manifest";
import { cn } from "./utils";

describe("cn", () => {
  it("merges conflicting tailwind classes, last one wins", () => {
    expect(cn("px-2", "px-4", false, undefined, "font-bold")).toBe(
      "px-4 font-bold",
    );
  });
});

describe("PWA manifest", () => {
  it("is installable and uses the brand yellow", () => {
    const m = manifest();
    expect(m.display).toBe("standalone");
    expect(m.theme_color).toBe("#FFD301");
    expect(m.icons?.some((i) => i.sizes === "512x512")).toBe(true);
  });
});
