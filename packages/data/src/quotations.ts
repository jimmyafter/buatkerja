import type { QuoteStatus } from "@buatkerja/db-types";
import type {
  QuotationDraftInput,
  QuotationItemInput,
} from "@buatkerja/validation";
import type { Result } from "./rpc";

export interface QuotationItem extends QuotationItemInput {
  lineTotal: number;
  taxAmount: number;
  /** A line the system added for a discount (the builder shows it separately). */
  isDiscount?: boolean;
}
/** The discount on a version, as the office sees it (customers only see the discount line). */
export interface QuotationDiscount {
  kind: "percent" | "fixed" | "coupon";
  value: number;
  code: string | null;
  label: string;
  reason: string;
  amount: number;
}
export interface QuotationTotals {
  subtotal: number;
  taxAmount: number;
  total: number;
}

export interface QuotationVersion {
  id: string;
  versionNo: number;
  status: QuoteStatus;
  validUntil: string;
  scopeSummary: string;
  terms: string;
  depositType: "none" | "percent" | "fixed";
  depositValue: number;
  items: QuotationItem[];
  discount?: QuotationDiscount | null;
  subtotal: number;
  taxAmount: number;
  total: number;
  sentAt: string | null;
  respondedAt: string | null;
  responseNote: string | null;
  responseChannel: "portal" | "admin_recorded" | null;
}

export interface QuotationSummary {
  quotationId: string;
  quoteNo: string;
  requestId: string;
  requestNo: string;
  title: string;
  customerName: string;
  latestStatus: QuoteStatus;
  latestVersionNo: number;
  total: number;
  validUntil: string;
}

export interface QuotationDetail {
  quotationId: string;
  quoteNo: string;
  requestId: string;
  versions: QuotationVersion[];
}

/** Ordering for the back office list: statuses that need staff attention first. */
export type QuotationListFilter = { status?: QuoteStatus };

/**
 * Everything the quotation screens need. The Supabase implementation (setup step 1b) maps these onto the
 * quotation RPCs (create_quotation, create_quotation_revision, send_quotation_version, withdraw_quotation_version,
 * respond_to_quotation, record_quotation_response). Totals shown on screen come from the database, never from the browser.
 */
export interface QuotationsRepository {
  // back office
  listAll(filter?: QuotationListFilter): Promise<Result<QuotationSummary[]>>;
  getForRequest(requestId: string): Promise<Result<QuotationDetail | null>>;
  /** Creates the quotation (first draft) or, if one exists with no draft, a new revision copied from the last version. */
  startDraft(requestId: string): Promise<Result<{ versionId: string }>>;
  saveDraft(
    versionId: string,
    input: QuotationDraftInput,
  ): Promise<Result<null>>;
  send(versionId: string): Promise<Result<null>>;
  withdraw(versionId: string, reason: string): Promise<Result<null>>;
  recordResponse(
    versionId: string,
    decision: QuotationDecision,
    note: string,
  ): Promise<Result<null>>;
  // customer
  listMine(): Promise<Result<QuotationSummary[]>>;
  getMine(quotationId: string): Promise<Result<QuotationDetail>>;
  respond(
    versionId: string,
    decision: QuotationDecision,
    note?: string,
  ): Promise<Result<null>>;
}

export type QuotationDecision = "approve" | "reject";

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Mirrors the generated columns on quotation_items: line = round(qty*price,2), tax = round(line*rate/100,2). */
export function computeItem(
  i: Pick<QuotationItemInput, "quantity" | "unit_price" | "tax_rate">,
): { lineTotal: number; taxAmount: number } {
  const lineTotal = round2(i.quantity * i.unit_price);
  return { lineTotal, taxAmount: round2((lineTotal * i.tax_rate) / 100) };
}

/** A preview for the builder only; the saved totals are computed by the database. */
export function computeTotals(
  items: Pick<QuotationItemInput, "quantity" | "unit_price" | "tax_rate">[],
): QuotationTotals {
  let subtotal = 0;
  let tax = 0;
  for (const i of items) {
    const c = computeItem(i);
    subtotal += c.lineTotal;
    tax += c.taxAmount;
  }
  subtotal = round2(subtotal);
  tax = round2(tax);
  return { subtotal, taxAmount: tax, total: round2(subtotal + tax) };
}

export function formatRM(n: number): string {
  const sign = n < 0 ? "-" : "";
  return `${sign}RM ${Math.abs(n).toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export type QuotationAction =
  | "edit"
  | "send"
  | "withdraw"
  | "record_response"
  | "revise";

/** What staff can do with the newest version (the database still enforces the real rules). */
export function quotationActionsFor(status: QuoteStatus): QuotationAction[] {
  switch (status) {
    case "draft":
      return ["edit", "send"];
    case "sent":
      return ["revise", "withdraw", "record_response"];
    case "rejected":
    case "expired":
    case "withdrawn":
    case "superseded":
      return ["revise"];
    default:
      return []; // approved is final
  }
}

/** The customer may answer only a sent version that has not expired. `today` is YYYY-MM-DD in Malaysia time. */
export function canRespond(
  v: Pick<QuotationVersion, "status" | "validUntil">,
  today: string,
): boolean {
  return v.status === "sent" && v.validUntil >= today;
}

/** Deposit asked on a quotation: a percentage of the total or a fixed amount, never more than the total. Mirrors deposit_amount(). */
export function depositAmount(
  total: number,
  type: "none" | "percent" | "fixed",
  value: number,
): number {
  const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
  if (type === "percent") return round2((total * value) / 100);
  if (type === "fixed") return Math.min(round2(value), total);
  return 0;
}
