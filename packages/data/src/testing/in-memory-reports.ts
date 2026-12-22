/**
 * TEST-ONLY FAKE. Not used by any production screen. Do not import from application code paths.
 */
import {
  periodRange,
  type ReportData,
  type ReportPeriod,
  type ReportsRepository,
} from "../reports";

export function createFakeReportsRepository(
  today = "2027-01-21",
): ReportsRepository {
  return {
    get: async (period: ReportPeriod) => {
      const { from, to } = periodRange(period, today);
      const data: ReportData = {
        period,
        from,
        to,
        billed: 48200,
        previousBilled: 43000,
        collected: 35500,
        outstanding: 12700,
        overdueCount: 3,
        openInvoiceCount: 7,
        jobsVerified: 24,
        avgDaysToVerify: 3.2,
        money: [
          { label: "W1", billed: 9800, collected: 7200 },
          { label: "W2", billed: 11400, collected: 9900 },
        ],
        quotations: {
          received: 64,
          sent: 52,
          approved: 38,
          declined: 9,
          waiting: 5,
        },
        jobsByStatus: {
          scheduled: 11,
          in_progress: 8,
          pending_verification: 4,
          verified: 24,
          rework_required: 2,
        },
        workers: [
          { name: "Hafiz", activeJobs: 3, hoursThisWeek: 34, note: null },
        ],
        extraWork: {
          approvedTotal: 3850,
          approved: 6,
          waiting: 2,
          declined: 1,
        },
      };
      return { ok: true as const, data };
    },
  };
}
