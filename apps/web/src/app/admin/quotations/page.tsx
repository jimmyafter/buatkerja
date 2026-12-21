import { PageHeader } from "@/components/shell/app-shell";
import { QuotationList } from "@/components/quotations/quotation-list";
import { Unavailable } from "@/components/requests/request-list";
import { getQuotationsRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page() {
  const res = await getQuotationsRepository().listAll();
  return (
    <>
      <PageHeader title="Quotations" subtitle="Draft, send and track quotations." />
      {res.ok ? <QuotationList rows={res.data} href={(r) => `/admin/quotations/${r.requestId}`} showCustomer /> : <Unavailable message={res.error.message} />}
    </>
  );
}
