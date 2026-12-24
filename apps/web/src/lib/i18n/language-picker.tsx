"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronRight, Languages } from "lucide-react";
import { setLanguage } from "./actions";
import type { Lang } from "./core";
import { useT } from "./context";

const NAMES: { id: Lang; label: string }[] = [
  { id: "en", label: "English" },
  { id: "ms", label: "Bahasa Malaysia" },
];

function useChoose() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const choose = (l: Lang) =>
    start(async () => {
      await setLanguage(l);
      router.refresh();
    });
  return { choose, pending };
}

/** Small EN | BM switch for the corner of the sign-in pages. */
export function LanguageSwitch() {
  const { lang } = useT();
  const { choose, pending } = useChoose();
  return (
    <div role="group" aria-label="Language" className="inline-flex rounded-full border-2 border-primary bg-card p-0.5 text-xs font-extrabold">
      {(["en", "ms"] as const).map((l) => (
        <button key={l} type="button" disabled={pending} aria-pressed={lang === l} onClick={() => choose(l)}
          className={`min-h-8 rounded-full px-3 ${lang === l ? "bg-accent" : ""}`}>
          {l === "en" ? "EN" : "BM"}
        </button>
      ))}
    </div>
  );
}

/** The Account page row: shows the current language, opens a small sheet to change it. */
export function LanguageRow() {
  const { lang, t } = useT();
  const { choose, pending } = useChoose();
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState<Lang>(lang);
  return (
    <>
      <button type="button" onClick={() => { setSel(lang); setOpen(true); }}
        className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border bg-card p-4 text-left">
        <span className="flex items-center gap-3"><Languages className="size-5" aria-hidden />
          <span><span className="block font-semibold">{t("Language")}</span>
            <span className="block text-sm text-muted-foreground">{NAMES.find((n) => n.id === lang)?.label}</span></span></span>
        <ChevronRight className="size-5" aria-hidden />
      </button>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-end bg-black/50 sm:items-center sm:justify-center" onClick={() => setOpen(false)}>
          <div className="w-full rounded-t-3xl bg-card p-5 sm:max-w-sm sm:rounded-3xl" role="dialog" aria-label={t("Language")} onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-bold">{t("Language")}</h2>
            <div className="mt-4 space-y-2">
              {NAMES.map((n) => (
                <button key={n.id} type="button" onClick={() => setSel(n.id)}
                  className={`flex min-h-12 w-full items-center justify-between rounded-xl border-2 px-4 font-semibold ${sel === n.id ? "border-primary bg-accent" : "border-border"}`}>
                  {n.label}{sel === n.id ? <Check className="size-5" aria-hidden /> : null}
                </button>
              ))}
            </div>
            <button type="button" disabled={pending}
              onClick={() => { choose(sel); setOpen(false); }}
              className="mt-4 min-h-12 w-full rounded-xl bg-accent font-bold">{t("Save")}</button>
          </div>
        </div>
      ) : null}
    </>
  );
}
