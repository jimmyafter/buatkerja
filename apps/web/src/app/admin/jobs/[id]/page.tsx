import { PageHeader } from "@/components/shell/app-shell";
import { VerifyPanel } from "@/components/jobs/verify-panel";
import { AssignPanel } from "@/components/jobs/assign-panel";
import { JobDetailView } from "@/components/jobs/job-detail";
import { Unavailable } from "@/components/requests/request-list";
import { EvidenceView } from "@/components/jobs/evidence-view";
import { DepositBanner } from "@/components/jobs/deposit-banner";
import { canAssign, canRaiseChangeOrder } from "@buatkerja/data";
import { JobExtraWork } from "@/components/changeorders/job-extra-work";
import {
  getChangeOrdersRepository,
  getFieldRepository,
  getJobsRepository,
} from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const repo = getJobsRepository();
  const co = getChangeOrdersRepository();
  const [job, workers, evidence, flags, orders] = await Promise.all([
    repo.getJob(id),
    repo.listAssignableWorkers(),
    getFieldRepository().getEvidence(id),
    co.listFlagged({ jobId: id }),
    co.listForJob(id),
  ]);
  if (!job.ok)
    return (
      <>
        <PageHeader title="Job" />
        <Unavailable message={job.error.message} />
      </>
    );
  return (
    <>
      {job.data.deposit ? <DepositBanner deposit={job.data.deposit} /> : null}
      <JobDetailView j={job.data} showTeam={!canAssign(job.data.status)} />
      <AssignPanel
        jobId={job.data.id}
        status={job.data.status}
        workers={workers.ok ? workers.data : []}
        assignments={job.data.assignments}
      />
      {evidence.ok ? <EvidenceView e={evidence.data} /> : null}
      <VerifyPanel jobId={job.data.id} status={job.data.status} />
      <JobExtraWork
        jobId={job.data.id}
        flags={flags.ok ? flags.data : []}
        orders={orders.ok ? orders.data : []}
        canRaise={canRaiseChangeOrder(job.data.status)}
      />
    </>
  );
}
