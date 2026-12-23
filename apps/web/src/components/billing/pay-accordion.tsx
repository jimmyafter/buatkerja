import Link from "next/link";
import { formatRM, outstanding, type InvoiceSummary } from "@buatkerja/data";
import { BankDetails } from "./bank-details";

/** A "Pay" strip for an unpaid invoice that opens to show how to pay, without leaving the page. */
export function PayAccordion({ invoice }: { invoice: InvoiceSummary }) {
  const due = outstanding(invoice);
  const label = invoice.kind === "deposit" ? "Deposit" : "Invoice";
  return (
    <details className="group mt-4 rounded-xl border-2 border-accent bg-highlight">
      <summary className="flex min-h-14 cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-4 py-3">
        <span>
          <span className="block font-bold">
            {label} {formatRM(due)} to pay
          </span>
          {invoice.dueDate ? (
            <span className="block text-sm">Due {invoice.dueDate}</span>
          ) : null}
        </span>
        <span className="inline-flex min-h-11 items-center rounded-xl bg-accent px-5 font-extrabold group-open:bg-secondary">
          <span className="group-open:hidden">Pay now</span>
          <span className="hidden group-open:inline">Hide</span>
        </span>
      </summary>
      <div className="border-t border-accent/60 px-4 py-4 text-sm">
        <p className="font-semibold">How to pay</p>
        <BankDetails
          reference={invoice.invoiceNo ?? ""}
          amount={formatRM(due)}
        />
        <Link
          href={`/portal/invoices/${invoice.id}`}
          className="mt-3 inline-block font-semibold underline"
        >
          Open the full invoice
        </Link>
      </div>
    </details>
  );
}
