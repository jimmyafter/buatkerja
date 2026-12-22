"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { BookingStatus, JobStatus } from "@buatkerja/db-types";
import { canCancelBooking } from "@buatkerja/data";
import { cancelReasonSchema } from "@buatkerja/validation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getJobsRepository } from "@/lib/repositories";

export function BookingCancelPanel({
  bookingId,
  status,
  jobStatus,
}: {
  bookingId: string;
  status: BookingStatus;
  jobStatus: JobStatus | null;
}) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!canCancelBooking(status, jobStatus)) return null;

  async function confirm() {
    const parsed = cancelReasonSchema.safeParse({ reason });
    if (!parsed.success) {
      setMsg(parsed.error.issues[0]?.message ?? "Give a reason.");
      return;
    }
    setBusy(true);
    const res = await getJobsRepository().cancelBooking(
      bookingId,
      parsed.data.reason,
    );
    setBusy(false);
    if (!res.ok) {
      setMsg(res.error.message);
      return;
    }
    router.refresh();
  }
  return (
    <Card className="mt-4 space-y-3">
      <label htmlFor="bc" className="block font-semibold">
        Cancel this booking
      </label>
      <p className="text-sm text-muted-foreground">
        Workers are released and the request goes back to Approved so it can be
        booked again.
      </p>
      <textarea
        id="bc"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        rows={2}
        maxLength={500}
        className="w-full rounded-md border-2 border-input bg-background p-3 text-base"
      />
      {msg ? (
        <p role="alert" className="font-medium text-destructive">
          {msg}
        </p>
      ) : null}
      <Button
        variant="destructive"
        disabled={busy}
        onClick={() => void confirm()}
      >
        Cancel booking
      </Button>
    </Card>
  );
}
