"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ApprovalStatus } from "@buatkerja/db-types";
import { approvalActionsFor, partnerApprovalProblem } from "@buatkerja/data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getWorkforceRepository, todayMY } from "@/lib/repositories";

const LABEL: Record<ApprovalStatus, string> = { approved: "Approve", rejected: "Reject", suspended: "Suspend", pending: "Move back to waiting" };

/** Approve / reject / suspend a worker or an outsourcing partner. A partner needs a contract end date to be approved. */
export function ApprovalButtons({ kind, id, status, contractExpiresOn }: { kind: "worker" | "partner"; id: string; status: ApprovalStatus; contractExpiresOn?: string | null }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [until, setUntil] = useState(contractExpiresOn ?? "");
  const actions = approvalActionsFor(status);
  if (actions.length === 0) return null;

  async function go(next: ApprovalStatus) {
    const repo = getWorkforceRepository();
    if (kind === "partner") {
      const problem = partnerApprovalProblem(next, until || undefined, todayMY());
      if (problem) { setMsg(problem); return; }
      if (next === "approved" && !until) { setMsg("Set the contract end date first."); return; }
    }
    setBusy(true);
    const res = kind === "worker" ? await repo.setWorkerApproval(id, next) : await repo.setPartnerApproval(id, next, until || undefined);
    setBusy(false);
    if (!res.ok) { setMsg(res.error.message); return; }
    setMsg(null); router.refresh();
  }
  return (
    <div className="space-y-2">
      {kind === "partner" && actions.includes("approved") ? (
        <label className="block text-sm font-semibold">Contract ends<Input type="date" value={until} onChange={(e) => setUntil(e.target.value)} className="mt-1 max-w-48" /></label>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {actions.map((a) => <Button key={a} variant={a === "approved" ? "accent" : "outline"} disabled={busy} onClick={() => void go(a)}>{LABEL[a]}</Button>)}
      </div>
      {msg ? <p role="alert" className="text-sm font-medium text-destructive">{msg}</p> : null}
    </div>
  );
}
