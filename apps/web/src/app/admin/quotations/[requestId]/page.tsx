import Link from "next/link";
import { PageHeader } from "@/components/shell/app-shell";
import { QuotationBuilder } from "@/components/quotations/builder";
import { StaffPanel } from "@/components/quotations/staff-panel";
import { VersionView } from "@/components/quotations/version-view";
import { Unavailable } from "@/components/requests/request-list";
import { getQuotationsRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ requestId: string }> }) {
  const { requestId } = await params;
  const res = await getQuotationsRepository().getForRequest(requestId);
  if (!res.ok) return (<><PageHeader title="Quotation" /><Unavailable message={res.error.message} /></>);
  const detail = res.data;
  const versions = detail ? [...detail.versions].reverse() : [];
  const draft = versions.find((v) => v.status === "draft");
  return (
    <>
      <PageHeader title={detail ? `Quotation ${detail.quoteNo}` : "New quotation"} subtitle="Each version is frozen once it is sent." />
      <p className="mb-2"><Link className="underline" href={`/admin/requests/${requestId}`}>Back to the request</Link></p>
      {draft ? <QuotationBuilder draft={draft} /> : null}
      <StaffPanel requestId={requestId} detail={detail} />
      {versions.filter((v) => v.status !== "draft").map((v) => <VersionView key={v.id} v={v} />)}
    </>
  );
}
