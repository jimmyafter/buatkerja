import { NOT_CONFIGURED, type RequestsRepository } from "@buatkerja/data";

/** Placeholder until Supabase is connected (setup step 1b). Every call reports "not available yet". */
const unconnected: RequestsRepository = {
  listCategories: async () => NOT_CONFIGURED,
  listMyProperties: async () => NOT_CONFIGURED,
  listMyRequests: async () => NOT_CONFIGURED,
  saveDraft: async () => NOT_CONFIGURED,
  uploadAttachment: async () => NOT_CONFIGURED,
  submit: async () => NOT_CONFIGURED,
  cancel: async () => NOT_CONFIGURED,
  listInbox: async () => NOT_CONFIGURED,
  getRequest: async () => NOT_CONFIGURED,
  review: async () => NOT_CONFIGURED,
};

export function getRequestsRepository(): RequestsRepository {
  return unconnected;
}

import { type AccountRepository } from "@buatkerja/data";

const unconnectedAccount: AccountRepository = {
  getMyAccount: async () => NOT_CONFIGURED,
  createAccount: async () => NOT_CONFIGURED,
  listProperties: async () => NOT_CONFIGURED,
  saveProperty: async () => NOT_CONFIGURED,
  archiveProperty: async () => NOT_CONFIGURED,
};

export function getAccountRepository(): AccountRepository {
  return unconnectedAccount;
}

import { type QuotationsRepository } from "@buatkerja/data";

const unconnectedQuotations: QuotationsRepository = {
  listAll: async () => NOT_CONFIGURED,
  getForRequest: async () => NOT_CONFIGURED,
  startDraft: async () => NOT_CONFIGURED,
  saveDraft: async () => NOT_CONFIGURED,
  send: async () => NOT_CONFIGURED,
  withdraw: async () => NOT_CONFIGURED,
  recordResponse: async () => NOT_CONFIGURED,
  listMine: async () => NOT_CONFIGURED,
  getMine: async () => NOT_CONFIGURED,
  respond: async () => NOT_CONFIGURED,
};

export function getQuotationsRepository(): QuotationsRepository {
  return unconnectedQuotations;
}

/** Today's date in Malaysia (YYYY-MM-DD), used to decide whether an offer has expired. */
export function todayMY(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(new Date());
}

import { type JobsRepository } from "@buatkerja/data";

const unconnectedJobs: JobsRepository = {
  listReadyToBook: async () => NOT_CONFIGURED,
  listSupervisors: async () => NOT_CONFIGURED,
  listAssignableWorkers: async () => NOT_CONFIGURED,
  confirmBooking: async () => NOT_CONFIGURED,
  cancelBooking: async () => NOT_CONFIGURED,
  listBookings: async () => NOT_CONFIGURED,
  getBooking: async () => NOT_CONFIGURED,
  listJobs: async () => NOT_CONFIGURED,
  getJob: async () => NOT_CONFIGURED,
  assignWorker: async () => NOT_CONFIGURED,
  releaseWorker: async () => NOT_CONFIGURED,
  listMyBookings: async () => NOT_CONFIGURED,
  listMyWork: async () => NOT_CONFIGURED,
  getMyWork: async () => NOT_CONFIGURED,
  setTravel: async () => NOT_CONFIGURED,
  startJob: async () => NOT_CONFIGURED,
  listSupervised: async () => NOT_CONFIGURED,
  getSupervised: async () => NOT_CONFIGURED,
  verify: async () => NOT_CONFIGURED,
};

export function getJobsRepository(): JobsRepository {
  return unconnectedJobs;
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

import { type ChangeOrdersRepository, type WorkforceRepository } from "@buatkerja/data";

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

const unconnectedReports: ReportsRepository = { get: async () => NOT_CONFIGURED };
export function getReportsRepository(): ReportsRepository {
  return unconnectedReports;
}
