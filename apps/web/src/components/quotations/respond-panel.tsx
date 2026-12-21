"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getQuotationsRepository } from "@/lib/repositories";

export function RespondPanel({ versionId }: { versionId: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function go(decision: "approve" | "reject") {
    setBusy(true);
    const res = await getQuotationsRepository().respond(versionId, decision, note.trim() || undefined);
    setBusy(false);
    if (!res.ok) { setMsg(res.error.message); return; }
    setMsg(null); router.refresh();
  }

  return (
    <Card className="mt-4 space-y-3">
      <h2 className="font-semibold">Your decision</h2>
      <label htmlFor="rnote" className="block text-sm font-semibold">Comment (optional)</label>
      <textarea id="rnote" value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={500} className="w-full rounded-md border-2 border-input bg-background p-3 text-base" />
      {msg ? <p role="alert" className="font-medium text-destructive">{msg}</p> : null}
      <div className="flex flex-wrap gap-3">
        <Button variant="accent" disabled={busy} onClick={() => void go("approve")}>Approve quotation</Button>
        <Button variant="outline" disabled={busy} onClick={() => void go("reject")}>Decline</Button>
      </div>
    </Card>
  );
}
