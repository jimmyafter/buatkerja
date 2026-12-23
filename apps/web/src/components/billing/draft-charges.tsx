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
  const [editing, setEditing] = useState<number | null>(null);
  const [ed, setEd] = useState({ desc: "", qty: "", price: "", tax: "", reason: "" });
  if (inv.status !== "draft") return null;
  const lines = inv.items.filter((l) => l.unit !== "deposit");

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
  function startEdit(l: (typeof lines)[number]) {
    setEditing(l.position);
    setMsg(null);
    setEd({ desc: l.description, qty: String(l.quantity), price: String(l.unitPrice), tax: String(l.taxRate), reason: "" });
  }
  async function saveEdit() {
    const q = Number(ed.qty);
    const p = Number(ed.price);
    const t = Number(ed.tax);
    if (ed.desc.trim().length < 2) return setMsg("Enter a description.");
    if (!(q > 0)) return setMsg("Quantity must be more than 0.");
    if (ed.price.trim() === "" || !Number.isFinite(p)) return setMsg("Enter the price.");
    if (!Number.isFinite(t) || t < 0 || t > 100) return setMsg("Tax must be between 0 and 100.");
    if (ed.reason.trim().length < 3) return setMsg("Write why you are changing this line.");
    setBusy(true);
    const res = await getBillingRepository().editLine(
      inv.id,
      editing ?? 0,
      { description: ed.desc.trim(), quantity: q, unitPrice: p, taxRate: t },
      ed.reason.trim(),
    );
    setBusy(false);
    if (!res.ok) return setMsg(res.error.message);
    setMsg(null);
    setEditing(null);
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
      <h2 className="font-semibold">Edit lines, add charges or discounts</h2>
      <p className="text-sm text-muted-foreground">Any line can be changed while the invoice is a draft. Each change needs a reason, is logged, and the line shows as (edited).</p>
      <ul className="space-y-2">
        {lines.map((l) => (
          <li key={l.position} className="rounded-xl border p-3 text-sm">
            {editing === l.position ? (
              <div className="space-y-3">
                <Field id="ed-desc" label="Description"><Input id="ed-desc" value={ed.desc} maxLength={200} onChange={(e) => setEd({ ...ed, desc: e.target.value })} /></Field>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field id="ed-qty" label="Quantity"><Input id="ed-qty" inputMode="decimal" value={ed.qty} onChange={(e) => setEd({ ...ed, qty: e.target.value })} /></Field>
                  <Field id="ed-price" label="Price per unit (RM)"><Input id="ed-price" inputMode="decimal" value={ed.price} onChange={(e) => setEd({ ...ed, price: e.target.value })} /></Field>
                  <Field id="ed-tax" label="Tax (%)"><Input id="ed-tax" inputMode="decimal" value={ed.tax} onChange={(e) => setEd({ ...ed, tax: e.target.value })} /></Field>
                </div>
                <Field id="ed-reason" label="Reason for the change" hint="Kept in the log. Not shown to the customer."><Input id="ed-reason" value={ed.reason} maxLength={300} onChange={(e) => setEd({ ...ed, reason: e.target.value })} /></Field>
                <div className="flex gap-2">
                  <Button variant="accent" disabled={busy} onClick={() => void saveEdit()}>Save change</Button>
                  <Button variant="outline" onClick={() => { setEditing(null); setMsg(null); }}>Cancel</Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>{l.description}{l.edited ? " (edited)" : ""} · {l.quantity} × {formatRM(l.unitPrice)} · {formatRM(l.lineTotal)}</span>
                <span className="flex gap-2">
                  <Button variant="outline" disabled={busy} onClick={() => startEdit(l)}>Edit</Button>
                  {l.source === "adjustment" ? <Button variant="outline" disabled={busy} onClick={() => void remove(l.position)}>Remove</Button> : null}
                </span>
              </div>
            )}
          </li>
        ))}
      </ul>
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
