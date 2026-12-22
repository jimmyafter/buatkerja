import { canRespond } from "@buatkerja/data";
import { PageHeader } from "@/components/shell/app-shell";
import { RespondPanel } from "@/components/quotations/respond-panel";
import { VersionView } from "@/components/quotations/version-view";
import { Unavailable } from "@/components/requests/request-list";
import { InvoiceList } from "@/components/billing/invoice-list";
import {
  getBillingRepository,
  getQuotationsRepository,
  todayMY,
} from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const res = await getQuotationsRepository().getMine(id);
  if (!res.ok)
    return (
      <>
        <PageHeader title="Quotation" />
        <Unavailable message={res.error.message} />
      </>
    );
  const invs = await getBillingRepository().listMyInvoices();
  const invoices = invs.ok
    ? invs.data.filter((i) => i.requestId === res.data.requestId)
    : [];
  const versions = [...res.data.versions].reverse();
  const open = versions.find((v) => canRespond(v, todayMY()));
  return (
    <>
      <PageHeader title={`Quotation ${res.data.quoteNo}`} />
      {invoices.length ? (
        <section className="mb-4" aria-label="Invoices for this job">
          <h2 className="mb-2 font-semibold">Invoices for this job</h2>
          <InvoiceList
            rows={invoices}
            href={(i) => `/portal/invoices/${i.id}`}
          />
        </section>
      ) : null}
      {open ? <RespondPanel versionId={open.id} /> : null}
      {versions.map((v) => (
        <VersionView key={v.id} v={v} />
      ))}
    </>
  );
}
