"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getChangeOrdersRepository } from "@/lib/repositories";
import { useT } from "@/lib/i18n/context";

export function ChangeOrderRespondPanel({ id }: { id: string }) {
  const router = useRouter();
  const { t } = useT();
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function go(decision: "approve" | "reject") {
    setBusy(true);
    const res = await getChangeOrdersRepository().respond(id, decision, note.trim() || undefined);
    setBusy(false);
    if (!res.ok) { setMsg(t(res.error.message)); return; }
    setMsg(null); router.refresh();
  }
  return (
    <Card className="mt-4 space-y-3">
      <h2 className="font-semibold">{t("Your decision")}</h2>
      <p className="text-sm text-muted-foreground">{t("We will only do this extra work, and bill it, if you approve.")}</p>
      <label htmlFor="conote" className="block text-sm font-semibold">{t("Comment (optional)")}</label>
      <textarea id="conote" value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={500} className="w-full rounded-md border-2 border-input bg-card p-3 text-base" />
      {msg ? <p role="alert" className="font-medium text-destructive">{msg}</p> : null}
      <div className="flex flex-wrap gap-3">
        <Button variant="accent" disabled={busy} onClick={() => void go("approve")}>{t("Approve extra work")}</Button>
        <Button variant="outline" disabled={busy} onClick={() => void go("reject")}>{t("Decline")}</Button>
      </div>
    </Card>
  );
}
