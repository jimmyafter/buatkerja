import { PageHeader } from "@/components/shell/app-shell";
import { Unavailable } from "@/components/requests/request-list";
import { RequestWizard } from "@/components/requests/request-wizard";
import { getRequestsRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function NewRequest() {
  const repo = getRequestsRepository();
  const [cats, props] = await Promise.all([repo.listCategories(), repo.listMyProperties()]);
  return (
    <>
      <PageHeader title="New request" subtitle="A few quick questions. Site inspections are free." />
      {cats.ok && props.ok ? (
        <RequestWizard categories={cats.data} properties={props.data} />
      ) : (
        <Unavailable message={cats.ok ? (props.ok ? "" : props.error.message) : cats.error.message} />
      )}
    </>
  );
}
