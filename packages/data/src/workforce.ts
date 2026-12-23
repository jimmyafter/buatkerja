import type { ApprovalStatus, WorkerType } from "@buatkerja/db-types";
import type { TimeOffInput } from "@buatkerja/validation";
import type { Result } from "./rpc";

export interface PartnerRow {
  id: string;
  name: string;
  ssmRegistrationNo: string | null;
  contactName: string | null;
  contactPhone: string | null;
  approval: ApprovalStatus;
  contractExpiresOn: string | null;
  workerCount: number;
}
export interface WorkerRow {
  id: string;
  name: string;
  workerType: WorkerType;
  partnerId: string | null;
  partnerName: string | null;
  approval: ApprovalStatus;
  categories: string[];
  activeJobs: number;
}
export interface TimeOffRecord {
  id: string;
  kind: "leave" | "unavailable" | "training";
  startsAt: string;
  endsAt: string;
  reason: string | null;
}
export interface WorkerInvite {
  id: string;
  fullName: string;
  phone: string | null;
  workerType: WorkerType;
  expiresAt: string;
  usedAt: string | null;
  revokedAt: string | null;
}
export interface NewWorkerInvite {
  fullName: string;
  phone?: string;
  workerType: WorkerType;
  partnerId?: string;
  categoryIds: string[];
}
export interface WorkerDetail extends WorkerRow {
  timeOff: TimeOffRecord[];
  partnerApproval: ApprovalStatus | null;
  partnerContractExpiresOn: string | null;
}

/**
 * Workforce management for ops admins. Creating a worker needs a sign-in account, so adding people comes with
 * the Supabase step; this covers approving, suspending and scheduling the people who already exist.
 */
export interface WorkforceRepository {
  listWorkers(): Promise<Result<WorkerRow[]>>;
  getWorker(id: string): Promise<Result<WorkerDetail>>;
  setWorkerApproval(id: string, status: ApprovalStatus): Promise<Result<null>>;
  listPartners(): Promise<Result<PartnerRow[]>>;
  setPartnerApproval(
    id: string,
    status: ApprovalStatus,
    contractExpiresOn?: string,
  ): Promise<Result<null>>;
  addPartner(input: {
    name: string;
    ssmRegistrationNo?: string;
    contactName?: string;
    contactPhone?: string;
  }): Promise<Result<null>>;
  addTimeOff(workerId: string, input: TimeOffInput): Promise<Result<null>>;
  /** Creates a one-time sign-up link. The token is shown once and never stored in plain. */
  createInvite(input: NewWorkerInvite): Promise<Result<string>>;
  listInvites(): Promise<Result<WorkerInvite[]>>;
  revokeInvite(id: string): Promise<Result<null>>;
  listCategories(): Promise<Result<{ id: string; name: string }[]>>;
}

export const APPROVAL_LABEL: Record<ApprovalStatus, string> = {
  pending: "Waiting for approval",
  approved: "Approved",
  suspended: "Suspended",
  rejected: "Rejected",
};

/** Which approval changes the screens offer (the database holds the data; these are the company's rules). */
export function approvalActionsFor(status: ApprovalStatus): ApprovalStatus[] {
  switch (status) {
    case "pending":
      return ["approved", "rejected"];
    case "approved":
      return ["suspended"];
    case "suspended":
      return ["approved"];
    default:
      return [];
  }
}

/** Mirrors available_workers / the assignment guard: approved, and for outsourced staff an approved, unexpired partner. */
export function canBeAssigned(
  w: Pick<
    WorkerDetail,
    "approval" | "workerType" | "partnerApproval" | "partnerContractExpiresOn"
  >,
  today: string,
): boolean {
  if (w.approval !== "approved") return false;
  if (w.workerType === "employee") return true;
  return (
    w.partnerApproval === "approved" &&
    (w.partnerContractExpiresOn === null || w.partnerContractExpiresOn >= today)
  );
}

/** Approving a partner needs a contract that has not already expired. */
export function partnerApprovalProblem(
  status: ApprovalStatus,
  contractExpiresOn: string | undefined,
  today: string,
): string | null {
  if (status === "approved" && contractExpiresOn && contractExpiresOn < today)
    return "The contract has already expired. Set a later end date.";
  return null;
}

export function contractExpiresSoon(
  p: Pick<PartnerRow, "contractExpiresOn" | "approval">,
  today: string,
  days = 30,
): boolean {
  if (
    p.approval !== "approved" ||
    !p.contractExpiresOn ||
    p.contractExpiresOn < today
  )
    return false;
  const ms =
    new Date(`${p.contractExpiresOn}T00:00:00Z`).getTime() -
    new Date(`${today}T00:00:00Z`).getTime();
  return ms / 86_400_000 <= days;
}
