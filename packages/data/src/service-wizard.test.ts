import { describe, expect, it } from "vitest";
import type { Category } from "./requests";
import { buildAnswerLines, buildDescription, buildTitle, ownWords, searchServices } from "./service-wizard";

const cats: Category[] = [
  {
    id: "p", name: "Plumbing", keywords: ["plumber", "paip"],
    questions: [{ key: "problem", label: "What is the problem?", type: "single", required: true, options: [
      { v: "Leaking pipe or tap", k: ["bocor", "paip", "leak", "tap"] },
      { v: "Blocked drain or toilet", k: ["tersumbat", "toilet", "tandas"] },
    ] }],
  },
  {
    id: "a", name: "Air-con", keywords: ["aircond", "ac"],
    questions: [{ key: "problem", label: "What is the problem?", type: "single", options: [
      { v: "Not cold or not working", k: ["tak sejuk", "rosak", "aircond"] },
      { v: "Water leaking", k: ["bocor", "menitik"] },
    ] }],
  },
  { id: "y", name: "Yard works", keywords: ["taman", "rumput"], questions: [{ key: "what", label: "What do you need?", type: "multi", options: [{ v: "Grass cutting", k: ["rumput", "grass"] }] }] },
];

describe("searchServices", () => {
  it("finds the plumbing leak first for 'bocor paip'", () => {
    const r = searchServices(cats, "bocor paip");
    expect(r[0]?.label).toBe("Plumbing: Leaking pipe or tap");
    expect(r.some((m) => m.label === "Air-con: Water leaking")).toBe(true);
  });
  it("finds air-con for 'aircond rosak'", () => {
    expect(searchServices(cats, "aircond rosak")[0]?.label).toBe("Air-con: Not cold or not working");
  });
  it("matches a multi word phrase", () => {
    expect(searchServices(cats, "aircond tak sejuk")[0]?.option).toBe("Not cold or not working");
  });
  it("falls back to the service when only the service is named", () => {
    expect(searchServices(cats, "plumber")[0]).toMatchObject({ label: "Plumbing", categoryId: "p" });
  });
  it("returns nothing for gibberish or too short text", () => {
    expect(searchServices(cats, "zzzz")).toEqual([]);
    expect(searchServices(cats, "a")).toEqual([]);
  });
  it("does not match a short keyword inside a longer word", () => {
    expect(searchServices(cats, "aircondition")[0]?.categoryId).toBe("a");
    expect(searchServices(cats, "back")).toEqual([]);
  });
});

describe("answers", () => {
  const qs = cats[0]!.questions!;
  it("builds lines, title and description", () => {
    const lines = buildAnswerLines(qs, { problem: ["Leaking pipe or tap"] });
    expect(lines).toEqual([{ key: "problem", label: "What is the problem?", value: "Leaking pipe or tap" }]);
    expect(buildTitle("Plumbing", lines)).toBe("Plumbing: Leaking pipe or tap");
    expect(buildTitle("Plumbing", [])).toBe("Plumbing request");
    expect(buildDescription("Under the sink", lines)).toBe("Under the sink\n\nWhat is the problem? Leaking pipe or tap");
    expect(buildDescription("", [])).toBe("");
    expect(ownWords(buildDescription("Under the sink", lines), lines)).toBe("Under the sink");
    expect(ownWords(buildDescription("", lines), lines)).toBe("");
    expect(ownWords("Old request text", [])).toBe("Old request text");
  });
});
