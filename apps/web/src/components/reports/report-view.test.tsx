import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createFakeReportsRepository } from "@buatkerja/data/testing";
import { describe, expect, it } from "vitest";
import { PeriodTabs, ReportView } from "./report-view";

describe("ReportView", () => {
  it("shows the headline figures, the quotation rate and the empty case", async () => {
    const res = await createFakeReportsRepository().get("month");
    if (!res.ok) throw new Error("fake failed");
    const html = renderToStaticMarkup(createElement(ReportView, { r: res.data }));
    expect(html).toContain("RM 48,200.00");
    expect(html).toContain("+12% vs the period before");
    expect(html).toContain("81% of answered quotations were approved");
    expect(html).toContain("Hafiz");
    const empty = renderToStaticMarkup(createElement(ReportView, { r: { ...res.data, money: [], jobsByStatus: {}, workers: [], previousBilled: 0 } }));
    expect(empty).toContain("Nothing billed in this period.");
    expect(empty).toContain("No earlier period to compare");
  });
  it("marks the current period", () => {
    const html = renderToStaticMarkup(createElement(PeriodTabs, { current: "week" }));
    expect(html).toContain('aria-current="page"');
    expect(html).toContain("/admin/reports/export?period=week");
  });
});
