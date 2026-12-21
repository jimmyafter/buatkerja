"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { changeOrderActionsFor, type ChangeOrderDetail } from "@buatkerja/data";
import { reasonSchema } from "@buatkerja/validation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getChangeOrdersRepository } from "@/lib/repositories";
import { ChangeOrderBuilder } from "./co-builder";

const areaCls = "w-full rounded-md border-2 border-input bg-background p-3 text-base";

export function ChangeOrderStaffPanel({ co }: { co: ChangeOrderDetail }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const actions = changeOrderActionsFor(co.status);
  const repo = getChangeOrdersRepository();
  if (actions.length === 0) return null;

  async function run(fn: () => Promise<{ ok: boolean; error?: { message: string } }>) {
    setBusy(true);
    const res = await fn();
    setBusy(false);
    if (!res.ok) { setMsg(res.error?.message ?? "Something went wrong."); return; }
    setMsg(null); setNote(""); router.refresh();
  }
  function reason(): string | null {
    const r = reasonSchema.safeParse({ reason: note });
    if (!r.success) { setMsg(r.error.issues[0]?.message ?? "Give a reason."); return null; }
    return r.data.reason;
  }
  function recorded(decision: "approve" | "reject") {
    if (note.trim().length < 10) { setMsg("Write what the customer told you (at least 10 characters)."); return; }
    void run(() => repo.recordResponse(co.id, decision, note.trim()));
  }

  return (
    <>
      {actions.includes("edit") ? <ChangeOrderBuilder co={co} /> : null}
      <Card className="mt-4 space-y-3">
        <h2 className="font-semibold">Actions</h2>
        <label htmlFor="conote" className="block text-sm font-semibold">
          {actions.includes("record_response") ? "Note (what the customer said, or why you are withdrawing)" : "Reason for withdrawing"}
        </label>
        <textarea id="conote" value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={500} className={areaCls} />
        {msg ? <p role="alert" className="font-medium text-destructive">{msg}</p> : null}
        <div className="flex flex-wrap gap-3">
          {actions.includes("send") ? <Button variant="accent" disabled={busy} onClick={() => void run(() => repo.send(co.id))}>Send to customer</Button> : null}
          {actions.includes("record_response") ? (
            <>
              <Button variant="outline" disabled={busy} onClick={() => recorded("approve")}>Record: customer approved</Button>
              <Button variant="outline" disabled={busy} onClick={() => recorded("reject")}>Record: customer declined</Button>
            </>
          ) : null}
          {actions.includes("withdraw") ? (
            <Button variant="outline" disabled={busy} onClick={() => { const r = reason(); if (r) void run(() => repo.withdraw(co.id, r)); }}>Withdraw</Button>
          ) : null}
        </div>
      </Card>
    </>
  );
}
