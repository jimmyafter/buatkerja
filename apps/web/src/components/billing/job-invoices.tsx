import { InvoiceList } from "./invoice-list";
import { getBillingRepository } from "@/lib/repositories-server";

/**
 * A short list of invoices for the customer, with a link to each. With a request it shows that job's invoices;
 * without one it shows everything that still needs paying. Shows nothing when there are none.
 */
export async function JobInvoices({
  requestId,
  title,
}: {
  requestId?: string;
  title: string;
}) {
  const res = await getBillingRepository().listMyInvoices();
  if (!res.ok) return null;
  const rows = res.data.filter((i) =>
    requestId
      ? i.requestId === requestId
      : i.status === "issued" || i.status === "partially_paid",
  );
  if (rows.length === 0) return null;
  return (
    <section className="mb-4" aria-label={title}>
      <h2 className="mb-2 font-semibold">{title}</h2>
      <InvoiceList rows={rows} href={(i) => `/portal/invoices/${i.id}`} />
    </section>
  );
}
