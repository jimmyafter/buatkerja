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
