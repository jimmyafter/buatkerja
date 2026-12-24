"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useT } from "@/lib/i18n/context";
import { createBrowserSupabase } from "@/lib/supabase/browser";

const PHONE = /^\+?[0-9 -]{8,16}$/;

export function EditPhone({ userId, phone }: { userId: string; phone: string }) {
  const router = useRouter();
  const { t } = useT();
  const [editing, setEditing] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = String(new FormData(e.currentTarget).get("phone") ?? "").trim();
    if (!PHONE.test(value)) {
      setMsg(t("Enter a valid number, e.g. 012-345 6789"));
      return;
    }
    setBusy(true);
    const { error } = await createBrowserSupabase().from("profiles").update({ phone: value }).eq("id", userId);
    setBusy(false);
    if (error) {
      setMsg(t("Could not save. Please try again."));
      return;
    }
    setEditing(false);
    setMsg(null);
    router.refresh();
  }

  if (!editing) {
    return (
      <span className="inline-flex items-center gap-3">
        <span>{phone || t("Not added")}</span>
        <button type="button" className="text-sm font-semibold underline" onClick={() => setEditing(true)}>
          {phone ? t("Change") : t("Add")}
        </button>
      </span>
    );
  }
  return (
    <form onSubmit={save} noValidate className="mt-1 flex flex-wrap items-start gap-2">
      <Input name="phone" type="tel" defaultValue={phone} autoComplete="tel" className="max-w-56" />
      <Button type="submit" variant="accent" disabled={busy}>{busy ? t("Saving…") : t("Save")}</Button>
      <Button type="button" variant="outline" onClick={() => { setEditing(false); setMsg(null); }}>{t("Cancel")}</Button>
      {msg ? <p role="alert" className="w-full text-sm font-medium text-destructive">{msg}</p> : null}
    </form>
  );
}
