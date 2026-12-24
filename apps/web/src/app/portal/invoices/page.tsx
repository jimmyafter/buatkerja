import { PageHeader } from "@/components/shell/app-shell";
import { InvoiceList } from "@/components/billing/invoice-list";
import { Unavailable } from "@/components/requests/request-list";
import { getT } from "@/lib/i18n/server";
import { getBillingRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page() {
  const { t } = await getT();
  const res = await getBillingRepository().listMyInvoices();
  return (
    <>
      <PageHeader title={t("Invoices")} subtitle={t("What you owe and what you have paid.")} />
      {res.ok ? <InvoiceList rows={res.data} href={(i) => `/portal/invoices/${i.id}`} /> : <Unavailable message={res.error.message} />}
    </>
  );
}
