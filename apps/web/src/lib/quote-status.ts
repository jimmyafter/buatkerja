import type { QuoteStatus } from "@buatkerja/db-types";
import type { Tone } from "@/components/ui/status-badge";

export const QUOTE_STATUS: Record<QuoteStatus, { label: string; tone: Tone }> =
  {
    draft: { label: "Draft", tone: "neutral" },
    sent: { label: "Waiting for approval", tone: "warning" },
    approved: { label: "Approved", tone: "success" },
    rejected: { label: "Declined", tone: "danger" },
    superseded: { label: "Replaced by a newer version", tone: "neutral" },
    withdrawn: { label: "Withdrawn", tone: "neutral" },
    expired: { label: "Expired", tone: "danger" },
  };
