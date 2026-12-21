import { APPROVAL_LABEL, canBeAssigned, formatMyDateTime } from "@buatkerja/data";
import { PageHeader } from "@/components/shell/app-shell";
import { ApprovalButtons } from "@/components/workforce/approval-buttons";
import { TimeOffForm } from "@/components/workforce/time-off-form";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { Unavailable } from "@/components/requests/request-list";
import { APPROVAL_TONE } from "@/lib/approval-status";
import { getWorkforceRepository, todayMY } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await getWorkforceRepository().getWorker(id);
  if (!res.ok) return (<><PageHeader title="Worker" /><Unavailable message={res.error.message} /></>);
  const w = res.data;
  const assignable = canBeAssigned(w, todayMY());
  return (
    <>
      <PageHeader title={w.name} subtitle={w.workerType === "employee" ? "Employee" : `Outsourced · ${w.partnerName ?? ""}`} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <StatusBadge tone={APPROVAL_TONE[w.approval]}>{APPROVAL_LABEL[w.approval]}</StatusBadge>
        <span className="text-sm text-muted-foreground">{assignable ? "Can be assigned to jobs." : "Cannot be assigned to jobs right now."}</span>
      </div>
      <Card className="space-y-3">
        <p className="text-sm text-muted-foreground">Services: {w.categories.join(", ") || "none set"} · {w.activeJobs} active job{w.activeJobs === 1 ? "" : "s"}</p>
        {w.workerType === "outsourced" && w.partnerApproval !== "approved" ? <p className="text-sm font-medium text-warning">Their partner company is not currently approved, so they cannot be assigned.</p> : null}
        <ApprovalButtons kind="worker" id={w.id} status={w.approval} />
      </Card>
      <Card className="mt-4">
        <h2 className="font-semibold">Time off</h2>
        {w.timeOff.length ? (
          <ul className="mt-2 space-y-1">{w.timeOff.map((t) => <li key={t.id}>{t.kind}: {formatMyDateTime(t.startsAt.includes("+") || t.startsAt.endsWith("Z") ? t.startsAt : `${t.startsAt}:00+08:00`)} to {formatMyDateTime(t.endsAt.includes("+") || t.endsAt.endsWith("Z") ? t.endsAt : `${t.endsAt}:00+08:00`)}{t.reason ? ` · ${t.reason}` : ""}</li>)}</ul>
        ) : <p className="mt-1 text-muted-foreground">None recorded.</p>}
      </Card>
      <TimeOffForm workerId={w.id} />
    </>
  );
}
