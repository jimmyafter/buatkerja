import type { CoStatus } from "@buatkerja/db-types";
import type { Tone } from "@/components/ui/status-badge";

export const CO_TONE: Record<CoStatus, Tone> = {
  draft: "neutral",
  sent: "warning",
  approved: "success",
  rejected: "danger",
  withdrawn: "neutral",
};
