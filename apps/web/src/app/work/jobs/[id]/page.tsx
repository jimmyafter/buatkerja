import { canFlagExtraWork, canRecordEvidence } from "@buatkerja/data";
import { PageHeader } from "@/components/shell/app-shell";
import { FlagExtraWorkForm } from "@/components/changeorders/flag-form";
import { EvidenceView } from "@/components/jobs/evidence-view";
import { FieldPanels } from "@/components/jobs/field-panels";
import { JobDetailView } from "@/components/jobs/job-detail";
import { WorkerActions } from "@/components/jobs/worker-actions";
import { Unavailable } from "@/components/requests/request-list";
import { getFieldRepository, getJobsRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await getJobsRepository().getMyWork(id);
  if (!res.ok) return (<><PageHeader title="Job" /><Unavailable message={res.error.message} /></>);
  const open = canRecordEvidence(res.data.status);
  const evidence = await getFieldRepository().getEvidence(id);
  return (
    <>
      <JobDetailView j={res.data} />
      <WorkerActions jobId={res.data.id} status={res.data.status} />
      {open && evidence.ok ? <FieldPanels jobId={res.data.id} evidence={evidence.data} /> : null}
      {canFlagExtraWork(res.data.status) ? <FlagExtraWorkForm jobId={res.data.id} /> : null}
      {!open && evidence.ok ? <EvidenceView e={evidence.data} /> : null}
    </>
  );
}
