import { PageHeader } from "@/components/shell/app-shell";
import { JobDetailView } from "@/components/jobs/job-detail";
import { VerifyPanel } from "@/components/jobs/verify-panel";
import { Unavailable } from "@/components/requests/request-list";
import { getJobsRepository } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await getJobsRepository().getSupervised(id);
  if (!res.ok) return (<><PageHeader title="Job" /><Unavailable message={res.error.message} /></>);
  return (
    <>
      <JobDetailView j={res.data} showTeam />
      <VerifyPanel jobId={res.data.id} status={res.data.status} />
    </>
  );
}
