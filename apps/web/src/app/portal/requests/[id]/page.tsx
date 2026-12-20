import { PageHeader } from "@/components/shell/app-shell";
import { RequestDetailView } from "@/components/requests/request-detail";
import { CancelPanel } from "@/components/requests/cancel-panel";
import { Unavailable } from "@/components/requests/request-list";
import { getRequestsRepository } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export default async function Detail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await getRequestsRepository().getRequest(id);
  return res.ok ? (
    <>
      <RequestDetailView r={res.data} />
      <CancelPanel id={res.data.id} status={res.data.status} />
    </>
  ) : (
    <>
      <PageHeader title="Request" />
      <Unavailable message={res.error.message} />
    </>
  );
}
