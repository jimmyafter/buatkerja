"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { JobStatus } from "@buatkerja/db-types";
import { canAssign, type Assignment, type WorkerOption } from "@buatkerja/data";
import { assignmentSchema } from "@buatkerja/validation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/input";
import { getJobsRepository } from "@/lib/repositories";

const selectCls =
  "min-h-11 w-full rounded-md border-2 border-input bg-card px-3 text-base";

export function AssignPanel({
  jobId,
  status,
  workers,
  assignments,
}: {
  jobId: string;
  status: JobStatus;
  workers: WorkerOption[];
  assignments: Assignment[];
}) {
  const router = useRouter();
  const [workerId, setWorkerId] = useState("");
  const [role, setRole] = useState<"lead" | "crew">(
    assignments.length ? "crew" : "lead",
  );
  const [override, setOverride] = useState("");
  const [releaseReason, setReleaseReason] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [needsOverride, setNeedsOverride] = useState(false);
  const [busy, setBusy] = useState(false);
  const [releasing, setReleasing] = useState<string | null>(null);

  async function assign() {
    const parsed = assignmentSchema.safeParse({
      worker_id: workerId,
      role,
      override_reason: override,
    });
    if (!parsed.success) {
      setMsg(parsed.error.issues[0]?.message ?? "Check the details.");
      return;
    }
    setBusy(true);
    const res = await getJobsRepository().assignWorker(jobId, parsed.data);
    setBusy(false);
    if (!res.ok) {
      setNeedsOverride(/conflict/i.test(res.error.message));
      setMsg(res.error.message);
      return;
    }
    setMsg(null);
    setWorkerId("");
    setOverride("");
    setNeedsOverride(false);
    router.refresh();
  }
  async function release(id: string) {
    if (releaseReason.trim().length < 3) {
      setMsg("Write why you are releasing this worker first.");
      return;
    }
    setBusy(true);
    const res = await getJobsRepository().releaseWorker(
      id,
      releaseReason.trim(),
    );
    setBusy(false);
    if (!res.ok) {
      setMsg(res.error.message);
      return;
    }
    setMsg(null);
    setReleaseReason("");
    setReleasing(null);
    router.refresh();
  }

  if (!canAssign(status)) return null;
  const assignedIds = new Set(assignments.map((a) => a.workerId));
  const available = workers.filter((w) => !assignedIds.has(w.id));
  const addForm = (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          id="worker"
          label={assignments.length ? "Add a worker" : "Worker"}
        >
          <select
            id="worker"
            value={workerId}
            onChange={(e) => setWorkerId(e.target.value)}
            className={selectCls}
          >
            <option value="">Choose a worker</option>
            {available.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
                {w.partnerName ? ` (${w.partnerName})` : ""}
              </option>
            ))}
          </select>
        </Field>
        <Field id="role" label="Role">
          <select
            id="role"
            value={role}
            onChange={(e) => setRole(e.target.value as "lead" | "crew")}
            className={selectCls}
          >
            <option value="crew">Crew (helper)</option>
            <option value="lead">Lead</option>
          </select>
        </Field>
      </div>
      {needsOverride ? (
        <Field
          id="override"
          label="Why is the double-booking acceptable?"
          hint="At least 5 characters. This is saved on the job."
        >
          <textarea
            id="override"
            value={override}
            onChange={(e) => setOverride(e.target.value)}
            rows={2}
            maxLength={300}
            className="w-full rounded-md border-2 border-input bg-card p-3 text-base"
          />
        </Field>
      ) : null}
      <Button variant="accent" disabled={busy} onClick={() => void assign()}>
        {needsOverride
          ? "Assign anyway"
          : assignments.length
            ? "Add to the team"
            : "Assign"}
      </Button>
    </div>
  );
  return (
    <Card className="mt-4 space-y-4">
      <h2 className="font-semibold">Team</h2>
      {assignments.length === 0 ? (
        <>
          <p className="text-muted-foreground">
            Nobody is assigned yet. Choose who will do this job.
          </p>
          {addForm}
        </>
      ) : (
        <>
          <ul className="space-y-2">
            {assignments.map((a) => (
              <li
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-secondary px-4 py-3"
              >
                <span>
                  <span className="font-semibold">{a.workerName}</span>{" "}
                  <span className="text-muted-foreground">
                    ({a.role === "lead" ? "lead" : "crew"})
                  </span>
                  {a.overrideReason ? (
                    <span className="block text-sm text-muted-foreground">
                      Double-booking approved: {a.overrideReason}
                    </span>
                  ) : null}
                </span>
                <Button
                  variant="outline"
                  className="min-h-9 border-input px-3 text-sm"
                  disabled={busy}
                  onClick={() => {
                    setReleasing(releasing === a.id ? null : a.id);
                    setMsg(null);
                  }}
                >
                  Change or remove
                </Button>
                {releasing === a.id ? (
                  <div className="w-full space-y-2 border-t pt-3">
                    <label
                      htmlFor={`rr-${a.id}`}
                      className="block text-sm font-semibold"
                    >
                      Why is {a.workerName} being taken off this job?
                    </label>
                    <textarea
                      id={`rr-${a.id}`}
                      value={releaseReason}
                      onChange={(e) => setReleaseReason(e.target.value)}
                      rows={2}
                      maxLength={300}
                      className="w-full rounded-md border-2 border-input bg-card p-3 text-base"
                    />
                    <p className="text-sm text-muted-foreground">
                      After removing, add the replacement under &quot;Add
                      another worker&quot; below.
                    </p>
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() => void release(a.id)}
                    >
                      Remove {a.workerName}
                    </Button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
          {msg && releasing ? (
            <p role="alert" className="font-medium text-destructive">
              {msg}
            </p>
          ) : null}
          <details className="rounded-xl border bg-card">
            <summary className="min-h-11 cursor-pointer list-none px-4 py-3 font-semibold">
              + Add another worker
            </summary>
            <div className="border-t p-4">{addForm}</div>
          </details>
        </>
      )}
      {msg && !releasing ? (
        <p role="alert" className="font-medium text-destructive">
          {msg}
        </p>
      ) : null}
    </Card>
  );
}
