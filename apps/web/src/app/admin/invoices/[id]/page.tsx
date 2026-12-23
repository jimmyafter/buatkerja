import { PageHeader } from "@/components/shell/app-shell";
import { BilledTo } from "@/components/billing/billed-to";
import { DraftCharges } from "@/components/billing/draft-charges";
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
      <InvoiceView inv={res.data} top={<BilledTo inv={res.data} />} />
      <DraftCharges inv={res.data} />
      <FinancePanel inv={res.data} />
    </>
  );
}
