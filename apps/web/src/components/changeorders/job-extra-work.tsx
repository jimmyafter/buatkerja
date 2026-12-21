"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ChangeOrderSummary, FlaggedWork } from "@buatkerja/data";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getChangeOrdersRepository } from "@/lib/repositories";
import { ChangeOrderList } from "./co-list";

/** Admin job page: flags from workers, with Create/Dismiss, plus the job's change orders. */
export function JobExtraWork({ jobId, flags, orders, canRaise }: { jobId: string; flags: FlaggedWork[]; orders: ChangeOrderSummary[]; canRaise: boolean }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState("");
  const open = flags.filter((f) => f.status === "open");
  const repo = getChangeOrdersRepository();

  async function create(flag?: FlaggedWork) {
    const t = (flag ? flag.description.slice(0, 80) : title).trim();
    if (t.length < 3) { setMsg("Give the extra work a title (at least 3 characters)."); return; }
    setBusy(true);
    const res = await repo.create(jobId, { title: t, description: flag?.description, sourceFlagId: flag?.id });
    setBusy(false);
    if (!res.ok) { setMsg(res.error.message); return; }
    setMsg(null); setTitle("");
    router.push(`/admin/change-orders/${res.data.changeOrderId}`);
  }
  async function dismiss(id: string) {
    setBusy(true);
    const res = await repo.dismissFlag(id);
    setBusy(false);
    if (!res.ok) { setMsg(res.error.message); return; }
    setMsg(null); router.refresh();
  }

  return (
    <section className="mt-6 space-y-3" aria-labelledby="extra-work">
      <h2 id="extra-work" className="text-lg font-semibold">Extra work</h2>
      {open.length > 0 ? (
        <ul className="space-y-3">
          {open.map((f) => (
            <li key={f.id}>
              <Card className="space-y-2">
                <p className="text-sm text-muted-foreground">Flagged by {f.raisedByName}</p>
                <p className="whitespace-pre-wrap">{f.description}</p>
                {canRaise ? (
                  <div className="flex flex-wrap gap-3">
                    <Button variant="accent" disabled={busy} onClick={() => void create(f)}>Create change order</Button>
                    <Button variant="outline" disabled={busy} onClick={() => void dismiss(f.id)}>Dismiss</Button>
                  </div>
                ) : null}
              </Card>
            </li>
          ))}
        </ul>
      ) : null}
      {orders.length > 0 ? <ChangeOrderList rows={orders} href={(c) => `/admin/change-orders/${c.id}`} /> : open.length === 0 ? <p className="text-sm text-muted-foreground">No extra work on this job.</p> : null}
      {canRaise ? (
        <Card className="flex flex-wrap items-end gap-3">
          <div className="min-w-48 flex-1">
            <label htmlFor="newco" className="block text-sm font-semibold">Raise a change order</label>
            <Input id="newco" value={title} maxLength={200} placeholder="Title, e.g. Replace damaged pipe" onChange={(e) => setTitle(e.target.value)} />
          </div>
          <Button variant="outline" disabled={busy} onClick={() => void create()}>Create</Button>
        </Card>
      ) : null}
      {msg ? <p role="alert" className="font-medium text-destructive">{msg}</p> : null}
      <p className="text-sm"><Link className="underline" href="/admin/change-orders">All extra work</Link></p>
    </section>
  );
}
