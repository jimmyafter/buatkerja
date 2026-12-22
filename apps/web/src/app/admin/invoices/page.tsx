import { PageHeader } from "@/components/shell/app-shell";
import { InvoiceList } from "@/components/billing/invoice-list";
import { ReadyToInvoiceList } from "@/components/billing/ready-list";
import { Unavailable } from "@/components/requests/request-list";
import { SearchBox } from "@/components/shell/search-box";
import { filterRows } from "@/lib/search";
import { getBillingRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const repo = getBillingRepository();
  const [ready, invoices] = await Promise.all([repo.listReadyToInvoice(), repo.listInvoices()]);
  if (!invoices.ok) return (<><PageHeader title="Invoices" /><Unavailable message={invoices.error.message} /></>);
  return (
    <>
      <PageHeader title="Invoices" subtitle="Raise invoices for verified jobs and record payments." />
      <SearchBox q={q} placeholder="Search by invoice number, customer, job, amount..." />
      {ready.ok && filterRows(ready.data, q).length ? (<><h2 className="mb-2 font-semibold">Ready to invoice</h2><ReadyToInvoiceList rows={filterRows(ready.data, q)} /></>) : null}
      <h2 className="mb-2 mt-6 font-semibold">All invoices</h2>
      <InvoiceList rows={filterRows(invoices.data, q)} href={(i) => `/admin/invoices/${i.id}`} showCustomer />
    </>
  );
}
