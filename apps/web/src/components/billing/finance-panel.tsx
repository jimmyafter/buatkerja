"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  invoiceActionsFor,
  outstanding,
  PAYMENT_METHOD_LABEL,
  paymentProblem,
  type InvoiceDetail,
} from "@buatkerja/data";
import {
  PAYMENT_METHODS,
  paymentSchema,
  reasonSchema,
} from "@buatkerja/validation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { getBillingRepository, todayMY } from "@/lib/repositories";

const selectCls =
  "min-h-11 w-full rounded-md border-2 border-input bg-card px-3 text-base";
const areaCls = "w-full rounded-md border-2 border-input bg-card p-3 text-base";

export function FinancePanel({ inv }: { inv: InvoiceDetail }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [due, setDue] = useState("");
  const [reason, setReason] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<string>("bank_transfer");
  const [reference, setReference] = useState("");
  const [paidOn, setPaidOn] = useState(todayMY());
  const actions = invoiceActionsFor(inv.status);
  const openPayments = inv.payments.filter((p) => !p.voidedAt);
  const repo = getBillingRepository();

  async function run(
    fn: () => Promise<{ ok: boolean; error?: { message: string } }>,
    after?: () => void,
  ) {
    setBusy(true);
    const res = await fn();
    setBusy(false);
    if (!res.ok) {
      setMsg(res.error?.message ?? "Something went wrong.");
      return;
    }
    setMsg(null);
    after?.();
    router.refresh();
  }
  function needReason(): string | null {
    const r = reasonSchema.safeParse({ reason });
    if (!r.success) {
      setMsg(r.error.issues[0]?.message ?? "Give a reason.");
      return null;
    }
    return r.data.reason;
  }
  function pay() {
    const parsed = paymentSchema.safeParse({
      amount: amount.trim() === "" ? Number.NaN : Number(amount),
      method,
      reference,
      paid_on: paidOn,
    });
    if (!parsed.success) {
      setMsg(parsed.error.issues[0]?.message ?? "Check the details.");
      return;
    }
    const problem = paymentProblem(parsed.data, inv, todayMY());
    if (problem) {
      setMsg(problem);
      return;
    }
    void run(
      () => repo.recordPayment(inv.id, parsed.data),
      () => {
        setAmount("");
        setReference("");
      },
    );
  }

  if (actions.length === 0 && openPayments.length === 0) return null;
  return (
    <Card className="mt-4 space-y-4">
      <h2 className="font-semibold">Finance</h2>
      {actions.includes("issue") ? (
        <div className="space-y-2">
          <Field
            id="due"
            label="Due date (optional)"
            hint="Leave empty for 14 days from today."
          >
            <Input
              id="due"
              type="date"
              value={due}
              onChange={(e) => setDue(e.target.value)}
            />
          </Field>
          <Button
            variant="accent"
            disabled={busy}
            onClick={() => void run(() => repo.issue(inv.id, due || undefined))}
          >
            Issue invoice to customer
          </Button>
        </div>
      ) : null}
      {actions.includes("record_payment") ? (
        <div className="space-y-3">
          <p className="font-medium">
            Record a payment (balance {outstanding(inv).toFixed(2)})
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="pa" label="Amount (RM)">
              <Input
                id="pa"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </Field>
            <Field id="pm" label="Method">
              <select
                id="pm"
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className={selectCls}
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_METHOD_LABEL[m]}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="pr" label="Reference (optional)">
              <Input
                id="pr"
                value={reference}
                maxLength={120}
                onChange={(e) => setReference(e.target.value)}
              />
            </Field>
            <Field id="pd" label="Date received">
              <Input
                id="pd"
                type="date"
                value={paidOn}
                onChange={(e) => setPaidOn(e.target.value)}
              />
            </Field>
          </div>
          <Button variant="accent" disabled={busy} onClick={pay}>
            Record payment
          </Button>
        </div>
      ) : null}
      {actions.includes("void") || openPayments.length > 0 ? (
        <div className="space-y-2 border-t pt-4">
          <label htmlFor="vr" className="block text-sm font-semibold">
            Reason (the customer sees it on a corrected invoice; for a void it stays on file)
          </label>
          <textarea
            id="vr"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={2}
            maxLength={500}
            className={areaCls}
          />
          <div className="flex flex-wrap gap-2">
            {inv.status === "issued" ? (
              <Button
                variant="accent"
                disabled={busy}
                onClick={() => {
                  const r = needReason();
                  if (r)
                    void (async () => {
                      setBusy(true);
                      const res = await repo.correctInvoice(inv.id, r);
                      setBusy(false);
                      if (!res.ok) { setMsg(res.error.message); return; }
                      setReason("");
                      router.push(`/admin/invoices/${res.data}`);
                    })();
                }}
              >
                Correct this invoice
              </Button>
            ) : null}
            {actions.includes("void") ? (
              <Button
                variant="destructive"
                disabled={busy}
                onClick={() => {
                  const r = needReason();
                  if (r)
                    void run(
                      () => repo.voidInvoice(inv.id, r),
                      () => setReason(""),
                    );
                }}
              >
                Void invoice
              </Button>
            ) : null}
            {openPayments.map((p) => (
              <Button
                key={p.id}
                variant="outline"
                disabled={busy}
                onClick={() => {
                  const r = needReason();
                  if (r)
                    void run(
                      () => repo.voidPayment(p.id, r),
                      () => setReason(""),
                    );
                }}
              >
                Void payment RM {p.amount.toFixed(2)}
              </Button>
            ))}
          </div>
        </div>
      ) : null}
      {msg ? (
        <p role="alert" className="font-medium text-destructive">
          {msg}
        </p>
      ) : null}
    </Card>
  );
}
