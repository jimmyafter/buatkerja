import {
  depositAmount,
  formatRM,
  type QuotationVersion,
} from "@buatkerja/data";
import type { ReactNode } from "react";
import { formatDateTimeMY } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { QUOTE_STATUS } from "@/lib/quote-status";

export function VersionView({
  v,
  footer,
}: {
  v: QuotationVersion;
  footer?: ReactNode;
}) {
  const s = QUOTE_STATUS[v.status];
  return (
    <Card className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Version {v.versionNo}</h2>
        <StatusBadge tone={s.tone}>{s.label}</StatusBadge>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Valid until {v.validUntil}
      </p>
      {v.versionNo > 1 && v.sentAt ? (
        <p className="mt-1 inline-block rounded-md bg-highlight px-2 py-1 text-sm font-semibold">
          Revised quotation, updated on {formatDateTimeMY(v.sentAt)}
        </p>
      ) : null}
      {v.scopeSummary ? (
        <p className="mt-3 whitespace-pre-wrap">{v.scopeSummary}</p>
      ) : null}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <thead>
            <tr className="border-b text-muted-foreground">
              <th className="py-2 pr-2 font-semibold">Item</th>
              <th className="px-2 font-semibold">Qty</th>
              <th className="px-2 text-right font-semibold">Price</th>
              <th className="px-2 text-right font-semibold">Tax</th>
              <th className="pl-2 text-right font-semibold">Line total</th>
            </tr>
          </thead>
          <tbody>
            {v.items.map((i, n) => (
              <tr key={n} className="border-b last:border-0">
                <td className="py-2 pr-2">{i.description}</td>
                <td className="px-2">
                  {i.quantity} {i.unit}
                </td>
                <td className="px-2 text-right">{formatRM(i.unit_price)}</td>
                <td className="px-2 text-right">{i.tax_rate}%</td>
                <td className="pl-2 text-right">{formatRM(i.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="mt-4 ml-auto max-w-xs space-y-1">
        <div className="flex justify-between">
          <dt>Subtotal</dt>
          <dd>{formatRM(v.subtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>Tax</dt>
          <dd>{formatRM(v.taxAmount)}</dd>
        </div>
        <div className="flex justify-between border-t pt-1 text-lg font-semibold">
          <dt>Total</dt>
          <dd>{formatRM(v.total)}</dd>
        </div>
      </dl>
      {v.depositType !== "none" ? (
        <p className="mt-4 rounded-md bg-highlight p-3 font-medium">
          Deposit:{" "}
          {formatRM(depositAmount(v.total, v.depositType, v.depositValue))}
          {v.depositType === "percent" ? ` (${v.depositValue}%)` : ""}, due
          before work starts. The rest (
          {formatRM(
            v.total - depositAmount(v.total, v.depositType, v.depositValue),
          )}
          ) is billed after the work is checked.
        </p>
      ) : null}
      {v.terms ? (
        <p className="mt-4 whitespace-pre-wrap text-sm text-muted-foreground">
          {v.terms}
        </p>
      ) : null}
      {v.responseNote ? (
        <p className="mt-4 rounded-md bg-secondary p-3 text-sm">
          {v.responseChannel === "admin_recorded"
            ? "Recorded by our team on your behalf: "
            : ""}
          {v.responseNote}
        </p>
      ) : null}
      {footer}
    </Card>
  );
}
