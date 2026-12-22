import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AREAS, isActive } from "./nav";

describe("navigation", () => {
  it("every nav link has a page (no dead links)", () => {
    for (const area of Object.values(AREAS)) {
      for (const item of area.items) {
        expect(
          existsSync(join(process.cwd(), "src/app", item.href, "page.tsx")),
          item.href,
        ).toBe(true);
      }
    }
  });
  it("home link is active only on its exact path", () => {
    expect(isActive("/portal/requests", "/portal", ["/portal"])).toBe(false);
    expect(
      isActive("/portal/requests/1", "/portal/requests", ["/portal"]),
    ).toBe(true);
  });
});
