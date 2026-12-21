import { PageHeader } from "@/components/shell/app-shell";
import { ChangeOrderList } from "@/components/changeorders/co-list";
import { Unavailable } from "@/components/requests/request-list";
import { getChangeOrdersRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page() {
  const res = await getChangeOrdersRepository().listAll();
  return (
    <>
      <PageHeader title="Extra work" subtitle="Change orders raised during jobs." />
      {res.ok ? <ChangeOrderList rows={res.data} href={(c) => `/admin/change-orders/${c.id}`} showCustomer /> : <Unavailable message={res.error.message} />}
    </>
  );
}
