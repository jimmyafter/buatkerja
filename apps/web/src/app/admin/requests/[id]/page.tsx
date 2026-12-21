import { PageHeader } from "@/components/shell/app-shell";
import { RequestDetailView } from "@/components/requests/request-detail";
import { ReviewPanel } from "@/components/requests/review-panel";
import { Unavailable } from "@/components/requests/request-list";
import { getRequestsRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function AdminDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await getRequestsRepository().getRequest(id);
  if (!res.ok) {
    return (
      <>
        <PageHeader title="Request" />
        <Unavailable message={res.error.message} />
      </>
    );
  }
  return (
    <>
      <RequestDetailView r={res.data} showCustomer />
      <ReviewPanel id={res.data.id} status={res.data.status} />
    </>
  );
}
