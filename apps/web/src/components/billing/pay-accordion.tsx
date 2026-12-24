import Link from "next/link";
import { formatRM, outstanding, type InvoiceSummary } from "@buatkerja/data";
import { BankDetails } from "./bank-details";
import { getT } from "@/lib/i18n/server";

/** A "Pay" strip for an unpaid invoice that opens to show how to pay, without leaving the page. */
export async function PayAccordion({ invoice }: { invoice: InvoiceSummary }) {
  const { t } = await getT();
  const due = outstanding(invoice);
    return (
    <details className="group mt-4 rounded-xl border-2 border-accent bg-highlight">
      <summary className="flex min-h-14 cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-4 py-3">
        <span>
          <span className="block font-bold">
            {t(invoice.kind === "deposit" ? "Deposit {amount} to pay" : "Invoice {amount} to pay", { amount: formatRM(due) })}
          </span>
          {invoice.dueDate ? (
            <span className="block text-sm">{t("Due {date}", { date: invoice.dueDate })}</span>
          ) : null}
        </span>
        <span className="inline-flex min-h-11 items-center rounded-xl bg-accent px-5 font-extrabold group-open:bg-secondary">
          <span className="group-open:hidden">{t("Pay now")}</span>
          <span className="hidden group-open:inline">{t("Hide")}</span>
        </span>
      </summary>
      <div className="border-t border-accent/60 px-4 py-4 text-sm">
        <p className="font-semibold">{t("How to pay")}</p>
        <BankDetails
          reference={invoice.invoiceNo ?? ""}
          amount={formatRM(due)}
        />
        <Link
          href={`/portal/invoices/${invoice.id}`}
          className="mt-3 inline-block font-semibold underline"
        >
          {t("Open the full invoice")}
        </Link>
      </div>
    </details>
  );
}
