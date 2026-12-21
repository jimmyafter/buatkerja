"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { computeItem, computeTotals, formatRM, type ChangeOrderDetail } from "@buatkerja/data";
import { changeOrderDraftSchema } from "@buatkerja/validation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { getChangeOrdersRepository } from "@/lib/repositories";

interface Row { description: string; unit: string; quantity: string; unit_price: string; tax_rate: string }
const blankRow = (): Row => ({ description: "", unit: "unit", quantity: "1", unit_price: "", tax_rate: "0" });
const num = (s: string) => (s.trim() === "" ? Number.NaN : Number(s));
const areaCls = "w-full rounded-md border-2 border-input bg-background p-3 text-base";

export function ChangeOrderBuilder({ co }: { co: ChangeOrderDetail }) {
  const router = useRouter();
  const [title, setTitle] = useState(co.title);
  const [description, setDescription] = useState(co.description);
  const [rows, setRows] = useState<Row[]>(
    co.items.length
      ? co.items.map((i) => ({ description: i.description, unit: i.unit, quantity: String(i.quantity), unit_price: String(i.unit_price), tax_rate: String(i.tax_rate) }))
      : [blankRow()],
  );
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const valid = rows.map((r) => ({ quantity: num(r.quantity), unit_price: num(r.unit_price), tax_rate: num(r.tax_rate) })).filter((r) => [r.quantity, r.unit_price, r.tax_rate].every(Number.isFinite));
  const totals = computeTotals(valid);
  const set = (i: number, k: keyof Row, v: string) => setRows((rs) => rs.map((r, n) => (n === i ? { ...r, [k]: v } : r)));

  async function save(thenSend: boolean) {
    const parsed = changeOrderDraftSchema.safeParse({
      title, description,
      items: rows.map((r) => ({ description: r.description, unit: r.unit, quantity: num(r.quantity), unit_price: num(r.unit_price), tax_rate: num(r.tax_rate) })),
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const line = issue && issue.path[0] === "items" && typeof issue.path[1] === "number" ? `Line ${issue.path[1] + 1}: ` : "";
      setMsg(`${line}${issue?.message ?? "Please check the details."}`);
      return;
    }
    setBusy(true);
    const repo = getChangeOrdersRepository();
    const saved = await repo.saveDraft(co.id, parsed.data);
    if (!saved.ok) { setBusy(false); setMsg(`Not saved: ${saved.error.message}`); return; }
    if (thenSend) {
      const sent = await repo.send(co.id);
      setBusy(false);
      if (!sent.ok) { setMsg(`Saved, but not sent: ${sent.error.message}`); return; }
      setMsg(null); router.refresh(); return;
    }
    setBusy(false); setMsg("Draft saved."); router.refresh();
  }

  return (
    <Card className="mt-4 space-y-4">
      <h2 className="font-semibold">Edit extra work</h2>
      <Field id="cotitle" label="Title"><Input id="cotitle" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} /></Field>
      <Field id="codesc" label="What needs doing" hint="The customer sees this above the price lines.">
        <textarea id="codesc" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={2000} className={areaCls} />
      </Field>
      <div className="space-y-3">
        {rows.map((r, i) => {
          const c = [r.quantity, r.unit_price, r.tax_rate].every((x) => Number.isFinite(num(x))) ? computeItem({ quantity: num(r.quantity), unit_price: num(r.unit_price), tax_rate: num(r.tax_rate) }) : null;
          return (
            <fieldset key={i} className="space-y-2 rounded-xl border p-3">
              <legend className="px-1 text-sm font-semibold">Line {i + 1}</legend>
              <Field id={`cd${i}`} label="Description"><Input id={`cd${i}`} value={r.description} maxLength={300} onChange={(e) => set(i, "description", e.target.value)} /></Field>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Field id={`cq${i}`} label="Quantity"><Input id={`cq${i}`} inputMode="decimal" value={r.quantity} onChange={(e) => set(i, "quantity", e.target.value)} /></Field>
                <Field id={`cu${i}`} label="Unit"><Input id={`cu${i}`} value={r.unit} maxLength={20} onChange={(e) => set(i, "unit", e.target.value)} /></Field>
                <Field id={`cp${i}`} label="Price (RM)"><Input id={`cp${i}`} inputMode="decimal" value={r.unit_price} onChange={(e) => set(i, "unit_price", e.target.value)} /></Field>
                <Field id={`ct${i}`} label="Tax %"><Input id={`ct${i}`} inputMode="decimal" value={r.tax_rate} onChange={(e) => set(i, "tax_rate", e.target.value)} /></Field>
              </div>
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">Line total {c ? formatRM(c.lineTotal) : "—"}</p>
                {rows.length > 1 ? <Button variant="outline" onClick={() => setRows((rs) => rs.filter((_, n) => n !== i))}>Remove line</Button> : null}
              </div>
            </fieldset>
          );
        })}
        <Button variant="outline" onClick={() => setRows((rs) => [...rs, blankRow()])}>Add line</Button>
      </div>
      <dl className="ml-auto max-w-xs space-y-1" aria-live="polite">
        <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatRM(totals.subtotal)}</dd></div>
        <div className="flex justify-between"><dt>Tax</dt><dd>{formatRM(totals.taxAmount)}</dd></div>
        <div className="flex justify-between border-t pt-1 text-lg font-semibold"><dt>Total</dt><dd>{formatRM(totals.total)}</dd></div>
        <p className="text-xs text-muted-foreground">A preview. The saved totals are calculated by the system.</p>
      </dl>
      {msg ? <p role="alert" className="font-medium text-destructive">{msg}</p> : null}
      <div className="flex flex-wrap gap-3">
        <Button variant="outline" disabled={busy} onClick={() => void save(false)}>Save draft</Button>
        <Button variant="accent" disabled={busy} onClick={() => void save(true)}>Save and send to customer</Button>
      </div>
    </Card>
  );
}
