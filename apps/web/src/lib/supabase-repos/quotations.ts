import {
  callRpc,
  type QuotationDetail,
  type QuotationItem,
  type QuotationSummary,
  type QuotationVersion,
  type QuotationsRepository,
} from "@buatkerja/data";
import type { QuoteStatus } from "@buatkerja/db-types";
import { fail, ok, type GetClient } from "./shared";

interface ItemRow {
  position: number;
  description: string;
  unit: string;
  quantity: number;
  unit_price: number;
  tax_rate: number;
  line_total: number;
  tax_amount: number;
  is_discount?: boolean;
}

interface DiscountRow {
  kind: "percent" | "fixed" | "coupon";
  value: number | string;
  code: string | null;
  label: string;
  reason: string;
  amount: number | string;
}

interface VersionRow {
  id: string;
  version_no: number;
  status: QuoteStatus;
  valid_until: string | null;
  scope_summary: string;
  terms: string;
  deposit_type: "none" | "percent" | "fixed";
  deposit_value: number | string;
  subtotal: number;
  tax_amount: number;
  total: number;
  sent_at: string | null;
  responded_at: string | null;
  response_note: string | null;
  response_channel: "portal" | "admin_recorded" | null;
  items: ItemRow[];
  discount?: DiscountRow | DiscountRow[] | null;
}

interface QuotationRow {
  id: string;
  quote_no: string;
  request_id: string;
  versions: VersionRow[];
  request?: {
    request_no: string;
    title: string;
    account: { display_name: string } | null;
  } | null;
}

const ITEM_COLUMNS =
  "position, description, unit, quantity, unit_price, tax_rate, line_total, tax_amount, is_discount";
const VERSION_COLUMNS = `discount:quotation_discounts(kind, value, code, label, reason, amount), id, version_no, status, valid_until, scope_summary, terms, deposit_type, deposit_value, subtotal, tax_amount, total, sent_at, responded_at, response_note, response_channel, items:quotation_items(${ITEM_COLUMNS})`;
const DETAIL_SELECT = `id, quote_no, request_id, versions:quotation_versions(${VERSION_COLUMNS})`;
const LIST_SELECT = `${DETAIL_SELECT}, request:service_requests(request_no, title, account:customer_accounts(display_name))`;

function toItem(i: ItemRow): QuotationItem {
  return {
    description: i.description,
    unit: i.unit,
    quantity: Number(i.quantity),
    unit_price: Number(i.unit_price),
    tax_rate: Number(i.tax_rate),
    lineTotal: Number(i.line_total),
    taxAmount: Number(i.tax_amount),
    isDiscount: i.is_discount === true,
  };
}

function toDiscount(d: VersionRow["discount"]) {
  const row = Array.isArray(d) ? d[0] : d;
  if (!row) return null;
  return {
    kind: row.kind,
    value: Number(row.value),
    code: row.code,
    label: row.label,
    reason: row.reason,
    amount: Number(row.amount),
  };
}

function toVersion(v: VersionRow): QuotationVersion {
  return {
    id: v.id,
    versionNo: v.version_no,
    status: v.status,
    validUntil: v.valid_until ?? "",
    scopeSummary: v.scope_summary,
    terms: v.terms,
    depositType: v.deposit_type,
    depositValue: Number(v.deposit_value),
    items: [...v.items].sort((a, b) => a.position - b.position).map(toItem),
    discount: toDiscount(v.discount),
    subtotal: Number(v.subtotal),
    taxAmount: Number(v.tax_amount),
    total: Number(v.total),
    sentAt: v.sent_at,
    respondedAt: v.responded_at,
    responseNote: v.response_note,
    responseChannel: v.response_channel,
  };
}

function toDetail(q: QuotationRow): QuotationDetail {
  return {
    quotationId: q.id,
    quoteNo: q.quote_no,
    requestId: q.request_id,
    versions: [...q.versions]
      .sort((a, b) => a.version_no - b.version_no)
      .map(toVersion),
  };
}

function toSummary(q: QuotationRow): QuotationSummary | null {
  const latest = [...q.versions].sort((a, b) => b.version_no - a.version_no)[0];
  if (!latest) return null;
  return {
    quotationId: q.id,
    quoteNo: q.quote_no,
    requestId: q.request_id,
    requestNo: q.request?.request_no ?? "",
    title: q.request?.title ?? "",
    customerName: q.request?.account?.display_name ?? "",
    latestStatus: latest.status,
    latestVersionNo: latest.version_no,
    total: Number(latest.total),
    validUntil: latest.valid_until ?? "",
  };
}

export function createQuotationsRepository(
  getClient: GetClient,
): QuotationsRepository {
  async function summaries(status?: QuoteStatus) {
    const db = await getClient();
    const { data, error } = await db
      .from("quotations")
      .select(LIST_SELECT)
      .order("created_at", { ascending: false });
    if (error) return fail<QuotationSummary[]>(error);
    const list = (data as unknown as QuotationRow[])
      .map(toSummary)
      .filter((s): s is QuotationSummary => s !== null);
    return ok(status ? list.filter((s) => s.latestStatus === status) : list);
  }

  return {
    listAll: (filter) => summaries(filter?.status),
    listMine: () => summaries(),

    async getForRequest(requestId) {
      const db = await getClient();
      const { data, error } = await db
        .from("quotations")
        .select(DETAIL_SELECT)
        .eq("request_id", requestId)
        .maybeSingle();
      if (error) return fail(error);
      return ok(data ? toDetail(data as unknown as QuotationRow) : null);
    },

    async getMine(quotationId) {
      const db = await getClient();
      const { data, error } = await db
        .from("quotations")
        .select(DETAIL_SELECT)
        .eq("id", quotationId)
        .maybeSingle();
      if (error) return fail(error);
      if (!data) return fail({ code: "P0002" });
      return ok(toDetail(data as unknown as QuotationRow));
    },

    async startDraft(requestId) {
      const db = await getClient();
      const { data, error } = await db
        .from("quotations")
        .select("id")
        .eq("request_id", requestId)
        .maybeSingle();
      if (error) return fail(error);
      const res = data
        ? await callRpc(db, "create_quotation_revision", {
            p_quotation_id: (data as { id: string }).id,
          })
        : await callRpc(db, "create_quotation", { p_request_id: requestId });
      return res.ok ? ok({ versionId: res.data }) : res;
    },

    async saveDraft(versionId, input) {
      return callRpc(await getClient(), "save_quotation_draft", {
        p_version_id: versionId,
        p_valid_until: input.valid_until,
        p_scope: input.scope_summary,
        p_terms: input.terms ?? "",
        p_deposit_type: input.deposit_type ?? "none",
        p_deposit_value: input.deposit_value ?? 0,
        p_discount: input.discount ?? null,
        p_items: input.items.map((i) => ({
          description: i.description,
          unit: i.unit,
          quantity: i.quantity,
          unit_price: i.unit_price,
          tax_rate: i.tax_rate,
        })),
      });
    },

    async send(versionId) {
      return callRpc(await getClient(), "send_quotation_version", {
        p_version_id: versionId,
      });
    },

    async withdraw(versionId, reason) {
      return callRpc(await getClient(), "withdraw_quotation_version", {
        p_version_id: versionId,
        p_reason: reason,
      });
    },

    async recordResponse(versionId, decision, note) {
      return callRpc(await getClient(), "record_quotation_response", {
        p_version_id: versionId,
        p_decision: decision,
        p_note: note,
      });
    },

    async respond(versionId, decision, note) {
      return callRpc(await getClient(), "respond_to_quotation", {
        p_version_id: versionId,
        p_decision: decision,
        p_note: note ?? null,
      });
    },
  };
}
