"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import type { RequestStatus } from "@buatkerja/db-types";
import { reviewActionsFor, type ReviewAction } from "@buatkerja/data";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getRequestsRepository } from "@/lib/repositories";

const LABEL: Record<ReviewAction, string> = { start_review: "Start review", request_info: "Ask customer for info", reject: "Decline request" };
const NEEDS_NOTE: Record<ReviewAction, boolean> = { start_review: false, request_info: true, reject: true };

export function ReviewPanel({ id, status }: { id: string; status: RequestStatus }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const actions = reviewActionsFor(status);
  const quotable = status === "under_review" || status === "quoted";
  const bookable = status === "approved";
  if (actions.length === 0 && !quotable && !bookable) return null;

  async function run(a: ReviewAction) {
    if (NEEDS_NOTE[a] && note.trim().length < 3) { setMsg("Write a note for the customer first (at least 3 characters)."); return; }
    setBusy(true);
    const res = await getRequestsRepository().review(id, a, note.trim() || undefined);
    setBusy(false);
    if (!res.ok) { setMsg(res.error.message); return; }
    setMsg(null); setNote("");
    router.refresh();
  }

  return (
    <Card className="mt-4 space-y-3">
      <h2 className="font-semibold">Review</h2>
      <label htmlFor="note" className="block text-sm font-semibold">Note to customer (required to ask for info or decline)</label>
      <textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={1000} className="w-full rounded-md border-2 border-input bg-background p-3 text-base" />
      {msg ? <p role="alert" className="font-medium text-destructive">{msg}</p> : null}
      <div className="flex flex-wrap gap-3">
        {quotable ? <Link href={`/admin/quotations/${id}`} className="inline-flex min-h-11 items-center rounded-md bg-accent px-4 font-semibold text-accent-foreground">Open quotation</Link> : null}
        {bookable ? <Link href={`/admin/bookings/new/${id}`} className="inline-flex min-h-11 items-center rounded-md bg-accent px-4 font-semibold text-accent-foreground">Schedule booking</Link> : null}
        {actions.map((a) => (
          <Button key={a} variant={a === "reject" ? "destructive" : a === "start_review" ? "accent" : "outline"} disabled={busy} onClick={() => void run(a)}>{LABEL[a]}</Button>
        ))}
      </div>
    </Card>
  );
}
