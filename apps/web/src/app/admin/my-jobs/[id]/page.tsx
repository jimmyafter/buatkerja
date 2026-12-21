import { PageHeader } from "@/components/shell/app-shell";
import { JobDetailView } from "@/components/jobs/job-detail";
import { VerifyPanel } from "@/components/jobs/verify-panel";
import { Unavailable } from "@/components/requests/request-list";
import { EvidenceView } from "@/components/jobs/evidence-view";
import { getFieldRepository, getJobsRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await getJobsRepository().getSupervised(id);
  if (!res.ok) return (<><PageHeader title="Job" /><Unavailable message={res.error.message} /></>);
  const evidence = await getFieldRepository().getEvidence(id);
  return (
    <>
      <JobDetailView j={res.data} showTeam />
      {evidence.ok ? <EvidenceView e={evidence.data} /> : null}
      <VerifyPanel jobId={res.data.id} status={res.data.status} />
    </>
  );
}
