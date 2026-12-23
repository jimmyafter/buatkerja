"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ReadyToInvoice } from "@buatkerja/data";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getBillingRepository } from "@/lib/repositories";

export function ReadyToInvoiceList({ rows }: { rows: ReadyToInvoice[] }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function draft(jobId: string) {
    setBusy(true);
    const res = await getBillingRepository().createDraft(jobId);
    setBusy(false);
    if (!res.ok) {
      setMsg(res.error.message);
      return;
    }
    router.push(`/admin/invoices/${res.data.invoiceId}`);
  }
  return (
    <div className="space-y-3">
      {rows.map((r) => (
        <Card
          key={r.jobId}
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">
              {r.jobNo} · {r.customerName}
            </p>
            <p className="font-semibold">{r.title}</p>
            {r.blocker ? (
              <p className="text-sm text-destructive">Not yet: {r.blocker}.</p>
            ) : null}
          </div>
          <Button
            variant="accent"
            disabled={busy || r.blocker !== null}
            onClick={() => void draft(r.jobId)}
          >
            Draft invoice
          </Button>
        </Card>
      ))}
      {msg ? (
        <p role="alert" className="font-medium text-destructive">
          {msg}
        </p>
      ) : null}
    </div>
  );
}
