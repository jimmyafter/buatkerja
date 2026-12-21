"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { flagExtraWorkSchema } from "@buatkerja/validation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getChangeOrdersRepository } from "@/lib/repositories";

export function FlagExtraWorkForm({ jobId }: { jobId: string }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    const p = flagExtraWorkSchema.safeParse({ description: text });
    if (!p.success) { setMsg(p.error.issues[0]?.message ?? "Describe the extra work."); return; }
    setBusy(true);
    const res = await getChangeOrdersRepository().flagExtraWork(jobId, p.data.description);
    setBusy(false);
    if (!res.ok) { setMsg(res.error.message); return; }
    setMsg("Sent to the office. They will price it and ask the customer.");
    setText(""); router.refresh();
  }
  return (
    <Card className="mt-4 space-y-3">
      <h2 className="font-semibold">Found extra work?</h2>
      <p className="text-sm text-muted-foreground">Tell the office what else is needed. Do not give the customer a price; the office will send one for approval.</p>
      <label htmlFor="flag" className="block text-sm font-semibold">What is needed</label>
      <textarea id="flag" value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={1000} className="w-full rounded-md border-2 border-input bg-background p-3 text-base" />
      {msg ? <p role="status" className="font-medium">{msg}</p> : null}
      <Button variant="outline" disabled={busy} onClick={() => void submit()}>Flag extra work</Button>
    </Card>
  );
}
