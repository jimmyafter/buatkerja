/**
 * TEST-ONLY FAKE. Not used by any production screen. Do not import from application code paths.
 */
import { timeOffSchema } from "@buatkerja/validation";
import {
  approvalActionsFor,
  partnerApprovalProblem,
  type PartnerRow,
  type WorkerDetail,
  type WorkforceRepository,
} from "../workforce";

export function createFakeWorkforceRepository(
  today = "2026-02-01",
): WorkforceRepository & {
  workers: Map<string, WorkerDetail>;
  partners: Map<string, PartnerRow>;
} {
  const partners = new Map<string, PartnerRow>([
    [
      "p1",
      {
        id: "p1",
        name: "Fix It Sdn Bhd",
        ssmRegistrationNo: "123",
        contactName: null,
        contactPhone: null,
        approval: "pending",
        contractExpiresOn: null,
        workerCount: 1,
      },
    ],
  ]);
  const workers = new Map<string, WorkerDetail>([
    [
      "w1",
      {
        id: "w1",
        name: "Ravi",
        workerType: "employee",
        partnerId: null,
        partnerName: null,
        approval: "pending",
        categories: ["Plumbing"],
        activeJobs: 0,
        timeOff: [],
        partnerApproval: null,
        partnerContractExpiresOn: null,
      },
    ],
    [
      "w2",
      {
        id: "w2",
        name: "Daniel",
        workerType: "outsourced",
        partnerId: "p1",
        partnerName: "Fix It Sdn Bhd",
        approval: "approved",
        categories: [],
        activeJobs: 1,
        timeOff: [],
        partnerApproval: "pending",
        partnerContractExpiresOn: null,
      },
    ],
  ]);
  let n = 0;
  const ok = <T>(data: T) => ({ ok: true as const, data });
  const err = (
    message: string,
    kind: "rule" | "not_found" | "invalid" = "rule",
  ) => ({ ok: false as const, error: { kind, message } });
  return {
    workers,
    partners,
    listWorkers: async () => ok([...workers.values()]),
    getWorker: async (id) => {
      const w = workers.get(id);
      return w ? ok(w) : err("worker not found", "not_found");
    },
    setWorkerApproval: async (id, status) => {
      const w = workers.get(id);
      if (!w) return err("worker not found", "not_found");
      if (!approvalActionsFor(w.approval).includes(status))
        return err(`cannot change from ${w.approval} to ${status}`);
      w.approval = status;
      return ok(null);
    },
    listPartners: async () => ok([...partners.values()]),
    setPartnerApproval: async (id, status, contractExpiresOn) => {
      const p = partners.get(id);
      if (!p) return err("partner not found", "not_found");
      if (!approvalActionsFor(p.approval).includes(status))
        return err(`cannot change from ${p.approval} to ${status}`);
      const problem = partnerApprovalProblem(status, contractExpiresOn, today);
      if (problem) return err(problem);
      p.approval = status;
      p.contractExpiresOn = contractExpiresOn ?? p.contractExpiresOn;
      for (const w of workers.values())
        if (w.partnerId === id) {
          w.partnerApproval = status;
          w.partnerContractExpiresOn = p.contractExpiresOn;
        }
      return ok(null);
    },
    addPartner: async () => ok(null),
    createInvite: async () => ok(`token-${++n}`),
    listInvites: async () => ok([]),
    revokeInvite: async () => ok(null),
    listCategories: async () => ok([]),
    addTimeOff: async (workerId, input) => {
      const w = workers.get(workerId);
      if (!w) return err("worker not found", "not_found");
      const parsed = timeOffSchema.safeParse(input);
      if (!parsed.success)
        return err(parsed.error.issues[0]?.message ?? "invalid", "invalid");
      w.timeOff.push({
        id: `t-${++n}`,
        kind: parsed.data.kind,
        startsAt: parsed.data.starts_at,
        endsAt: parsed.data.ends_at,
        reason: parsed.data.reason ?? null,
      });
      return ok(null);
    },
  };
}
