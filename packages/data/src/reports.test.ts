import { describe, expect, it } from "vitest";
import {
  approvalRate,
  isReportPeriod,
  percentChange,
  percentOf,
  periodRange,
  reportToCsv,
} from "./reports";
import { createFakeReportsRepository } from "./testing/in-memory-reports";

describe("periodRange", () => {
  it("week starts on Monday", () => {
    expect(periodRange("week", "2027-01-21")).toEqual({
      from: "2027-01-18",
      to: "2027-01-21",
    }); // Thursday
    expect(periodRange("week", "2027-01-17")).toEqual({
      from: "2027-01-11",
      to: "2027-01-17",
    }); // Sunday
    expect(periodRange("week", "2027-01-18")).toEqual({
      from: "2027-01-18",
      to: "2027-01-18",
    }); // Monday
  });
  it("month, quarter and year", () => {
    expect(periodRange("month", "2027-01-21").from).toBe("2027-01-01");
    expect(periodRange("quarter", "2027-01-21").from).toBe("2026-11-01");
    expect(periodRange("quarter", "2027-05-02").from).toBe("2027-03-01");
    expect(periodRange("year", "2027-01-21").from).toBe("2027-01-01");
  });
});

describe("rates", () => {
  it("percentOf and percentChange avoid dividing by zero", () => {
    expect(percentOf(74, 100)).toBe(74);
    expect(percentOf(1, 0)).toBeNull();
    expect(percentChange(48200, 43000)).toBe(12);
    expect(percentChange(10, 0)).toBeNull();
    expect(percentChange(50, 100)).toBe(-50);
  });
  it("approval rate ignores quotations still waiting", () => {
    expect(
      approvalRate({
        received: 10,
        sent: 10,
        approved: 3,
        declined: 1,
        waiting: 6,
      }),
    ).toBe(75);
    expect(
      approvalRate({
        received: 2,
        sent: 2,
        approved: 0,
        declined: 0,
        waiting: 2,
      }),
    ).toBeNull();
  });
  it("recognises valid periods only", () => {
    expect(isReportPeriod("month")).toBe(true);
    expect(isReportPeriod("decade")).toBe(false);
    expect(isReportPeriod(undefined)).toBe(false);
  });
});

describe("reportToCsv", () => {
  it("lists headline figures and one row per week, quoting where needed", async () => {
    const res = await createFakeReportsRepository().get("month");
    if (!res.ok) throw new Error("fake failed");
    const csv = reportToCsv({
      ...res.data,
      money: [{ label: 'W1, "early"', billed: 1, collected: 2 }],
    });
    expect(csv).toContain("Billed (RM),48200");
    expect(csv).toContain('"W1, ""early""",1,2');
    expect(csv.endsWith("\n")).toBe(true);
  });
});
