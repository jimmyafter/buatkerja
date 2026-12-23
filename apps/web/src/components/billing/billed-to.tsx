"use client";
import { useState } from "react";
import { formatRM, outstanding, type InvoiceDetail } from "@buatkerja/data";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ContactButtons } from "@/components/ui/contact-buttons";
import { whatsappHref } from "@/lib/phone";

/** Staff: who this invoice is for, how to reach them, and a way to send them the invoice link. */
export function BilledTo({ inv }: { inv: InvoiceDetail }) {
  const [copied, setCopied] = useState(false);
  const b = inv.billedTo;
  if (!b) return null;
  const link = typeof window === "undefined" ? "" : `${window.location.origin}/portal/invoices/${inv.id}`;
  const text = `Hi ${b.name}, here is your invoice${inv.invoiceNo ? ` ${inv.invoiceNo}` : ""} from buatkerja (${formatRM(outstanding(inv))} to pay). Open it to see how to pay: `;
  const open = inv.status === "issued" || inv.status === "partially_paid";

  async function share() {
    const url = `${window.location.origin}/portal/invoices/${inv.id}`;
    if (navigator.share) {
      try { await navigator.share({ title: inv.invoiceNo ?? "Invoice", text, url }); return; } catch { /* cancelled */ }
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  return (
    <Card className="mb-4 space-y-2">
      <p className="text-sm text-muted-foreground">Billed to</p>
      <p className="text-lg font-bold">{b.name}</p>
      {b.address ? <p>{b.address}</p> : null}
      {b.email ? <p className="text-sm">{b.email}</p> : null}
      {b.phone ? <ContactButtons phone={b.phone} /> : <p className="text-sm text-muted-foreground">No phone number on file.</p>}
      {open ? (
        <div className="flex flex-wrap gap-2 border-t pt-3">
          <Button variant="accent" onClick={() => void share()}>{copied ? "Link copied" : "Share invoice"}</Button>
          {b.phone ? (
            <a
              href={`${whatsappHref(b.phone)}?text=${encodeURIComponent(text + link)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center rounded-full border bg-card px-5 font-semibold hover:bg-secondary"
            >
              Send on WhatsApp
            </a>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
