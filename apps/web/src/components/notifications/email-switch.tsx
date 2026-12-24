"use client";
import { useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { useT } from "@/lib/i18n/context";

export function EmailSwitch({
  userId,
  email,
  initial,
}: {
  userId: string;
  email: string;
  initial: boolean;
}) {
  const { t } = useT();
  const [on, setOn] = useState(initial);
  const [err, setErr] = useState<string | null>(null);
  async function toggle() {
    const next = !on;
    setOn(next);
    setErr(null);
    const { error } = await createBrowserSupabase()
      .from("notification_prefs")
      .upsert({
        user_id: userId,
        email_enabled: next,
        updated_at: new Date().toISOString(),
      });
    if (error) {
      setOn(!next);
      setErr(t("Could not save. Please try again."));
    }
  }
  return (
    <div className="rounded-2xl border bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">{t("Email me about updates")}</p>
          <p className="truncate text-sm text-muted-foreground">{email}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={t("Email me about updates")}
          onClick={toggle}
          className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? "bg-primary" : "bg-border"}`}
        >
          <span
            className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`}
          />
        </button>
      </div>
      {err ? <p className="mt-2 text-sm text-destructive">{err}</p> : null}
    </div>
  );
}
