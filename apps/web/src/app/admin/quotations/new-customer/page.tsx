import { PageHeader } from "@/components/shell/app-shell";
import { AssistedRequestForm } from "@/components/requests/assisted-request-form";
import { Unavailable } from "@/components/requests/request-list";
import { getRequestsRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page() {
  const cats = await getRequestsRepository().listCategories();
  if (!cats.ok) return (<><PageHeader title="New quotation" /><Unavailable message={cats.error.message} /></>);
  return (
    <>
      <PageHeader title="New quotation for a customer without an account" subtitle="Fill in who it is for. You build the quotation as usual, then send them a link on WhatsApp." />
      <AssistedRequestForm categories={cats.data} />
    </>
  );
}
