import { PageHeader } from "@/components/shell/app-shell";
import { JobList } from "@/components/jobs/lists";
import { Unavailable } from "@/components/requests/request-list";
import { getJobsRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function WorkHome() {
  const res = await getJobsRepository().listMyWork();
  return (
    <>
      <PageHeader title="My jobs" subtitle="Jobs assigned to you by the company." />
      {res.ok ? <JobList rows={res.data} href={(j) => `/work/jobs/${j.id}`} /> : <Unavailable message={res.error.message} />}
    </>
  );
}
