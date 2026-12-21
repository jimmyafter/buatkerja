import { PageHeader } from "@/components/shell/app-shell";
import { FinancePanel } from "@/components/billing/finance-panel";
import { InvoiceView } from "@/components/billing/invoice-view";
import { Unavailable } from "@/components/requests/request-list";
import { getBillingRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await getBillingRepository().getInvoice(id);
  if (!res.ok) return (<><PageHeader title="Invoice" /><Unavailable message={res.error.message} /></>);
  return (
    <>
      <InvoiceView inv={res.data} />
      <FinancePanel inv={res.data} />
    </>
  );
}
