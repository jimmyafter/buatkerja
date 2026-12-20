import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { colors, contrastRatio, renderCss } from "./index";

describe("brand tokens", () => {
  it("tokens.css is up to date with index.ts", () => {
    const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");
    expect(css).toBe(renderCss());
  });

  it("uses the agreed brand yellow", () => {
    expect(colors.brand.yellow).toBe("#FFD301");
  });

  it.each([
    ["ink on yellow", colors.text.onYellow, colors.brand.yellow],
    ["ink on white", colors.text.base, colors.surface.base],
    ["white on ink button", colors.text.onInk, colors.brand.ink],
    ["muted on white", colors.text.muted, colors.surface.base],
    ["muted on panel", colors.text.muted, colors.surface.muted],
    ["success on white", colors.status.success, colors.surface.base],
    ["danger on white", colors.status.danger, colors.surface.base],
    ["info on white", colors.status.info, colors.surface.base],
    ["warning on pale", colors.status.warning.text, colors.status.warning.background],
    ["ink on highlight", colors.text.base, colors.highlight.tint],
  ])("meets WCAG AA text contrast: %s", (_n, fg, bg) => {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it("never allows white text on yellow (documented rule)", () => {
    expect(contrastRatio("#FFFFFF", colors.brand.yellow)).toBeLessThan(3);
  });
});
