import {
  NOT_CONFIGURED,
  type AccountRepository,
  type RequestsRepository,
} from "@buatkerja/data";

import {
  createAccountRepository,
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

const unconnectedField: FieldRepository = {
  getEvidence: async () => NOT_CONFIGURED,
  addProgress: async () => NOT_CONFIGURED,
  uploadPhoto: async () => NOT_CONFIGURED,
  setChecklistItem: async () => NOT_CONFIGURED,
  addMaterial: async () => NOT_CONFIGURED,
  submitForVerification: async () => NOT_CONFIGURED,
};

export function getFieldRepository(): FieldRepository {
  return unconnectedField;
}

import { type BillingRepository } from "@buatkerja/data";

const unconnectedBilling: BillingRepository = {
  listReadyToInvoice: async () => NOT_CONFIGURED,
  createDraft: async () => NOT_CONFIGURED,
  listInvoices: async () => NOT_CONFIGURED,
  getInvoice: async () => NOT_CONFIGURED,
  issue: async () => NOT_CONFIGURED,
  voidInvoice: async () => NOT_CONFIGURED,
  recordPayment: async () => NOT_CONFIGURED,
  voidPayment: async () => NOT_CONFIGURED,
  listMyInvoices: async () => NOT_CONFIGURED,
  getMyInvoice: async () => NOT_CONFIGURED,
};

export function getBillingRepository(): BillingRepository {
  return unconnectedBilling;
}

import {
  type ChangeOrdersRepository,
  type WorkforceRepository,
} from "@buatkerja/data";

const unconnectedWorkforce: WorkforceRepository = {
  listWorkers: async () => NOT_CONFIGURED,
  getWorker: async () => NOT_CONFIGURED,
  setWorkerApproval: async () => NOT_CONFIGURED,
  listPartners: async () => NOT_CONFIGURED,
  setPartnerApproval: async () => NOT_CONFIGURED,
  addTimeOff: async () => NOT_CONFIGURED,
};
export function getWorkforceRepository(): WorkforceRepository {
  return unconnectedWorkforce;
}

const unconnectedChangeOrders: ChangeOrdersRepository = {
  flagExtraWork: async () => NOT_CONFIGURED,
  listFlagged: async () => NOT_CONFIGURED,
  dismissFlag: async () => NOT_CONFIGURED,
  create: async () => NOT_CONFIGURED,
  listForJob: async () => NOT_CONFIGURED,
  listAll: async () => NOT_CONFIGURED,
  get: async () => NOT_CONFIGURED,
  saveDraft: async () => NOT_CONFIGURED,
  send: async () => NOT_CONFIGURED,
  withdraw: async () => NOT_CONFIGURED,
  recordResponse: async () => NOT_CONFIGURED,
  listMine: async () => NOT_CONFIGURED,
  getMine: async () => NOT_CONFIGURED,
  respond: async () => NOT_CONFIGURED,
};
export function getChangeOrdersRepository(): ChangeOrdersRepository {
  return unconnectedChangeOrders;
}

import { type ReportsRepository } from "@buatkerja/data";

const unconnectedReports: ReportsRepository = {
  get: async () => NOT_CONFIGURED,
};
export function getReportsRepository(): ReportsRepository {
  return unconnectedReports;
}
