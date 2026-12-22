"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { JobStatus } from "@buatkerja/db-types";
import { workerActionsFor, type WorkerAction } from "@buatkerja/data";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getJobsRepository } from "@/lib/repositories";

const LABEL: Record<WorkerAction, string> = {
  en_route: "I'm on my way",
  arrived: "I've arrived",
  start: "Start work",
};

export function WorkerActions({
  jobId,
  status,
}: {
  jobId: string;
  status: JobStatus;
}) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const actions = workerActionsFor(status);
  if (actions.length === 0) return null;

  async function run(a: WorkerAction) {
    setBusy(true);
    const repo = getJobsRepository();
    const res =
      a === "start"
        ? await repo.startJob(jobId)
        : await repo.setTravel(jobId, a);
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
      {msg ? (
        <p role="alert" className="font-medium text-destructive">
          {msg}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        {actions.map((a) => (
          <Button
            key={a}
            variant={a === "start" ? "accent" : "outline"}
            disabled={busy}
            onClick={() => void run(a)}
          >
            {LABEL[a]}
          </Button>
        ))}
      </div>
    </Card>
  );
}
