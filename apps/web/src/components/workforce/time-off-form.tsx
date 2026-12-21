"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TIME_OFF_KINDS, timeOffSchema } from "@buatkerja/validation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { getWorkforceRepository } from "@/lib/repositories";

const KIND_LABEL = { leave: "Leave", unavailable: "Unavailable", training: "Training" } as const;
const selectCls = "min-h-11 w-full rounded-md border-2 border-input bg-background px-3 text-base";

export function TimeOffForm({ workerId }: { workerId: string }) {
  const router = useRouter();
  const [kind, setKind] = useState<string>("leave");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function add() {
    const parsed = timeOffSchema.safeParse({ kind, starts_at: from, ends_at: to, reason });
    if (!parsed.success) { setMsg(parsed.error.issues[0]?.message ?? "Check the details."); return; }
    setBusy(true);
    const res = await getWorkforceRepository().addTimeOff(workerId, parsed.data);
    setBusy(false);
    if (!res.ok) { setMsg(res.error.message); return; }
    setMsg(null); setFrom(""); setTo(""); setReason(""); router.refresh();
  }
  return (
    <Card className="mt-4 space-y-3">
      <h2 className="font-semibold">Add time off</h2>
      <p className="text-sm text-muted-foreground">While someone is away they show a clash when you try to assign them to a job in that window. Times are Malaysia time.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field id="tk" label="Type">
          <select id="tk" value={kind} onChange={(e) => setKind(e.target.value)} className={selectCls}>
            {TIME_OFF_KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
          </select>
        </Field>
        <Field id="tf" label="From"><Input id="tf" type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field id="tt" label="To"><Input id="tt" type="datetime-local" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
      </div>
      <Field id="tr" label="Reason (optional)"><Input id="tr" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} /></Field>
      {msg ? <p role="alert" className="font-medium text-destructive">{msg}</p> : null}
      <Button variant="accent" disabled={busy} onClick={() => void add()}>Add time off</Button>
    </Card>
  );
}
