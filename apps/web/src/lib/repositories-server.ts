import { createServerSupabase } from "@/lib/supabase/server";
import {
  createAccountRepository,
  createBillingRepository,
  createWorkforceRepository,
  createReportsRepository,
  createChangeOrdersRepository,
  createFieldRepository,
  createJobsRepository,
  createQuotationsRepository,
  createRequestsRepository,
} from "@/lib/supabase-repos";

/**
 * Repositories for SERVER components: they act as the signed-in visitor using the cookie session.
 * Pages import from here; everything not yet backed by the database is re-exported from `repositories`.
 */
export * from "@/lib/repositories";
export { todayMY } from "@/lib/repositories";

export function getRequestsRepository() {
  return createRequestsRepository(createServerSupabase);
}

export function getAccountRepository() {
  return createAccountRepository(createServerSupabase);
}

export function getQuotationsRepository() {
  return createQuotationsRepository(createServerSupabase);
}

export function getJobsRepository() {
  return createJobsRepository(createServerSupabase);
}

export function getFieldRepository() {
  return createFieldRepository(createServerSupabase);
}

export function getBillingRepository() {
  return createBillingRepository(createServerSupabase);
}

export function getWorkforceRepository() {
  return createWorkforceRepository(createServerSupabase);
}

export function getChangeOrdersRepository() {
  return createChangeOrdersRepository(createServerSupabase);
}

export function getReportsRepository() {
  return createReportsRepository(createServerSupabase);
}
