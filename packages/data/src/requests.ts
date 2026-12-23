import type { RequestStatus } from "@buatkerja/db-types";
import type { ServiceRequestDraftInput } from "@buatkerja/validation";
import type { Result } from "./rpc";

/** One answer option. `k` are the words people type that lead here (English and Malay). */
export interface ServiceOption {
  v: string;
  k?: string[];
  /** A note shown when this option is chosen, e.g. a safety tip. */
  tip?: string;
}
export interface ServiceQuestion {
  key: string;
  label: string;
  type: "single" | "multi" | "count" | "text";
  options?: ServiceOption[];
  required?: boolean;
}
export interface PhotoPrompt {
  label: string;
  hint: string;
}
/** One answered question, saved on the request and shown to the office as is. */
export interface AnswerLine {
  key: string;
  label: string;
  value: string;
}

export interface Category {
  id: string;
  name: string;
  icon?: string | null;
  keywords?: string[];
  questions?: ServiceQuestion[];
  photoPrompts?: PhotoPrompt[];
}
export interface PropertyOption {
  id: string;
  label: string;
  address: string;
}

export interface RequestSummary {
  id: string;
  requestNo: string;
  title: string;
  status: RequestStatus;
  categoryName: string;
  propertyLabel: string;
  urgency: "normal" | "urgent";
  customerName: string;
  /** The request contact number, or the customer's profile number. Office staff only. */
  customerPhone?: string | null;
  submittedAt: string | null;
  createdAt: string;
}

export interface AssistedRequestInput {
  name: string;
  phone: string;
  categoryId: string;
  title: string;
  description?: string;
  address1: string;
  city: string;
  state: string;
  postcode: string;
}

export interface RequestDetail extends RequestSummary {
  /** False while the customer has no sign-in yet (staff made the request for them). */
  hasAccount: boolean;
  description: string;
  /** What the customer answered in the request wizard, in order. */
  answers: AnswerLine[];
  preferredFrom: string | null;
  preferredTo: string | null;
  contactName: string | null;
  contactPhone: string | null;
  address: string;
  attachments: {
    id: string;
    fileName: string;
    mimeType?: string;
    /** Short-lived link to open the file, when available. */ url?: string;
  }[];
  timeline: { at: string; text: string; byCompany: boolean }[];
}

export type ReviewAction = "start_review" | "request_info" | "reject";

/**
 * Everything the request screens need. The Supabase implementation (setup step 1b) maps these onto
 * tables, RLS and the workflow RPCs; screens never talk to a database client directly.
 */
export interface RequestsRepository {
  listCategories(): Promise<Result<Category[]>>;
  listMyProperties(): Promise<Result<PropertyOption[]>>;
  listMyRequests(): Promise<Result<RequestSummary[]>>;
  saveDraft(
    input: ServiceRequestDraftInput,
    draftId?: string,
  ): Promise<Result<{ id: string }>>;
  uploadAttachment(
    requestId: string,
    file: { name: string; type: string; size: number; data: Blob },
  ): Promise<Result<{ id: string }>>;
  submit(requestId: string): Promise<Result<null>>;
  cancel(requestId: string, reason: string): Promise<Result<null>>;
  // back office
  listInbox(filter?: {
    status?: RequestStatus;
  }): Promise<Result<RequestSummary[]>>;
  getRequest(id: string): Promise<Result<RequestDetail>>;
  /** Staff: start a request for a customer with no account. Returns the request id. */
  createAssistedRequest(input: AssistedRequestInput): Promise<Result<string>>;
  /** Staff: a private sign-up link for that customer. The token is shown once; a new link replaces the old one. */
  createCustomerInvite(requestId: string): Promise<Result<string>>;
  review(
    id: string,
    action: ReviewAction,
    note?: string,
  ): Promise<Result<null>>;
}

// ---- attachment rules (mirror service_request_attachments CHECKs and the storage policy) ----
export const ATTACHMENT_MIME = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;
export const ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;
export const ATTACHMENT_MAX_COUNT = 8;

export function checkAttachment(file: {
  name: string;
  type: string;
  size: number;
}): string | null {
  if (!(ATTACHMENT_MIME as readonly string[]).includes(file.type))
    return `${file.name}: use a JPG, PNG, WebP or PDF file.`;
  if (file.size <= 0) return `${file.name}: the file is empty.`;
  if (file.size > ATTACHMENT_MAX_BYTES)
    return `${file.name}: files must be 10 MB or smaller.`;
  return null;
}

/** Which review actions make sense in each status (the database still enforces the real rules). */
export function reviewActionsFor(status: RequestStatus): ReviewAction[] {
  switch (status) {
    case "submitted":
      return ["start_review", "request_info", "reject"];
    case "under_review":
      return ["request_info", "reject"];
    case "info_requested":
      return ["start_review", "reject"];
    default:
      return [];
  }
}

export const NOT_CONFIGURED = {
  ok: false as const,
  error: {
    kind: "unknown" as const,
    message: "The service is still being set up, so this is not available yet.",
  },
};

/** Mirrors cancel_service_request: later statuses must go through the booking or the company. */
export function canCancel(status: RequestStatus): boolean {
  return [
    "draft",
    "submitted",
    "under_review",
    "info_requested",
    "quoted",
    "approved",
  ].includes(status);
}
