import type { CoStatus, JobStatus } from "@buatkerja/db-types";
import type { ChangeOrderDraftInput } from "@buatkerja/validation";
import type { QuotationItem } from "./quotations";
import type { Result } from "./rpc";

export interface FlaggedWork {
  id: string;
  jobId: string;
  jobNo: string;
  jobTitle: string;
  description: string;
  raisedByName: string;
  createdAt: string;
  status: "open" | "converted" | "dismissed";
}
export interface ChangeOrderSummary {
  id: string;
  coNo: string;
  jobId: string;
  jobNo: string;
  title: string;
  customerName: string;
  status: CoStatus;
  total: number;
}
export interface ChangeOrderDetail extends ChangeOrderSummary {
  description: string;
  items: QuotationItem[];
  subtotal: number;
  taxAmount: number;
  sentAt: string | null;
  respondedAt: string | null;
  responseNote: string | null;
  responseChannel: "portal" | "admin_recorded" | null;
}
export type ChangeOrderDecision = "approve" | "reject";

/**
 * Extra, chargeable work found during a job. Workers only FLAG it (no prices). An admin turns a flag into a change order,
 * prices it, and sends it; the customer approves before the work is billed. Maps onto change_order_requests and the
 * create_change_order, send_change_order, withdraw_change_order, respond_to_change_order and record_change_order_response RPCs.
 */
export interface ChangeOrdersRepository {
  // worker
  flagExtraWork(jobId: string, description: string): Promise<Result<null>>;
  // back office
  listFlagged(filter?: { jobId?: string }): Promise<Result<FlaggedWork[]>>;
  dismissFlag(flagId: string): Promise<Result<null>>;
  create(
    jobId: string,
    input: { title: string; description?: string; sourceFlagId?: string },
  ): Promise<Result<{ changeOrderId: string }>>;
  listForJob(jobId: string): Promise<Result<ChangeOrderSummary[]>>;
  listAll(): Promise<Result<ChangeOrderSummary[]>>;
  get(id: string): Promise<Result<ChangeOrderDetail>>;
  saveDraft(id: string, input: ChangeOrderDraftInput): Promise<Result<null>>;
  send(id: string): Promise<Result<null>>;
  withdraw(id: string, reason: string): Promise<Result<null>>;
  recordResponse(
    id: string,
    decision: ChangeOrderDecision,
    note: string,
  ): Promise<Result<null>>;
  // customer
  listMine(): Promise<Result<ChangeOrderSummary[]>>;
  getMine(id: string): Promise<Result<ChangeOrderDetail>>;
  respond(
    id: string,
    decision: ChangeOrderDecision,
    note?: string,
  ): Promise<Result<null>>;
}

export const CO_STATUS_LABEL: Record<CoStatus, string> = {
  draft: "Draft",
  sent: "Waiting for approval",
  approved: "Approved",
  rejected: "Declined",
  withdrawn: "Withdrawn",
};

/** Workers can flag extra work only on an active job (mirrors cor_guard). */
export function canFlagExtraWork(status: JobStatus): boolean {
  return status === "in_progress" || status === "rework_required";
}
/** Staff can raise a change order a little longer, until the job is verified (mirrors change_orders_guard). */
export function canRaiseChangeOrder(status: JobStatus): boolean {
  return (
    status === "in_progress" ||
    status === "rework_required" ||
    status === "pending_verification"
  );
}

export type ChangeOrderAction =
  | "edit"
  | "send"
  | "withdraw"
  | "record_response";
export function changeOrderActionsFor(status: CoStatus): ChangeOrderAction[] {
  switch (status) {
    case "draft":
      return ["edit", "send", "withdraw"];
    case "sent":
      return ["withdraw", "record_response"];
    default:
      return [];
  }
}
export function canRespondToChangeOrder(status: CoStatus): boolean {
  return status === "sent";
}
