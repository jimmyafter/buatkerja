import {
  NOT_CONFIGURED,
  type AccountRepository,
  type RequestsRepository,
} from "@buatkerja/data";

import {
  createAccountRepository,
  createBillingRepository,
  createWorkforceRepository,
  createChangeOrdersRepository,
  createFieldRepository,
  createJobsRepository,
  createQuotationsRepository,
  createRequestsRepository,
} from "@/lib/supabase-repos";
import { createBrowserSupabase } from "@/lib/supabase/browser";

/**
 * Repositories for CLIENT components (buttons and forms): they talk to Supabase from the browser as the signed-in
 * person. Server components must import from `repositories-server` instead, which uses the cookie session.
 */
export function getRequestsRepository(): RequestsRepository {
  return createRequestsRepository(createBrowserSupabase);
}

export function getAccountRepository(): AccountRepository {
  return createAccountRepository(createBrowserSupabase);
}

import { type QuotationsRepository } from "@buatkerja/data";

export function getQuotationsRepository(): QuotationsRepository {
  return createQuotationsRepository(createBrowserSupabase);
}

/** Today's date in Malaysia (YYYY-MM-DD), used to decide whether an offer has expired. */
export function todayMY(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kuala_Lumpur",
  }).format(new Date());
}

import { type JobsRepository } from "@buatkerja/data";

export function getJobsRepository(): JobsRepository {
  return createJobsRepository(createBrowserSupabase);
}

import { type FieldRepository } from "@buatkerja/data";

export function getFieldRepository(): FieldRepository {
  return createFieldRepository(createBrowserSupabase);
}

import { type BillingRepository } from "@buatkerja/data";

export function getBillingRepository(): BillingRepository {
  return createBillingRepository(createBrowserSupabase);
}

import {
  type ChangeOrdersRepository,
  type WorkforceRepository,
} from "@buatkerja/data";

export function getWorkforceRepository(): WorkforceRepository {
  return createWorkforceRepository(createBrowserSupabase);
}

export function getChangeOrdersRepository(): ChangeOrdersRepository {
  return createChangeOrdersRepository(createBrowserSupabase);
}

import { type ReportsRepository } from "@buatkerja/data";

const unconnectedReports: ReportsRepository = {
  get: async () => NOT_CONFIGURED,
};
export function getReportsRepository(): ReportsRepository {
  return unconnectedReports;
}
