import type { AnswerLine, Category, ServiceQuestion } from "./requests";

/** Lower case, no punctuation, single spaces. */
export function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\u00c0-\u024f\s-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Does the typed text mention this keyword? Whole words, or a clear prefix of a longer word. */
function hits(query: string, tokens: string[], keyword: string): boolean {
  const kw = normalise(keyword);
  if (!kw) return false;
  if (kw.includes(" ")) return ` ${query} `.includes(` ${kw} `);
  return tokens.some(
    (t) =>
      t === kw ||
      (t.length >= 4 && kw.startsWith(t)) ||
      (kw.length >= 4 && t.startsWith(kw)),
  );
}

export interface ServiceMatch {
  categoryId: string;
  categoryName: string;
  /** The first question's option that matched, when one did. */
  option?: string;
  questionKey?: string;
  label: string;
  score: number;
}

/**
 * Match what a customer typed ("bocor paip", "aircond rosak") to a service and, where possible, the problem.
 * Plain word matching in English and Malay: instant, free and predictable.
 */
export function searchServices(
  categories: Category[],
  text: string,
  limit = 5,
): ServiceMatch[] {
  const query = normalise(text);
  if (query.length < 2) return [];
  const tokens = query.split(" ").filter((t) => t.length >= 2);
  const out: ServiceMatch[] = [];
  for (const c of categories) {
    let catScore = 0;
    for (const k of [c.name, ...(c.keywords ?? [])])
      if (hits(query, tokens, k)) catScore += 1;
    const first = c.questions?.[0];
    let optionHit = false;
    for (const o of first?.options ?? []) {
      let score = 0;
      for (const k of o.k ?? []) if (hits(query, tokens, k)) score += 3;
      for (const w of normalise(o.v).split(" "))
        if (w.length >= 4 && hits(query, tokens, w)) score += 2;
      if (score > 0) {
        optionHit = true;
        out.push({
          categoryId: c.id,
          categoryName: c.name,
          option: o.v,
          questionKey: first?.key ?? "",
          label: `${c.name}: ${o.v}`,
          score: score + catScore,
        });
      }
    }
    if (!optionHit && catScore > 0)
      out.push({
        categoryId: c.id,
        categoryName: c.name,
        label: c.name,
        score: catScore,
      });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

export type WizardAnswers = Record<string, string[]>;

/** The answered questions, in the order they were asked. Empty answers are left out. */
export function buildAnswerLines(
  questions: ServiceQuestion[],
  answers: WizardAnswers,
): AnswerLine[] {
  const lines: AnswerLine[] = [];
  for (const q of questions) {
    const v = (answers[q.key] ?? [])
      .map((x) => x.trim())
      .filter(Boolean)
      .join(", ");
    if (v) lines.push({ key: q.key, label: q.label.replace(/\s*\(optional\)\s*$/i, ""), value: v });
  }
  return lines;
}

/** "Plumbing: Leaking pipe or tap". Falls back to the service name alone. */
export function buildTitle(categoryName: string, lines: AnswerLine[]): string {
  const main = lines[0]?.value;
  const t = main ? `${categoryName}: ${main}` : `${categoryName} request`;
  return t.length > 120 ? `${t.slice(0, 117)}...` : t;
}

/** The customer's own words first, then the answers as plain lines, so every screen can show it. */
export function buildDescription(note: string, lines: AnswerLine[]): string {
  const facts = lines.map((l) => `${l.label} ${l.value}`).join("\n");
  const n = note.trim();
  const text = [n, facts].filter(Boolean).join("\n\n");
  return text.slice(0, 4000);
}

/** The customer's own words, without the answer lines `buildDescription` added at the end. */
export function ownWords(description: string, lines: AnswerLine[]): string {
  if (lines.length === 0) return description;
  const facts = lines.map((l) => `${l.label} ${l.value}`).join("\n");
  const d = description.trimEnd();
  return d.endsWith(facts) ? d.slice(0, d.length - facts.length).trim() : description;
}
