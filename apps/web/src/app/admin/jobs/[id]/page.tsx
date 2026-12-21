import { PageHeader } from "@/components/shell/app-shell";
import { AssignPanel } from "@/components/jobs/assign-panel";
import { JobDetailView } from "@/components/jobs/job-detail";
import { Unavailable } from "@/components/requests/request-list";
import { getJobsRepository } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const repo = getJobsRepository();
  const [job, workers] = await Promise.all([repo.getJob(id), repo.listAssignableWorkers()]);
  if (!job.ok) return (<><PageHeader title="Job" /><Unavailable message={job.error.message} /></>);
  return (
    <>
      <JobDetailView j={job.data} showTeam />
      <AssignPanel jobId={job.data.id} status={job.data.status} workers={workers.ok ? workers.data : []} assignments={job.data.assignments} />
    </>
  );
}
