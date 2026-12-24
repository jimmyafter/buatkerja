"use client";
import { useState } from "react";
import { callRpc } from "@buatkerja/data";
import { Button } from "@/components/ui/button";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { useT } from "@/lib/i18n/context";

/** A customer who is already signed in opens the link: add this quotation to their own account. */
export function ClaimButton({ token, fallback }: { token: string; fallback: string }) {
  const [busy, setBusy] = useState(false);
  const { t } = useT();
  const [msg, setMsg] = useState<string | null>(null);
  async function go() {
    setBusy(true);
    const res = await callRpc(createBrowserSupabase(), "claim_customer_invite", { p_token: token });
    if (!res.ok) { setBusy(false); setMsg(res.error.message); return; }
    window.location.assign(res.data ? `/portal/quotations/${res.data}` : fallback);
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">{t("You are signed in. Add this quotation to your account to review and approve it.")}</p>
      <Button variant="accent" className="w-full" disabled={busy} onClick={() => void go()}>{busy ? t("Please wait…") : t("Add to my account")}</Button>
      {msg ? <p role="alert" className="text-sm font-medium text-destructive">{msg}</p> : null}
    </div>
  );
}
