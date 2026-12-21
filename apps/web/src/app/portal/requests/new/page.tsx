import { PageHeader } from "@/components/shell/app-shell";
import { Unavailable } from "@/components/requests/request-list";
import { NewRequestForm } from "@/components/requests/new-request-form";
import { getRequestsRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function NewRequest() {
  const repo = getRequestsRepository();
  const [cats, props] = await Promise.all([repo.listCategories(), repo.listMyProperties()]);
  return (
    <>
      <PageHeader title="New request" subtitle="Tell us what needs fixing. Inspections are free." />
      {cats.ok && props.ok ? (
        <NewRequestForm categories={cats.data} properties={props.data} />
      ) : (
        <Unavailable message={cats.ok ? (props.ok ? "" : props.error.message) : cats.error.message} />
      )}
    </>
  );
}
