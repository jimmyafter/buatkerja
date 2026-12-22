import type {
  BookingSummary,
  QuotationSummary,
  RequestSummary,
} from "@buatkerja/data";

const FINISHED = ["completed", "invoiced", "closed", "cancelled", "rejected"];

export interface PortalSummary {
  openRequests: number;
  quotationsToReview: QuotationSummary[];
  nextBooking: BookingSummary | null;
}

/** Plain counts for the customer home. `now` is injectable for tests. */
export function summarisePortal(
  requests: RequestSummary[],
  quotes: QuotationSummary[],
  bookings: BookingSummary[],
  now: Date = new Date(),
): PortalSummary {
  const upcoming = bookings
    .filter((b) => b.status === "confirmed" && new Date(b.end) > now)
    .sort((a, b) => a.start.localeCompare(b.start));
  return {
    openRequests: requests.filter(
      (r) => r.status !== "draft" && !FINISHED.includes(r.status),
    ).length,
    quotationsToReview: quotes.filter((q) => q.latestStatus === "sent"),
    nextBooking: upcoming[0] ?? null,
  };
}
