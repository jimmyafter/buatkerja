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
  "min-h-11 w-full rounded-md border-2 border-input bg-background px-3 text-base";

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
  const [role, setRole] = useState<"lead" | "crew">("crew");
  const [override, setOverride] = useState("");
  const [releaseReason, setReleaseReason] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [needsOverride, setNeedsOverride] = useState(false);
  const [busy, setBusy] = useState(false);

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
    router.refresh();
  }

  if (!canAssign(status)) return null;
  return (
    <Card className="mt-4 space-y-4">
      <h2 className="font-semibold">Assign workers</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="worker" label="Worker">
          <select
            id="worker"
            value={workerId}
            onChange={(e) => setWorkerId(e.target.value)}
            className={selectCls}
          >
            <option value="">Choose a worker</option>
            {workers.map((w) => (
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
            <option value="crew">Crew</option>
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
            className="w-full rounded-md border-2 border-input bg-background p-3 text-base"
          />
        </Field>
      ) : null}
      {msg ? (
        <p role="alert" className="font-medium text-destructive">
          {msg}
        </p>
      ) : null}
      <Button variant="accent" disabled={busy} onClick={() => void assign()}>
        {needsOverride ? "Assign anyway" : "Assign"}
      </Button>

      {assignments.length ? (
        <div className="space-y-2 border-t pt-4">
          <label htmlFor="rr" className="block text-sm font-semibold">
            Reason for releasing a worker
          </label>
          <textarea
            id="rr"
            value={releaseReason}
            onChange={(e) => setReleaseReason(e.target.value)}
            rows={2}
            maxLength={300}
            className="w-full rounded-md border-2 border-input bg-background p-3 text-base"
          />
          <div className="flex flex-wrap gap-2">
            {assignments.map((a) => (
              <Button
                key={a.id}
                variant="outline"
                disabled={busy}
                onClick={() => void release(a.id)}
              >
                Release {a.workerName}
              </Button>
            ))}
          </div>
        </div>
      ) : null}
    </Card>
  );
}
