"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { bookingProblem, type WorkerOption } from "@buatkerja/data";
import { bookingSchema } from "@buatkerja/validation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { getJobsRepository } from "@/lib/repositories";

const selectCls =
  "min-h-11 w-full rounded-md border-2 border-input bg-background px-3 text-base";

export function BookingForm({
  requestId,
  workers,
}: {
  requestId: string;
  workers: WorkerOption[];
}) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [needsOverride, setNeedsOverride] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const parsed = bookingSchema.safeParse({
      start: String(fd.get("start") ?? ""),
      worker_id: String(fd.get("worker_id") ?? ""),
      override_reason: String(fd.get("override_reason") ?? ""),
      scope_of_work: String(fd.get("scope_of_work") ?? ""),
    });
    if (!parsed.success) {
      setMsg(parsed.error.issues[0]?.message ?? "Please check the details.");
      return;
    }
    const problem = bookingProblem(parsed.data);
    if (problem) {
      setMsg(problem);
      return;
    }
    setBusy(true);
    const res = await getJobsRepository().confirmBooking(
      requestId,
      parsed.data,
    );
    setBusy(false);
    if (!res.ok) {
      setNeedsOverride(/conflict/i.test(res.error.message));
      setMsg(res.error.message);
      return;
    }
    router.push(`/admin/bookings/${res.data.bookingId}`);
  }

  if (workers.length === 0)
    return (
      <Card>
        <p className="font-semibold">No approved worker yet.</p>
        <p className="mt-1 text-muted-foreground">
          A booking needs a worker. Add and approve one under Workers first.
        </p>
      </Card>
    );
  return (
    <form onSubmit={onSubmit} noValidate className="max-w-2xl">
      <Card className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Times are Malaysia time. The scope is copied from the approved
          quotation (without prices) unless you write your own. A supervisor
          checks the work when the worker finishes.
        </p>
        <Field id="start" label="Starts">
          <Input id="start" name="start" type="datetime-local" />
        </Field>
        <Field id="worker_id" label="Worker">
          <select
            id="worker_id"
            name="worker_id"
            defaultValue=""
            className={selectCls}
          >
            <option value="" disabled>
              Choose a worker
            </option>
            {workers.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
                {w.partnerName ? ` (${w.partnerName})` : ""}
              </option>
            ))}
          </select>
        </Field>
        {needsOverride ? (
          <Field
            id="override_reason"
            label="Book anyway: why is this OK?"
            hint="This worker already has something at that time. Write the reason to book them anyway."
          >
            <Input
              id="override_reason"
              name="override_reason"
              maxLength={500}
            />
          </Field>
        ) : null}
        <Field id="scope_of_work" label="Scope of work (optional)">
          <textarea
            id="scope_of_work"
            name="scope_of_work"
            rows={4}
            maxLength={4000}
            className="w-full rounded-md border-2 border-input bg-background p-3 text-base"
          />
        </Field>
        {msg ? (
          <p role="alert" className="font-medium text-destructive">
            {msg}
          </p>
        ) : null}
        <Button type="submit" variant="accent" disabled={busy}>
          Confirm booking
        </Button>
      </Card>
    </form>
  );
}
