"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatRM, type InvoiceDetail } from "@buatkerja/data";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { getBillingRepository } from "@/lib/repositories";

/** Draft invoices only: add an extra charge or a discount before the invoice is issued. Lines from the quotation cannot be changed. */
export function DraftCharges({ inv }: { inv: InvoiceDetail }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"charge" | "discount">("charge");
  const [desc, setDesc] = useState("");
  const [qty, setQty] = useState("1");
  const [price, setPrice] = useState("");
  const [tax, setTax] = useState("0");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (inv.status !== "draft") return null;
  const mine = inv.items.filter((l) => l.source === "adjustment" && l.unit !== "deposit");

  async function add() {
    const q = Number(qty);
    const p = Number(price);
    const t = Number(tax);
    if (desc.trim().length < 2) return setMsg("Describe the charge, e.g. Extra materials.");
    if (!(q > 0)) return setMsg("Quantity must be more than 0.");
    if (price.trim() === "" || !Number.isFinite(p) || p <= 0) return setMsg("Enter the amount as a positive number.");
    if (!Number.isFinite(t) || t < 0 || t > 100) return setMsg("Tax must be between 0 and 100.");
    setBusy(true);
    const res = await getBillingRepository().addCharge(inv.id, {
      description: desc.trim(),
      quantity: q,
      unitPrice: kind === "discount" ? -p : p,
      taxRate: t,
    });
    setBusy(false);
    if (!res.ok) return setMsg(res.error.message);
    setMsg(null); setDesc(""); setQty("1"); setPrice(""); setOpen(false);
    router.refresh();
  }
  async function remove(position: number) {
    setBusy(true);
    const res = await getBillingRepository().removeCharge(inv.id, position);
    setBusy(false);
    if (!res.ok) return setMsg(res.error.message);
    setMsg(null);
    router.refresh();
  }

  return (
    <Card className="mt-4 space-y-3">
      <h2 className="font-semibold">Extra charges and discounts</h2>
      {mine.length ? (
        <ul className="space-y-2">
          {mine.map((l) => (
            <li key={l.position} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>{l.description} · {formatRM(l.lineTotal)}</span>
              <Button variant="outline" disabled={busy} onClick={() => void remove(l.position)}>Remove</Button>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted-foreground">None added. Lines from the quotation and approved extra work cannot be changed here.</p>}
      {open ? (
        <div className="space-y-3 border-t pt-3">
          <div className="flex gap-2">
            {(["charge", "discount"] as const).map((k) => (
              <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`min-h-10 rounded-full border px-4 text-sm font-semibold ${kind === k ? "bg-accent text-accent-foreground" : "bg-card"}`}>{k === "charge" ? "Extra charge" : "Discount"}</button>
            ))}
          </div>
          <Field id="ch-desc" label="Description"><Input id="ch-desc" value={desc} maxLength={200} onChange={(e) => setDesc(e.target.value)} /></Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field id="ch-qty" label="Quantity"><Input id="ch-qty" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} /></Field>
            <Field id="ch-price" label={kind === "discount" ? "Discount per unit (RM)" : "Price per unit (RM)"}><Input id="ch-price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
            <Field id="ch-tax" label="Tax (%)"><Input id="ch-tax" inputMode="decimal" value={tax} onChange={(e) => setTax(e.target.value)} /></Field>
          </div>
          <div className="flex gap-2">
            <Button variant="accent" disabled={busy} onClick={() => void add()}>{kind === "discount" ? "Add discount" : "Add charge"}</Button>
            <Button variant="outline" onClick={() => { setOpen(false); setMsg(null); }}>Cancel</Button>
          </div>
        </div>
      ) : <Button variant="outline" onClick={() => setOpen(true)}>+ Add a charge or discount</Button>}
      {msg ? <p role="alert" className="text-sm font-medium text-destructive">{msg}</p> : null}
    </Card>
  );
}
