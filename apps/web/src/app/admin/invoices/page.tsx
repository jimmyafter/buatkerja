import { PageHeader } from "@/components/shell/app-shell";
import { InvoiceList } from "@/components/billing/invoice-list";
import { ReadyToInvoiceList } from "@/components/billing/ready-list";
import { Unavailable } from "@/components/requests/request-list";
import { getBillingRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page() {
  const repo = getBillingRepository();
  const [ready, invoices] = await Promise.all([repo.listReadyToInvoice(), repo.listInvoices()]);
  if (!invoices.ok) return (<><PageHeader title="Invoices" /><Unavailable message={invoices.error.message} /></>);
  return (
    <>
      <PageHeader title="Invoices" subtitle="Raise invoices for verified jobs and record payments." />
      {ready.ok && ready.data.length ? (<><h2 className="mb-2 font-semibold">Ready to invoice</h2><ReadyToInvoiceList rows={ready.data} /></>) : null}
      <h2 className="mb-2 mt-6 font-semibold">All invoices</h2>
      <InvoiceList rows={invoices.data} href={(i) => `/admin/invoices/${i.id}`} showCustomer />
    </>
  );
}
