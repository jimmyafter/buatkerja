"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, ListChecks, HeartHandshake, Languages, type LucideIcon } from "lucide-react";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { ensureAccount } from "@/lib/account/ensure-account";
import { useT } from "@/lib/i18n/context";
import { setLanguage } from "@/lib/i18n/actions";
import type { Lang } from "@/lib/i18n/core";

const SLIDES: { Icon: LucideIcon; title: string; text: string }[] = [
  {
    Icon: ShieldCheck,
    title: "Safe and private",
    text: "Your details stay with us. We never share your number, and no contractors will phone you out of the blue. We only contact you about your own jobs.",
  },
  {
    Icon: ListChecks,
    title: "Simple and managed",
    text: "Tell us what you need in a few taps. We check the job, send one clear quotation and manage the work from start to finish. Nothing starts until you approve.",
  },
  {
    Icon: HeartHandshake,
    title: "Friendly and fair",
    text: "Clear prices before any work starts, with no hidden charges. A real person is a call or WhatsApp away whenever you need help.",
  },
];

/** Three welcome screens, shown once to a new customer. */
export function Welcome({ userId }: { userId: string }) {
  const router = useRouter();
  const { t, lang } = useT();
  // Screen 0 is the language choice; screens 1 to 3 are the welcome slides.
  const [i, setI] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const last = i === SLIDES.length;
  const slide = i > 0 ? SLIDES[i - 1]! : null;

  async function pick(l: Lang) {
    setBusy(true);
    await setLanguage(l);
    router.refresh();
    setBusy(false);
    setI(1);
  }

  async function finish() {
    setBusy(true);
    setError(null);
    const acc = await ensureAccount();
    if (!acc.ok) {
      setBusy(false);
      setError(t("Something went wrong. Please try again."));
      return;
    }
    await createBrowserSupabase()
      .from("profiles")
      .update({ welcome_seen_at: new Date().toISOString() })
      .eq("id", userId);
    router.replace("/portal");
    router.refresh();
  }

  if (!slide) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-accent text-accent-foreground">
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-8 text-center">
          <div className="flex size-40 items-center justify-center rounded-full bg-white">
            <Languages className="size-20" strokeWidth={1.5} aria-hidden />
          </div>
          <h1 className="mt-10 text-3xl font-extrabold tracking-tight">Choose your language</h1>
          <p className="mt-1 text-xl font-bold">Pilih bahasa anda</p>
          <div className="mt-8 w-full space-y-3">
            {([["en", "English"], ["ms", "Bahasa Malaysia"]] as const).map(([id, label]) => (
              <button key={id} type="button" disabled={busy} onClick={() => void pick(id)}
                className={`min-h-14 w-full rounded-2xl bg-black text-lg font-bold text-white disabled:opacity-60 ${lang === id ? "ring-4 ring-white" : ""}`}>
                {label}
              </button>
            ))}
          </div>
          <p className="mt-5 text-sm">You can change this anytime in Account. Anda boleh tukar bila-bila masa di Akaun.</p>
        </div>
      </div>
    );
  }
  const { Icon, title, text } = slide;
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-accent text-accent-foreground">
      <div className="mx-auto flex w-full max-w-md justify-end p-4">
        {!last ? (
          <button type="button" className="min-h-11 px-3 text-sm font-bold" disabled={busy} onClick={() => void finish()}>
            {t("Skip")}
          </button>
        ) : (
          <span className="min-h-11" />
        )}
      </div>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center px-8 text-center">
        <div className="mt-6 flex size-40 items-center justify-center rounded-full bg-white">
          <Icon className="size-20" strokeWidth={1.5} aria-hidden />
        </div>
        <h1 className="mt-10 text-3xl font-extrabold tracking-tight">{t(title)}</h1>
        <p className="mt-4 text-lg leading-relaxed">{t(text)}</p>
      </div>
      <div className="mx-auto w-full max-w-md px-6 pb-8">
        <div className="mb-5 flex justify-center gap-2" aria-hidden>
          {SLIDES.map((sl, k) => (
            <span key={sl.title} className={`h-2 rounded-full transition-all ${k === i - 1 ? "w-6 bg-black" : "w-2 bg-black/30"}`} />
          ))}
        </div>
        {error ? <p role="alert" className="mb-3 text-center text-sm font-bold">{error}</p> : null}
        <button
          type="button"
          disabled={busy}
          onClick={() => (last ? void finish() : setI(i + 1))}
          className="min-h-14 w-full rounded-2xl bg-black text-lg font-bold text-white disabled:opacity-60"
        >
          {busy ? t("Please wait…") : last ? t("Start requesting") : t("Next")}
        </button>
      </div>
    </div>
  );
}
