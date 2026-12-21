import { bySoonest } from "@buatkerja/data";
import { PageHeader } from "@/components/shell/app-shell";
import { JobList } from "@/components/jobs/lists";
import { Unavailable } from "@/components/requests/request-list";
import { getJobsRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page() {
  const res = await getJobsRepository().listMyWork();
  const open = res.ok ? bySoonest(res.data.filter((j) => !["verified", "cancelled"].includes(j.status))) : [];
  return (
    <>
      <PageHeader title="Schedule" subtitle="Your upcoming visits, soonest first." />
      {res.ok ? <JobList rows={open} href={(j) => `/work/jobs/${j.id}`} /> : <Unavailable message={res.error.message} />}
    </>
  );
}
