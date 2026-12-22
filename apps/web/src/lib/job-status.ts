import type { BookingStatus, JobStatus } from "@buatkerja/db-types";
import type { Tone } from "@/components/ui/status-badge";

export const BOOKING_STATUS: Record<
  BookingStatus,
  { label: string; tone: Tone }
> = {
  confirmed: { label: "Confirmed", tone: "success" },
  completed: { label: "Completed", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const JOB_STATUS: Record<JobStatus, { label: string; tone: Tone }> = {
  scheduled: { label: "Scheduled", tone: "neutral" },
  en_route: { label: "On the way", tone: "warning" },
  arrived: { label: "Arrived", tone: "warning" },
  in_progress: { label: "In progress", tone: "warning" },
  pending_verification: { label: "Waiting for check", tone: "warning" },
  rework_required: { label: "Needs rework", tone: "danger" },
  verified: { label: "Verified", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};
