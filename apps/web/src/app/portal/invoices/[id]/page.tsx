import { PageHeader } from "@/components/shell/app-shell";
import { InvoiceView } from "@/components/billing/invoice-view";
import { Unavailable } from "@/components/requests/request-list";
import { getT } from "@/lib/i18n/server";
import { getBillingRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { t } = await getT();
  const res = await getBillingRepository().getMyInvoice(id);
  if (!res.ok) return (<><PageHeader title={t("Invoice")} /><Unavailable message={res.error.message} /></>);
  return <InvoiceView inv={res.data} payBy />;
}
