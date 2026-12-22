import type { ApprovalStatus } from "@buatkerja/db-types";
import type { Tone } from "@/components/ui/status-badge";

export const APPROVAL_TONE: Record<ApprovalStatus, Tone> = {
  pending: "warning",
  approved: "success",
  suspended: "danger",
  rejected: "danger",
};
