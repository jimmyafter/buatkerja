import { describe, expect, it } from "vitest";
import type {
  BookingSummary,
  QuotationSummary,
  RequestSummary,
} from "@buatkerja/data";
import { summarisePortal } from "./portal-summary";

const req = (status: RequestSummary["status"]) =>
  ({ id: status, status }) as RequestSummary;
const booking = (
  id: string,
  start: string,
  end: string,
  status: BookingSummary["status"] = "confirmed",
) => ({ id, start, end, status }) as BookingSummary;
const quote = (latestStatus: QuotationSummary["latestStatus"]) =>
  ({ quotationId: latestStatus, latestStatus }) as QuotationSummary;

describe("summarisePortal", () => {
  const now = new Date("2026-01-10T00:00:00+08:00");
  it("counts open requests, ignoring drafts and finished ones", () => {
    const s = summarisePortal(
      [
        req("draft"),
        req("submitted"),
        req("booked"),
        req("completed"),
        req("cancelled"),
      ],
      [],
      [],
      now,
    );
    expect(s.openRequests).toBe(2);
  });
  it("finds quotations waiting for the customer", () => {
    expect(
      summarisePortal(
        [],
        [quote("sent"), quote("approved"), quote("draft")],
        [],
        now,
      ).quotationsToReview,
    ).toHaveLength(1);
  });
  it("picks the soonest upcoming confirmed booking", () => {
    const s = summarisePortal(
      [],
      [],
      [
        booking(
          "past",
          "2026-01-05T09:00:00+08:00",
          "2026-01-05T11:00:00+08:00",
        ),
        booking(
          "late",
          "2026-01-20T09:00:00+08:00",
          "2026-01-20T11:00:00+08:00",
        ),
        booking(
          "soon",
          "2026-01-12T09:00:00+08:00",
          "2026-01-12T11:00:00+08:00",
        ),
        booking(
          "gone",
          "2026-01-11T09:00:00+08:00",
          "2026-01-11T11:00:00+08:00",
          "cancelled",
        ),
      ],
      now,
    );
    expect(s.nextBooking?.id).toBe("soon");
  });
  it("is empty when there is nothing", () => {
    expect(summarisePortal([], [], [], now)).toEqual({
      openRequests: 0,
      quotationsToReview: [],
      nextBooking: null,
    });
  });
});
