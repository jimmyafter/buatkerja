import { PageHeader } from "@/components/shell/app-shell";
import { JobList } from "@/components/jobs/lists";
import { Unavailable } from "@/components/requests/request-list";
import { getJobsRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page() {
  const res = await getJobsRepository().listSupervised();
  return (
    <>
      <PageHeader title="My jobs" subtitle="Jobs you supervise." />
      {res.ok ? <JobList rows={res.data} href={(j) => `/admin/my-jobs/${j.id}`} /> : <Unavailable message={res.error.message} />}
    </>
  );
}
