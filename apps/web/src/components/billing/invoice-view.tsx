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
}: {
  inv: InvoiceDetail;
  payBy?: boolean;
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
      {open ? (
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
      {payBy && open ? (
        <Card className="mt-4 bg-secondary text-sm">
          <p className="font-semibold">How to pay</p>
          <p className="mt-1">
            Pay by bank transfer and use <b>{inv.invoiceNo}</b> as the
            reference. We will mark the invoice paid once we see the money.
          </p>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            <dt className="text-muted-foreground">Bank</dt>
            <dd className="font-semibold">CIMB Bank</dd>
            <dt className="text-muted-foreground">Account name</dt>
            <dd className="font-semibold">OBTAPAY MALAYSIA INTEGRATED</dd>
            <dt className="text-muted-foreground">Account number</dt>
            <dd className="font-semibold">8605323337</dd>
            <dt className="text-muted-foreground">Reference</dt>
            <dd className="font-semibold">{inv.invoiceNo}</dd>
          </dl>
        </Card>
      ) : null}
    </>
  );
}
