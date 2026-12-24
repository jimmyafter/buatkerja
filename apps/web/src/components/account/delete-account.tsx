"use client";
import { useState } from "react";
import { callRpc } from "@buatkerja/data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useT } from "@/lib/i18n/context";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { SUPPORT_PHONE, telHref, whatsappHref } from "@/lib/phone";

/** Customers delete their own account. The database checks, anonymises and signs them out. */
export function DeleteAccount() {
  const { t } = useT();
  const [step, setStep] = useState<"idle" | "confirm" | "blocked">("idle");
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blockers, setBlockers] = useState<string[]>([]);

  async function remove() {
    setBusy(true);
    setError(null);
    const supabase = createBrowserSupabase();
    const res = await callRpc(supabase, "delete_my_account", { p_confirm: typed });
    if (!res.ok) {
      setBusy(false);
      setError(t(res.error.message));
      return;
    }
    if (!res.data.ok) {
      setBusy(false);
      setBlockers(res.data.blockers ?? []);
      setStep("blocked");
      return;
    }
    await supabase.auth.signOut();
    window.location.assign("/login?deleted=1");
  }

  return (
    <section className="mt-10 max-w-xl rounded-2xl border-2 border-destructive bg-card p-5">
      <h2 className="text-lg font-bold text-destructive">{t("Delete my account")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {t("Removes your login and personal details. Past invoices stay for our records without your name, because company accounting records must be kept for years. This cannot be undone.")}
      </p>
      {step === "idle" ? (
        <Button type="button" variant="outline" className="mt-4 border-destructive text-destructive" onClick={() => setStep("confirm")}>
          {t("Delete my account")}
        </Button>
      ) : null}
      {step === "confirm" ? (
        <div className="mt-4 space-y-3">
          <label htmlFor="del-confirm" className="block text-sm font-semibold">
            {t("Type DELETE to confirm")}
          </label>
          <Input id="del-confirm" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          {error ? <p role="alert" className="text-sm font-medium text-destructive">{error}</p> : null}
          <div className="flex gap-3">
            <Button type="button" className="bg-destructive text-white hover:bg-destructive/90" disabled={busy || typed !== "DELETE"} onClick={() => void remove()}>
              {busy ? t("Please wait…") : t("Delete my account")}
            </Button>
            <Button type="button" variant="outline" disabled={busy} onClick={() => { setStep("idle"); setTyped(""); setError(null); }}>
              {t("Keep my account")}
            </Button>
          </div>
        </div>
      ) : null}
      {step === "blocked" ? (
        <div className="mt-4 space-y-3">
          <p className="font-semibold">{t("We cannot delete yet")}</p>
          <ul className="list-disc pl-5 text-sm">
            {blockers.map((b) => (<li key={b}>{t(b)}</li>))}
          </ul>
          <p className="text-sm text-muted-foreground">{t("Once these are finished, come back and delete. Need it sooner? The office can help.")}</p>
          <div className="flex gap-3">
            <a className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground" href={telHref(SUPPORT_PHONE)}>{t("Call")}</a>
            <a className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground" href={whatsappHref(SUPPORT_PHONE)}>WhatsApp</a>
            <Button type="button" variant="outline" onClick={() => { setStep("idle"); setTyped(""); }}>{t("Close")}</Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
