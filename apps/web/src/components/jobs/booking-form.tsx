"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { bookingProblem, type Person } from "@buatkerja/data";
import { bookingSchema } from "@buatkerja/validation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { getJobsRepository } from "@/lib/repositories";

const selectCls =
  "min-h-11 w-full rounded-md border-2 border-input bg-background px-3 text-base";

export function BookingForm({
  requestId,
  supervisors,
}: {
  requestId: string;
  supervisors: Person[];
}) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const parsed = bookingSchema.safeParse({
      start: String(fd.get("start") ?? ""),
      end: String(fd.get("end") ?? ""),
      supervisor_id: String(fd.get("supervisor_id") ?? ""),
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
      setMsg(res.error.message);
      return;
    }
    router.push(`/admin/bookings/${res.data.bookingId}`);
  }

  if (supervisors.length === 0)
    return (
      <Card>
        <p className="font-semibold">No active supervisor yet.</p>
        <p className="mt-1 text-muted-foreground">
          A booking needs a supervisor to check the work. Add one first.
        </p>
      </Card>
    );
  return (
    <form onSubmit={onSubmit} noValidate className="max-w-2xl">
      <Card className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Times are Malaysia time. The scope is copied from the approved
          quotation (without prices) unless you write your own.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="start" label="Starts">
            <Input id="start" name="start" type="datetime-local" />
          </Field>
          <Field id="end" label="Ends">
            <Input id="end" name="end" type="datetime-local" />
          </Field>
        </div>
        <Field id="supervisor_id" label="Supervisor">
          <select
            id="supervisor_id"
            name="supervisor_id"
            defaultValue=""
            className={selectCls}
          >
            <option value="" disabled>
              Choose a supervisor
            </option>
            {supervisors.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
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
