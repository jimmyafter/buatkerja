import Link from "next/link";
import { APPROVAL_LABEL, contractExpiresSoon } from "@buatkerja/data";
import { PageHeader } from "@/components/shell/app-shell";
import { ApprovalButtons } from "@/components/workforce/approval-buttons";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { Unavailable } from "@/components/requests/request-list";
import { APPROVAL_TONE } from "@/lib/approval-status";
import { getWorkforceRepository, todayMY } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page() {
  const repo = getWorkforceRepository();
  const [workers, partners] = await Promise.all([repo.listWorkers(), repo.listPartners()]);
  if (!workers.ok) return (<><PageHeader title="Workers" /><Unavailable message={workers.error.message} /></>);
  const today = todayMY();
  return (
    <>
      <PageHeader title="Workers" subtitle="Employees and approved outsourcing partners. Only approved people can be assigned to jobs." />
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="font-semibold">People</h2>
        <Link href="/admin/workers/invite" className="inline-flex min-h-11 items-center rounded-full bg-accent px-5 font-semibold text-accent-foreground">Invite a worker</Link>
      </div>
      {workers.data.length === 0 ? <Card><p className="font-semibold">No workers yet.</p></Card> : (
        <ul className="space-y-3">
          {workers.data.map((w) => (
            <li key={w.id}>
              <Link href={`/admin/workers/${w.id}`} className="flex min-h-16 flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4 hover:bg-secondary">
                <span className="min-w-0">
                  <span className="block text-base font-semibold">{w.name}</span>
                  <span className="block text-sm text-muted-foreground">{w.workerType === "employee" ? "Employee" : `Outsourced · ${w.partnerName ?? "no partner"}`} · {w.categories.join(", ") || "no services set"} · {w.activeJobs} active job{w.activeJobs === 1 ? "" : "s"}</span>
                </span>
                <StatusBadge tone={APPROVAL_TONE[w.approval]}>{APPROVAL_LABEL[w.approval]}</StatusBadge>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="mb-2 mt-6 flex items-center justify-between gap-3">
        <h2 className="font-semibold">Outsourcing partners</h2>
        <Link href="/admin/workers/partners/new" className="inline-flex min-h-11 items-center rounded-full border bg-card px-5 font-semibold hover:bg-secondary">Add partner</Link>
      </div>
      {partners.ok && partners.data.length ? (
        <ul className="space-y-3">
          {partners.data.map((p) => (
            <li key={p.id}>
              <Card className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{p.name}</p>
                    <p className="text-sm text-muted-foreground">{p.ssmRegistrationNo ? `SSM ${p.ssmRegistrationNo} · ` : ""}{p.workerCount} worker{p.workerCount === 1 ? "" : "s"} · {p.contractExpiresOn ? `contract ends ${p.contractExpiresOn}` : "no contract date"}</p>
                    {contractExpiresSoon(p, today) ? <p className="text-sm font-medium text-warning">Contract ends within 30 days.</p> : null}
                  </div>
                  <StatusBadge tone={APPROVAL_TONE[p.approval]}>{APPROVAL_LABEL[p.approval]}</StatusBadge>
                </div>
                <ApprovalButtons kind="partner" id={p.id} status={p.approval} contractExpiresOn={p.contractExpiresOn} />
              </Card>
            </li>
          ))}
        </ul>
      ) : <Card><p className="text-muted-foreground">{partners.ok ? "No partners yet." : partners.error.message}</p></Card>}
    </>
  );
}
