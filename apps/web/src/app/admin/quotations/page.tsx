import { PageHeader } from "@/components/shell/app-shell";
import { QuotationList } from "@/components/quotations/quotation-list";
import { Unavailable } from "@/components/requests/request-list";
import { SearchBox } from "@/components/shell/search-box";
import { filterRows } from "@/lib/search";
import { getQuotationsRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const res = await getQuotationsRepository().listAll();
  return (
    <>
      <PageHeader title="Quotations" subtitle="Draft, send and track quotations." />
      <SearchBox q={q} placeholder="Search by number, customer, title, amount..." />
      {res.ok ? <QuotationList rows={filterRows(res.data, q)} href={(r) => `/admin/quotations/${r.requestId}`} showCustomer /> : <Unavailable message={res.error.message} />}
    </>
  );
}
