import { PageHeader } from "@/components/shell/app-shell";
import { QuotationList } from "@/components/quotations/quotation-list";
import { Unavailable } from "@/components/requests/request-list";
import { getQuotationsRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page() {
  const res = await getQuotationsRepository().listMine();
  return (
    <>
      <PageHeader title="Quotations" subtitle="Review and approve quotations." />
      {res.ok ? <QuotationList rows={res.data} href={(r) => `/portal/quotations/${r.quotationId}`} /> : <Unavailable message={res.error.message} />}
    </>
  );
}
