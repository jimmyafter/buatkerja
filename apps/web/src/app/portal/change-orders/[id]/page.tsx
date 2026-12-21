import { canRespondToChangeOrder } from "@buatkerja/data";
import { PageHeader } from "@/components/shell/app-shell";
import { ChangeOrderRespondPanel } from "@/components/changeorders/co-respond-panel";
import { ChangeOrderView } from "@/components/changeorders/co-view";
import { Unavailable } from "@/components/requests/request-list";
import { getChangeOrdersRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await getChangeOrdersRepository().getMine(id);
  if (!res.ok) return (<><PageHeader title="Extra work" /><Unavailable message={res.error.message} /></>);
  return (
    <>
      <PageHeader title="Extra work" subtitle={`Job ${res.data.jobNo}`} />
      <ChangeOrderView co={res.data} />
      {canRespondToChangeOrder(res.data.status) ? <ChangeOrderRespondPanel id={res.data.id} /> : null}
    </>
  );
}
