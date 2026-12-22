import { canRespond } from "@buatkerja/data";
import { PageHeader } from "@/components/shell/app-shell";
import { RespondPanel } from "@/components/quotations/respond-panel";
import { VersionView } from "@/components/quotations/version-view";
import { Unavailable } from "@/components/requests/request-list";
import { JobInvoices } from "@/components/billing/job-invoices";
import { getQuotationsRepository, todayMY } from "@/lib/repositories-server";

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
  const versions = [...res.data.versions].reverse();
  const open = versions.find((v) => canRespond(v, todayMY()));
  return (
    <>
      <PageHeader title={`Quotation ${res.data.quoteNo}`} />
      <JobInvoices
        requestId={res.data.requestId}
        title="Invoices for this job"
      />
      {open ? <RespondPanel versionId={open.id} /> : null}
      {versions.map((v) => (
        <VersionView key={v.id} v={v} />
      ))}
    </>
  );
}
