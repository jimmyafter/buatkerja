"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { JobStatus } from "@buatkerja/db-types";
import { canVerify } from "@buatkerja/data";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getJobsRepository } from "@/lib/repositories";

export function VerifyPanel({
  jobId,
  status,
}: {
  jobId: string;
  status: JobStatus;
}) {
  const router = useRouter();
  const [notes, setNotes] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!canVerify(status)) return null;

  async function go(result: "passed" | "failed") {
    if (result === "failed" && notes.trim().length === 0) {
      setMsg("Say what needs fixing.");
      return;
    }
    setBusy(true);
    const res = await getJobsRepository().verify(
      jobId,
      result,
      notes.trim() || undefined,
    );
    setBusy(false);
    if (!res.ok) {
      setMsg(res.error.message);
      return;
    }
    setMsg(null);
    router.refresh();
  }
  return (
    <Card className="mt-4 space-y-3">
      <h2 className="font-semibold">Check the work</h2>
      <label htmlFor="vn" className="block text-sm font-semibold">
        Notes (needed if it fails)
      </label>
      <textarea
        id="vn"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        rows={3}
        maxLength={1000}
        className="w-full rounded-md border-2 border-input bg-background p-3 text-base"
      />
      {msg ? (
        <p role="alert" className="font-medium text-destructive">
          {msg}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button
          variant="accent"
          disabled={busy}
          onClick={() => void go("passed")}
        >
          Pass
        </Button>
        <Button
          variant="destructive"
          disabled={busy}
          onClick={() => void go("failed")}
        >
          Send back for rework
        </Button>
      </div>
    </Card>
  );
}
