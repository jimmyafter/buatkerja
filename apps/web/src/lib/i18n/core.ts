/** Languages the customer screens come in. English text is the key; Malay is looked up from it. */
export const LANGS = ["en", "ms"] as const;
export type Lang = (typeof LANGS)[number];
export const LANG_COOKIE = "bk_lang";

export function isLang(v: unknown): v is Lang {
  return v === "en" || v === "ms";
}

/** Translate an English sentence. A missing Malay entry falls back to English, so nothing is ever blank. */
export function translate(
  dict: Record<string, string>,
  en: string,
  vars?: Record<string, string | number>,
): string {
  let s = dict[en] ?? en;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/** Which language a browser prefers, from its Accept-Language header. */
export function langFromHeader(header: string | null | undefined): Lang {
  const first = (header ?? "").split(",")[0]?.trim().toLowerCase() ?? "";
  return first.startsWith("ms") || first.startsWith("id") ? "ms" : "en";
}
