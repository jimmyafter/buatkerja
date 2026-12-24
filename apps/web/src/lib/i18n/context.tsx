"use client";
import { createContext, useCallback, useContext, useMemo } from "react";
import { translate, type Lang } from "./core";

type Ctx = { lang: Lang; dict: Record<string, string> };
const I18n = createContext<Ctx>({ lang: "en", dict: {} });

export function LangProvider({ lang, dict, children }: { lang: Lang; dict: Record<string, string>; children: React.ReactNode }) {
  const value = useMemo(() => ({ lang, dict }), [lang, dict]);
  return <I18n.Provider value={value}>{children}</I18n.Provider>;
}

/** For client components: `const { t } = useT();` then `t("Sign in")` or `t("Step {n}", { n: 2 })`. */
export function useT() {
  const { lang, dict } = useContext(I18n);
  const t = useCallback((en: string, vars?: Record<string, string | number>) => translate(dict, en, vars), [dict]);
  return { lang, t };
}
