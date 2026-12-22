"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { quotationActionsFor, type QuotationAction, type QuotationDetail } from "@buatkerja/data";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getQuotationsRepository } from "@/lib/repositories";

/** Actions on the newest version that are not editing: create/revise, withdraw, record an offline decision. */
export function StaffPanel({ requestId, detail }: { requestId: string; detail: QuotationDetail | null }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const latest = detail?.versions[detail.versions.length - 1];
  const actions: QuotationAction[] = latest ? quotationActionsFor(latest.status) : ["revise"];

  async function run(fn: () => Promise<{ ok: boolean; error?: { message: string } }>) {
    setBusy(true);
    const res = await fn();
    setBusy(false);
    if (!res.ok) { setMsg(res.error?.message ?? "Something went wrong."); return; }
    setMsg(null); setNote(""); router.refresh();
  }
  const repo = getQuotationsRepository();

  if (actions.length === 0 || (latest?.status === "draft")) return null;
  return (
    <Card className="mt-4 space-y-3">
      <h2 className="font-semibold">Actions</h2>
      {latest?.status === "sent" ? (
        <>
          <p className="text-sm text-muted-foreground">Revise and edit makes a new draft from this version. The customer keeps seeing the current version until you send the new one, which replaces it and tells them.</p>
          <label htmlFor="qnote" className="block text-sm font-semibold">Note (needed to withdraw, or to record a decision the customer gave outside the portal: who, which channel, when)</label>
          <textarea id="qnote" value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={500} className="w-full rounded-md border-2 border-input bg-background p-3 text-base" />
        </>
      ) : null}
      {msg ? <p role="alert" className="font-medium text-destructive">{msg}</p> : null}
      <div className="flex flex-wrap gap-3">
        {actions.includes("revise") ? (
          <Button variant="accent" disabled={busy} onClick={() => void run(() => repo.startDraft(requestId))}>{latest?.status === "sent" ? "Revise and edit" : latest ? "Write a new version" : "Start quotation"}</Button>
        ) : null}
        {latest && actions.includes("withdraw") ? (
          <Button variant="outline" disabled={busy} onClick={() => note.trim().length < 3 ? setMsg("Write a reason first.") : void run(() => repo.withdraw(latest.id, note.trim()))}>Withdraw</Button>
        ) : null}
        {latest && actions.includes("record_response") ? (
          <>
            <Button variant="outline" disabled={busy} onClick={() => void run(() => repo.recordResponse(latest.id, "approve", note.trim()))}>Record: customer approved</Button>
            <Button variant="outline" disabled={busy} onClick={() => void run(() => repo.recordResponse(latest.id, "reject", note.trim()))}>Record: customer declined</Button>
          </>
        ) : null}
      </div>
    </Card>
  );
}
