import type { RequestStatus } from "@buatkerja/db-types";
import type { Tone } from "@/components/ui/status-badge";

/** Customer-facing wording and tone for each request status. */
export const REQUEST_STATUS: Record<
  RequestStatus,
  { label: string; tone: Tone }
> = {
  draft: { label: "Draft", tone: "neutral" },
  submitted: { label: "Submitted", tone: "warning" },
  under_review: { label: "Under review", tone: "warning" },
  info_requested: { label: "We need more info", tone: "danger" },
  quoted: { label: "Quotation ready", tone: "warning" },
  approved: { label: "Approved", tone: "success" },
  booked: { label: "Booked", tone: "success" },
  in_progress: { label: "In progress", tone: "success" },
  completed: { label: "Completed", tone: "success" },
  invoiced: { label: "Invoiced", tone: "neutral" },
  closed: { label: "Closed", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "neutral" },
  rejected: { label: "Declined", tone: "danger" },
};
