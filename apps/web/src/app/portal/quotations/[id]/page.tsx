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
      {open && open.versionNo > 1 ? (
        <p className="mt-4 rounded-md bg-highlight p-3 font-semibold">
          We updated your quotation. Please review the revised version below and
          give your answer.
        </p>
      ) : null}
      {versions.map((v) => (
        <VersionView
          key={v.id}
          v={v}
          footer={
            open && v.id === open.id ? (
              <RespondPanel versionId={v.id} />
            ) : undefined
          }
        />
      ))}
    </>
  );
}
