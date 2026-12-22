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
    ["ink on page", colors.text.base, colors.surface.base],
    ["ink on card", colors.text.base, colors.surface.raised],
    ["white on ink button", colors.text.onInk, colors.brand.ink],
    ["muted on page", colors.text.muted, colors.surface.base],
    ["muted on card", colors.text.muted, colors.surface.raised],
    ["muted on panel", colors.text.muted, colors.surface.muted],
    ["success on page", colors.status.success, colors.surface.base],
    ["success on card", colors.status.success, colors.surface.raised],
    ["danger on page", colors.status.danger, colors.surface.base],
    ["danger on card", colors.status.danger, colors.surface.raised],
    ["info on page", colors.status.info, colors.surface.base],
    ["info on card", colors.status.info, colors.surface.raised],
    ["warning on pale", colors.status.warning.text, colors.status.warning.background],
    ["ink on highlight", colors.text.base, colors.highlight.tint],
  ])("meets WCAG AA text contrast: %s", (_n, fg, bg) => {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it("never allows white text on yellow (documented rule)", () => {
    expect(contrastRatio("#FFFFFF", colors.brand.yellow)).toBeLessThan(3);
  });
});
