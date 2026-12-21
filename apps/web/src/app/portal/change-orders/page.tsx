import { PageHeader } from "@/components/shell/app-shell";
import { ChangeOrderList } from "@/components/changeorders/co-list";
import { Unavailable } from "@/components/requests/request-list";
import { getChangeOrdersRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page() {
  const res = await getChangeOrdersRepository().listMine();
  return (
    <>
      <PageHeader title="Extra work" subtitle="Extra jobs we found while working, waiting for your approval." />
      {res.ok ? <ChangeOrderList rows={res.data} href={(c) => `/portal/change-orders/${c.id}`} /> : <Unavailable message={res.error.message} />}
    </>
  );
}
