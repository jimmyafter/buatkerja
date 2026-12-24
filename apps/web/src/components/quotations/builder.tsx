"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  computeItem,
  computeTotals,
  depositAmount,
  formatRM,
  type QuotationVersion,
} from "@buatkerja/data";
import { quotationDraftRefined } from "@buatkerja/validation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { getQuotationsRepository } from "@/lib/repositories";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { listCampaigns, offerLabel, type Campaign } from "@/lib/campaigns";

type DiscKind = "none" | "percent" | "fixed" | "coupon";

interface Row {
  description: string;
  unit: string;
  quantity: string;
  unit_price: string;
  tax_rate: string;
}
const blankRow = (): Row => ({
  description: "",
  unit: "unit",
  quantity: "1",
  unit_price: "",
  tax_rate: "0",
});
const num = (s: string) => (s.trim() === "" ? Number.NaN : Number(s));

export function QuotationBuilder({
  draft,
  promoCode,
}: {
  draft: QuotationVersion;
  /** A code the customer typed on the request form. */
  promoCode?: string | null;
}) {
  const router = useRouter();
  const [validUntil, setValidUntil] = useState(draft.validUntil);
  const [scope, setScope] = useState(draft.scopeSummary);
  const [terms, setTerms] = useState(draft.terms);
  const [depType, setDepType] = useState<"none" | "percent" | "fixed">(
    draft.depositType,
  );
  const [depValue, setDepValue] = useState(
    draft.depositType === "none" ? "" : String(draft.depositValue),
  );
  const startItems = draft.items.filter((i) => !i.isDiscount);
  const [discKind, setDiscKind] = useState<DiscKind>(
    draft.discount ? draft.discount.kind : promoCode ? "coupon" : "none",
  );
  const [discValue, setDiscValue] = useState(
    draft.discount && draft.discount.kind !== "coupon" ? String(draft.discount.value) : "",
  );
  const [discReason, setDiscReason] = useState(
    draft.discount && draft.discount.kind !== "coupon" ? draft.discount.reason : "",
  );
  const [discCode, setDiscCode] = useState(draft.discount?.code ?? promoCode ?? "");
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  useEffect(() => {
    let live = true;
    void listCampaigns(createBrowserSupabase()).then((r) => {
      if (live && r.ok) setCampaigns(r.data.filter((c) => c.status === "active"));
    });
    return () => {
      live = false;
    };
  }, []);
  const [rows, setRows] = useState<Row[]>(
    startItems.length
      ? startItems.map((i) => ({
          description: i.description,
          unit: i.unit,
          quantity: String(i.quantity),
          unit_price: String(i.unit_price),
          tax_rate: String(i.tax_rate),
        }))
      : [blankRow()],
  );
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const parsedRows = rows.map((r) => ({
    quantity: num(r.quantity),
    unit_price: num(r.unit_price),
    tax_rate: num(r.tax_rate),
  }));
  const valid = parsedRows.filter((r) =>
    [r.quantity, r.unit_price, r.tax_rate].every(Number.isFinite),
  );
  const base = computeTotals(valid);
  const couponCampaign = campaigns.find((c) =>
    c.coupons.some((x) => !x.personal && x.status === "active" && x.code === discCode.trim().toUpperCase()),
  );
  const dv = num(discValue);
  let discAmount = 0;
  if (discKind === "percent" && Number.isFinite(dv) && dv > 0)
    discAmount = Math.min(base.subtotal, Math.round(base.subtotal * Math.min(dv, 100)) / 100);
  if (discKind === "fixed" && Number.isFinite(dv) && dv > 0) discAmount = Math.min(base.subtotal, dv);
  if (discKind === "coupon" && couponCampaign) {
    const raw =
      couponCampaign.discountType === "percent"
        ? Math.round(base.subtotal * couponCampaign.discountValue) / 100
        : couponCampaign.discountValue;
    discAmount = Math.min(base.subtotal, couponCampaign.maxDiscount ? Math.min(raw, couponCampaign.maxDiscount) : raw);
  }
  discAmount = Math.round(discAmount * 100) / 100;
  const keep = base.subtotal > 0 ? (base.subtotal - discAmount) / base.subtotal : 1;
  const afterSub = Math.round((base.subtotal - discAmount) * 100) / 100;
  const afterTax = Math.round(base.taxAmount * keep * 100) / 100;
  const totals = { subtotal: afterSub, taxAmount: afterTax, total: Math.round((afterSub + afterTax) * 100) / 100 };

  function set(i: number, k: keyof Row, v: string) {
    setRows((rs) => rs.map((r, n) => (n === i ? { ...r, [k]: v } : r)));
  }

  function parse() {
    const parsed = quotationDraftRefined.safeParse({
      valid_until: validUntil,
      scope_summary: scope,
      terms,
      deposit_type: depType,
      deposit_value: depType === "none" ? 0 : num(depValue),
      discount:
        discKind === "none"
          ? null
          : discKind === "coupon"
            ? { kind: "coupon", code: discCode }
            : { kind: discKind, value: dv, reason: discReason },
      items: rows.map((r) => ({
        description: r.description,
        unit: r.unit,
        quantity: num(r.quantity),
        unit_price: num(r.unit_price),
        tax_rate: num(r.tax_rate),
      })),
    });
    if (parsed.success && discKind === "coupon" && discCode.trim().length < 3) {
      setMsg("Type or choose a coupon code, or choose No discount.");
      return null;
    }
    if (parsed.success && (discKind === "percent" || discKind === "fixed")) {
      if (!Number.isFinite(dv) || dv <= 0) {
        setMsg("Enter the discount.");
        return null;
      }
      if (discReason.trim().length < 3) {
        setMsg("Give a short reason for the discount.");
        return null;
      }
    }
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const line =
        issue && issue.path[0] === "items" && typeof issue.path[1] === "number"
          ? `Line ${issue.path[1] + 1}: `
          : "";
      setMsg(`${line}${issue?.message ?? "Please check the details."}`);
      return null;
    }
    return parsed.data;
  }

  async function save(thenSend: boolean) {
    const data = parse();
    if (!data) return;
    setBusy(true);
    const repo = getQuotationsRepository();
    const saved = await repo.saveDraft(draft.id, data);
    if (!saved.ok) {
      setBusy(false);
      setMsg(`Not saved: ${saved.error.message}`);
      return;
    }
    if (thenSend) {
      const sent = await repo.send(draft.id);
      setBusy(false);
      if (!sent.ok) {
        setMsg(`Saved, but not sent: ${sent.error.message}`);
        return;
      }
      setMsg(null);
      router.refresh();
      return;
    }
    setBusy(false);
    setMsg("Draft saved.");
    router.refresh();
  }

  return (
    <Card className="mt-4 space-y-4">
      <h2 className="font-semibold">Edit draft (version {draft.versionNo})</h2>
      <Field id="valid" label="Valid until">
        <Input
          id="valid"
          type="date"
          value={validUntil}
          onChange={(e) => setValidUntil(e.target.value)}
        />
      </Field>
      <Field
        id="scope"
        label="Scope of work"
        hint="The customer sees this above the price lines."
      >
        <textarea
          id="scope"
          value={scope}
          onChange={(e) => setScope(e.target.value)}
          rows={3}
          maxLength={2000}
          className="w-full rounded-md border-2 border-input bg-card p-3 text-base"
        />
      </Field>

      <div className="space-y-3">
        {rows.map((r, i) => {
          const c = [r.quantity, r.unit_price, r.tax_rate].every((x) =>
            Number.isFinite(num(x)),
          )
            ? computeItem({
                quantity: num(r.quantity),
                unit_price: num(r.unit_price),
                tax_rate: num(r.tax_rate),
              })
            : null;
          return (
            <fieldset key={i} className="space-y-2 rounded-xl border p-3">
              <legend className="px-1 text-sm font-semibold">
                Line {i + 1}
              </legend>
              <Field id={`d${i}`} label="Description">
                <Input
                  id={`d${i}`}
                  value={r.description}
                  maxLength={300}
                  onChange={(e) => set(i, "description", e.target.value)}
                />
              </Field>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Field id={`q${i}`} label="Quantity">
                  <Input
                    id={`q${i}`}
                    inputMode="decimal"
                    value={r.quantity}
                    onChange={(e) => set(i, "quantity", e.target.value)}
                  />
                </Field>
                <Field id={`u${i}`} label="Unit">
                  <Input
                    id={`u${i}`}
                    value={r.unit}
                    maxLength={20}
                    onChange={(e) => set(i, "unit", e.target.value)}
                  />
                </Field>
                <Field
                  id={`p${i}`}
                  label="Price (RM)"
                >
                  <Input
                    id={`p${i}`}
                    inputMode="decimal"
                    value={r.unit_price}
                    onChange={(e) => set(i, "unit_price", e.target.value)}
                  />
                </Field>
                <Field id={`t${i}`} label="Tax %">
                  <Input
                    id={`t${i}`}
                    inputMode="decimal"
                    value={r.tax_rate}
                    onChange={(e) => set(i, "tax_rate", e.target.value)}
                  />
                </Field>
              </div>
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  Line total {c ? formatRM(c.lineTotal) : "—"}
                </p>
                {rows.length > 1 ? (
                  <Button
                    variant="outline"
                    onClick={() =>
                      setRows((rs) => rs.filter((_, n) => n !== i))
                    }
                  >
                    Remove line
                  </Button>
                ) : null}
              </div>
            </fieldset>
          );
        })}
        <Button
          variant="outline"
          onClick={() => setRows((rs) => [...rs, blankRow()])}
        >
          Add line
        </Button>
      </div>

      <fieldset className="space-y-3 rounded-xl border-2 border-foreground p-4">
        <legend className="px-1 font-semibold">Discount</legend>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Discount type">
          {(
            [
              ["none", "No discount"],
              ["percent", "Percentage"],
              ["fixed", "Fixed amount"],
              ["coupon", "Coupon"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={discKind === k}
              onClick={() => setDiscKind(k)}
              className={`min-h-11 rounded-xl px-4 font-semibold ${discKind === k ? "bg-foreground text-background" : "border-2 border-input bg-card"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {discKind === "percent" || discKind === "fixed" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="dval" label={discKind === "percent" ? "Percentage off (%)" : "Amount off (RM)"}>
              <Input id="dval" inputMode="decimal" value={discValue} onChange={(e) => setDiscValue(e.target.value)} />
            </Field>
            <Field id="dreason" label="Reason" hint="Kept in the record, the customer does not see it.">
              <Input id="dreason" value={discReason} maxLength={200} onChange={(e) => setDiscReason(e.target.value)} />
            </Field>
          </div>
        ) : null}
        {discKind === "coupon" ? (
          <div className="space-y-2">
            <Field id="dcode" label="Coupon code">
              <Input id="dcode" value={discCode} maxLength={24} autoCapitalize="characters" onChange={(e) => setDiscCode(e.target.value.toUpperCase())} />
            </Field>
            {promoCode ? <p className="text-sm text-muted-foreground">The customer entered <b>{promoCode}</b> on the request.</p> : null}
            {campaigns.filter((c) => c.coupons.some((x) => !x.personal && x.status === "active")).length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {campaigns.flatMap((c) =>
                  c.coupons
                    .filter((x) => !x.personal && x.status === "active")
                    .map((x) => (
                      <button
                        key={x.id}
                        type="button"
                        onClick={() => setDiscCode(x.code)}
                        className={`min-h-11 rounded-xl px-3 text-sm font-semibold ${discCode === x.code ? "bg-foreground text-background" : "border-2 border-input bg-card"}`}
                      >
                        {x.code} · {offerLabel(c.discountType, c.discountValue)}
                      </button>
                    )),
                )}
              </div>
            ) : null}
            {couponCampaign ? (
              <p className="text-sm text-muted-foreground">
                {couponCampaign.name}: {offerLabel(couponCampaign.discountType, couponCampaign.discountValue)}
                {couponCampaign.maxDiscount ? `, up to ${formatRM(couponCampaign.maxDiscount)}` : ""}. The system checks the limits when you save.
              </p>
            ) : null}
          </div>
        ) : null}
        {discAmount > 0 ? (
          <p className="rounded-lg bg-secondary p-3" aria-live="polite">
            Customer saves <b>{formatRM(discAmount)}</b>. Tax is worked out after the discount.
          </p>
        ) : null}
      </fieldset>

      <Field id="terms" label="Terms (optional)">
        <textarea
          id="terms"
          value={terms}
          onChange={(e) => setTerms(e.target.value)}
          rows={3}
          maxLength={4000}
          className="w-full rounded-md border-2 border-input bg-card p-3 text-base"
        />
      </Field>

      <fieldset className="space-y-3 rounded-xl border-2 border-foreground p-4">
        <legend className="px-1 font-semibold">
          Deposit before work starts
        </legend>
        <p className="text-sm text-muted-foreground">
          The customer sees this on the quotation. A deposit invoice is issued
          when the booking is confirmed. Work is never blocked; the office just
          gets a reminder.
        </p>
        <div
          className="flex flex-wrap gap-2"
          role="radiogroup"
          aria-label="Deposit type"
        >
          {(
            [
              ["none", "No deposit"],
              ["percent", "Percentage"],
              ["fixed", "Fixed amount"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={depType === k}
              onClick={() => setDepType(k)}
              className={`min-h-11 rounded-xl px-4 font-semibold ${depType === k ? "bg-foreground text-background" : "border-2 border-input bg-card"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {depType !== "none" ? (
          <Field
            id="dep"
            label={
              depType === "percent"
                ? "Percentage of the total (%)"
                : "Deposit amount (RM)"
            }
          >
            <Input
              id="dep"
              inputMode="decimal"
              value={depValue}
              onChange={(e) => setDepValue(e.target.value)}
            />
          </Field>
        ) : null}
        {depType !== "none" &&
        Number.isFinite(num(depValue)) &&
        num(depValue) > 0 ? (
          <p className="rounded-lg bg-secondary p-3" aria-live="polite">
            Customer pays{" "}
            <b>
              {formatRM(depositAmount(totals.total, depType, num(depValue)))}
            </b>{" "}
            as a deposit and{" "}
            <b>
              {formatRM(
                totals.total -
                  depositAmount(totals.total, depType, num(depValue)),
              )}
            </b>{" "}
            after the work is checked.
          </p>
        ) : null}
      </fieldset>

      <dl className="ml-auto max-w-xs space-y-1" aria-live="polite">
        {discAmount > 0 ? (
          <div className="flex justify-between">
            <dt>Before discount</dt>
            <dd>{formatRM(base.subtotal)}</dd>
          </div>
        ) : null}
        {discAmount > 0 ? (
          <div className="flex justify-between">
            <dt>Discount</dt>
            <dd>-{formatRM(discAmount)}</dd>
          </div>
        ) : null}
        <div className="flex justify-between">
          <dt>Subtotal</dt>
          <dd>{formatRM(totals.subtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>Tax</dt>
          <dd>{formatRM(totals.taxAmount)}</dd>
        </div>
        <div className="flex justify-between border-t pt-1 text-lg font-semibold">
          <dt>Total</dt>
          <dd>{formatRM(totals.total)}</dd>
        </div>
        <p className="text-xs text-muted-foreground">
          A preview. The saved totals are calculated by the system.
        </p>
      </dl>

      {msg ? (
        <p role="alert" className="font-medium text-destructive">
          {msg}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => void save(false)}
        >
          Save draft
        </Button>
        <Button
          variant="accent"
          disabled={busy}
          onClick={() => void save(true)}
        >
          Save and send to customer
        </Button>
      </div>
    </Card>
  );
}
