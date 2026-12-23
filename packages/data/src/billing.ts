import type {
  InvoiceItemSource,
  InvoiceStatus,
  PaymentMethod,
} from "@buatkerja/db-types";
import type { PaymentInput } from "@buatkerja/validation";
import type { Result } from "./rpc";

export interface InvoiceLine {
  position: number;
  description: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  lineTotal: number;
  taxAmount: number;
  source: InvoiceItemSource;
}
export interface PaymentRecord {
  id: string;
  amount: number;
  method: PaymentMethod;
  reference: string | null;
  paidAt: string;
  notes: string | null;
  voidedAt: string | null;
  voidReason: string | null;
}
export interface InvoiceSummary {
  id: string;
  invoiceNo: string | null;
  kind: "final" | "deposit";
  jobNo: string;
  requestId: string;
  requestNo: string;
  title: string;
  customerName: string;
  status: InvoiceStatus;
  issueDate: string | null;
  dueDate: string | null;
  total: number;
  amountPaid: number;
}
export interface InvoiceDetail extends InvoiceSummary {
  subtotal: number;
  taxAmount: number;
  items: InvoiceLine[];
  payments: PaymentRecord[];
  voidReason: string | null;
  /** Full price of the job from the approved quotation (shown on deposit invoices). */
  jobTotal?: number | null;
  /** Who the invoice is for. Shown to office staff. */
  billedTo?: {
    name: string;
    email: string | null;
    phone: string | null;
    address: string;
  } | null;
}
/** A verified job that has no live invoice yet. `blocker` explains why an invoice cannot be drafted right now. */
export interface ReadyToInvoice {
  jobId: string;
  jobNo: string;
  title: string;
  customerName: string;
  blocker: string | null;
}

/**
 * Invoices and payments. Finance staff draft, issue and void invoices and record payments; customers only read.
 * The Supabase implementation maps this onto create_invoice_draft, issue_invoice, void_invoice, void_payment and an
 * insert into payments (guarded by triggers). Totals and the paid status always come from the database.
 */
export interface BillingRepository {
  listReadyToInvoice(): Promise<Result<ReadyToInvoice[]>>;
  createDraft(jobId: string): Promise<Result<{ invoiceId: string }>>;
  listInvoices(filter?: {
    status?: InvoiceStatus;
  }): Promise<Result<InvoiceSummary[]>>;
  getInvoice(id: string): Promise<Result<InvoiceDetail>>;
  issue(id: string, dueDate?: string): Promise<Result<{ invoiceNo: string }>>;
  voidInvoice(id: string, reason: string): Promise<Result<null>>;
  /** Voids an issued invoice (no payments) and opens a draft with the same lines. Returns the new draft's id. */
  correctInvoice(id: string, reason: string): Promise<Result<string>>;
  /** Draft invoices only: an extra charge, or a discount when the price is negative. */
  addCharge(
    invoiceId: string,
    input: { description: string; quantity: number; unitPrice: number; taxRate: number },
  ): Promise<Result<null>>;
  removeCharge(invoiceId: string, position: number): Promise<Result<null>>;
  recordPayment(invoiceId: string, input: PaymentInput): Promise<Result<null>>;
  voidPayment(paymentId: string, reason: string): Promise<Result<null>>;
  // customer
  listMyInvoices(): Promise<Result<InvoiceSummary[]>>;
  getMyInvoice(id: string): Promise<Result<InvoiceDetail>>;
}

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  bank_transfer: "Bank transfer",
  duitnow_qr: "DuitNow QR",
  fpx: "FPX online banking",
  card: "Card",
  cash: "Cash",
  cheque: "Cheque",
};

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function outstanding(
  i: Pick<InvoiceSummary, "total" | "amountPaid">,
): number {
  return round2(i.total - i.amountPaid);
}

/** Mirrors the database: paid status follows the sum of non-voided payments. */
export function statusAfterPayments(
  total: number,
  paid: number,
): InvoiceStatus {
  if (paid <= 0) return "issued";
  return round2(paid) >= round2(total) ? "paid" : "partially_paid";
}

export type InvoiceAction = "issue" | "void" | "record_payment";

/** What finance can do with an invoice (the database still enforces the real rules). */
export function invoiceActionsFor(status: InvoiceStatus): InvoiceAction[] {
  switch (status) {
    case "draft":
      return ["issue"];
    case "issued":
      return ["record_payment", "void"]; // an issued invoice has no payments yet
    case "partially_paid":
      return ["record_payment"];
    default:
      return [];
  }
}

/** Mirrors payments_guard: open invoice, not more than the balance, date not in the future. `today` is YYYY-MM-DD. */
export function paymentProblem(
  input: Pick<PaymentInput, "amount" | "paid_on">,
  inv: Pick<InvoiceSummary, "status" | "total" | "amountPaid">,
  today: string,
): string | null {
  if (inv.status !== "issued" && inv.status !== "partially_paid")
    return "Payments can only be recorded on an open invoice.";
  const left = outstanding(inv);
  if (input.amount > left)
    return `That is more than the balance of RM ${left.toFixed(2)}.`;
  if (input.paid_on > today) return "The payment date cannot be in the future.";
  return null;
}

export function isOverdue(
  i: Pick<InvoiceSummary, "status" | "dueDate">,
  today: string,
): boolean {
  return (
    (i.status === "issued" || i.status === "partially_paid") &&
    i.dueDate !== null &&
    i.dueDate < today
  );
}
