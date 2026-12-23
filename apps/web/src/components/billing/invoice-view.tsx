import { BankDetails } from "./bank-details";
import {
  formatMyDateTime,
  formatRM,
  outstanding,
  PAYMENT_METHOD_LABEL,
  type InvoiceDetail,
} from "@buatkerja/data";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { PageHeader } from "@/components/shell/app-shell";
import { INVOICE_STATUS } from "@/lib/invoice-status";

/** The invoice itself, read-only. `payBy` is shown to customers only. */
export function InvoiceView({
  inv,
  payBy,
  top,
}: {
  inv: InvoiceDetail;
  payBy?: boolean;
  /** Shown under the status line, e.g. who the invoice is for (staff). */
  top?: React.ReactNode;
}) {
  const s = INVOICE_STATUS[inv.status];
  const open = inv.status === "issued" || inv.status === "partially_paid";
  return (
    <>
      <PageHeader
        title={inv.title}
        subtitle={`${inv.kind === "deposit" ? "Deposit invoice · " : ""}${inv.invoiceNo ?? "Draft invoice"} · ${inv.jobNo}`}
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <StatusBadge tone={s.tone}>{s.label}</StatusBadge>
        {inv.issueDate ? (
          <span className="text-sm text-muted-foreground">
            Issued {inv.issueDate}
            {inv.dueDate ? ` · due ${inv.dueDate}` : ""}
          </span>
        ) : null}
      </div>
      {top}
      {inv.replaces ? (
        <Card className="mb-4 border-2 border-accent bg-highlight">
          <p className="font-semibold">
            Corrected invoice
            {inv.replaces.invoiceNo ? `: this replaces ${inv.replaces.invoiceNo}` : ""}
          </p>
          {inv.replaces.reason ? (
            <p className="mt-1 text-sm">Reason: {inv.replaces.reason}</p>
          ) : null}
          {inv.replaces.changes.length ? (
            <>
              <p className="mt-2 text-sm font-semibold">What changed</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">
                {inv.replaces.changes.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </>
          ) : null}
        </Card>
      ) : null}
      {open && payBy ? (
        <details className="group mb-4 rounded-2xl bg-accent text-accent-foreground">
          <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 p-4">
            <span>
              <span className="block text-sm font-medium">Amount due</span>
              <span className="mt-1 block text-4xl font-bold">
                {formatRM(outstanding(inv))}
              </span>
            </span>
            <span className="inline-flex min-h-12 items-center rounded-xl bg-foreground px-8 text-lg font-extrabold text-background group-open:bg-card group-open:text-foreground">
              <span className="group-open:hidden">Pay</span>
              <span className="hidden group-open:inline">Hide</span>
            </span>
          </summary>
          <div className="rounded-b-2xl border-t border-black/10 bg-card px-4 py-4 text-sm text-foreground">
            <p className="font-semibold">How to pay</p>
            <BankDetails
              reference={inv.invoiceNo ?? ""}
              amount={formatRM(outstanding(inv))}
            />
          </div>
        </details>
      ) : open ? (
        <Card className="mb-4 border-transparent bg-accent text-accent-foreground">
          <p className="text-sm font-medium">Amount due</p>
          <p className="mt-1 text-4xl font-bold">
            {formatRM(outstanding(inv))}
          </p>
        </Card>
      ) : null}
      {inv.kind === "deposit" && inv.jobTotal ? (
        <Card className="mb-4">
          <h2 className="font-semibold">This is a deposit</h2>
          <dl className="mt-2 space-y-1">
            <div className="flex justify-between">
              <dt>Full price of the job</dt>
              <dd className="font-semibold">{formatRM(inv.jobTotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Deposit on this invoice</dt>
              <dd>
                {formatRM(inv.total)} (
                {Math.round((inv.total / inv.jobTotal) * 100)}%)
              </dd>
            </div>
            <div className="flex justify-between border-t pt-1">
              <dt>Balance, billed after the work is checked</dt>
              <dd className="font-semibold">
                {formatRM(inv.jobTotal - inv.total)}
              </dd>
            </div>
          </dl>
        </Card>
      ) : null}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[30rem] text-left text-sm">
            <thead>
              <tr className="border-b text-muted-foreground">
                <th className="py-2 pr-2 font-semibold">Item</th>
                <th className="px-2 font-semibold">Qty</th>
                <th className="px-2 text-right font-semibold">Tax</th>
                <th className="pl-2 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody>
              {inv.items.map((l) => (
                <tr key={l.position} className="border-b last:border-0">
                  <td className="py-2 pr-2">
                    {l.description}
                    {l.source === "change_order_item"
                      ? " (extra work)"
                      : l.source === "adjustment" && l.unit !== "deposit"
                        ? " (adjustment)"
                        : ""}
                    {l.edited ? " (edited)" : ""}
                  </td>
                  <td className="px-2">
                    {l.quantity} {l.unit}
                  </td>
                  <td className="px-2 text-right">{l.taxRate}%</td>
                  <td className="pl-2 text-right">{formatRM(l.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <dl className="ml-auto mt-4 max-w-xs space-y-1">
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd>{formatRM(inv.subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Tax</dt>
            <dd>{formatRM(inv.taxAmount)}</dd>
          </div>
          <div className="flex justify-between border-t pt-1 text-lg font-semibold">
            <dt>Total</dt>
            <dd>{formatRM(inv.total)}</dd>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <dt>Paid so far</dt>
            <dd>{formatRM(inv.amountPaid)}</dd>
          </div>
        </dl>
        {inv.voidReason ? (
          <p className="mt-4 rounded-md bg-secondary p-3 text-sm">
            Voided: {inv.voidReason}
          </p>
        ) : null}
      </Card>
      <Card className="mt-4">
        <h2 className="font-semibold">Payments</h2>
        {inv.payments.length ? (
          <ul className="mt-2 space-y-2">
            {inv.payments.map((p) => (
              <li
                key={p.id}
                className={
                  p.voidedAt ? "text-muted-foreground line-through" : ""
                }
              >
                {formatRM(p.amount)} · {PAYMENT_METHOD_LABEL[p.method]} ·{" "}
                {formatMyDateTime(p.paidAt)}
                {p.reference ? ` · ref ${p.reference}` : ""}
                {p.voidedAt ? (
                  <span className="no-underline">
                    {" "}
                    (voided: {p.voidReason})
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-muted-foreground">
            No payments recorded yet.
          </p>
        )}
      </Card>
    </>
  );
}
