import { formatMyDateTime, type JobDetail } from "@buatkerja/data";
import { Card } from "@/components/ui/card";
import { ContactButtons } from "@/components/ui/contact-buttons";
import { StatusBadge } from "@/components/ui/status-badge";
import { PageHeader } from "@/components/shell/app-shell";
import { JOB_STATUS } from "@/lib/job-status";

/** Shows a job. Jobs never carry prices, so the same view is safe for workers. */
export function JobDetailView({
  j,
  showTeam,
}: {
  j: JobDetail;
  showTeam?: boolean;
}) {
  return (
    <>
      <PageHeader title={j.title} subtitle={j.jobNo} />
      <div className="mb-4">
        <StatusBadge tone={JOB_STATUS[j.status].tone}>
          {JOB_STATUS[j.status].label}
        </StatusBadge>
      </div>
      {j.info ? (
        <Card className="mb-4 border-2 border-primary">
          <h2 className="text-lg font-bold">What to do</h2>
          <p className="mt-1 text-xl font-extrabold">
            {j.info.category}: {j.info.requestTitle}
          </p>
          {j.info.description ? (
            <p className="mt-2 whitespace-pre-wrap">{j.info.description}</p>
          ) : null}
          <div className="mt-3 border-t pt-3">
            <p className="text-sm text-muted-foreground">Customer</p>
            <p className="font-semibold">{j.info.customerName}</p>
            {j.info.customerPhone ? (
              <ContactButtons phone={j.info.customerPhone} className="mt-1" />
            ) : (
              <p className="text-sm text-muted-foreground">
                No phone number given.
              </p>
            )}
          </div>
        </Card>
      ) : null}
      <Card>
        <dl className="grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-muted-foreground">When</dt>
            <dd className="font-medium">
              {formatMyDateTime(j.start)} to {formatMyDateTime(j.end)}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Site</dt>
            <dd className="font-medium">{j.siteAddress}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Site contact</dt>
            <dd className="font-medium">
              {[j.siteContactName, j.siteContactPhone]
                .filter(Boolean)
                .join(" · ") || "None given"}
            </dd>
          </div>
          {j.supervisorName ? (
            <div>
              <dt className="text-sm text-muted-foreground">Checked by</dt>
              <dd className="font-medium">{j.supervisorName}</dd>
            </div>
          ) : null}
          {j.siteAccessNotes ? (
            <div className="sm:col-span-2">
              <dt className="text-sm text-muted-foreground">Access notes</dt>
              <dd className="font-medium">{j.siteAccessNotes}</dd>
            </div>
          ) : null}
        </dl>
        <h2 className="mt-4 font-semibold">Scope of work</h2>
        <p className="mt-1 whitespace-pre-wrap">{j.scopeOfWork}</p>
      </Card>
      {showTeam ? (
        <Card className="mt-4">
          <h2 className="font-semibold">Team</h2>
          {j.assignments.length ? (
            <ul className="mt-2 list-disc pl-5">
              {j.assignments.map((a) => (
                <li key={a.id}>
                  {a.workerName} ({a.role})
                  {a.overrideReason
                    ? ` · double-booking approved: ${a.overrideReason}`
                    : ""}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-muted-foreground">
              Nobody is assigned yet.
            </p>
          )}
        </Card>
      ) : null}
      <Card className="mt-4">
        <h2 className="font-semibold">Checklist</h2>
        {j.checklist.length ? (
          <ul className="mt-2 space-y-1">
            {j.checklist.map((c) => (
              <li key={c.id}>
                {c.done ? "Done" : c.required ? "To do" : "Optional"}: {c.label}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-muted-foreground">
            No checklist for this service.
          </p>
        )}
      </Card>
      <Card className="mt-4">
        <h2 className="font-semibold">Progress</h2>
        {j.timeline.length ? (
          <ol className="mt-2 space-y-2">
            {j.timeline.map((t, i) => (
              <li key={i}>
                <span className="text-sm text-muted-foreground">
                  {formatMyDateTime(t.at)}
                </span>
                <br />
                {t.text}
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-1 text-muted-foreground">No updates yet.</p>
        )}
      </Card>
    </>
  );
}
