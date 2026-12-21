import { PageHeader } from "@/components/shell/app-shell";
import { JobList } from "@/components/jobs/lists";
import { Unavailable } from "@/components/requests/request-list";
import { getJobsRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page() {
  const res = await getJobsRepository().listJobs();
  return (
    <>
      <PageHeader title="Jobs" subtitle="Progress and verification." />
      {res.ok ? <JobList rows={res.data} href={(j) => `/admin/jobs/${j.id}`} /> : <Unavailable message={res.error.message} />}
    </>
  );
}
