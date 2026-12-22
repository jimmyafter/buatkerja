import Link from "next/link";
import { formatRM, type JobDetail } from "@buatkerja/data";

/** Office reminder: the quotation asked for a deposit and it has not been fully paid. Work is never blocked. */
export function DepositBanner({ deposit }: { deposit: NonNullable<JobDetail["deposit"]> }) {
  const left = Math.round((deposit.amount - deposit.paid) * 100) / 100;
  if (left <= 0) return null;
  return (
    <div role="status" className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border-2 border-amber-600 bg-amber-50 p-4">
      <div className="min-w-0 flex-1">
        <p className="font-bold">{deposit.paid > 0 ? "Deposit partly received" : "Deposit not received yet"}</p>
        <p className="text-sm">{formatRM(left)} is still due on deposit invoice {deposit.invoiceNo}. The worker can still start; this is only a reminder.</p>
      </div>
      <Link href={`/admin/invoices/${deposit.invoiceId}`} className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 font-semibold text-primary-foreground">
        Record deposit
      </Link>
    </div>
  );
}
