import {
  callRpc,
  type ChangeOrderDetail,
  type ChangeOrderSummary,
  type ChangeOrdersRepository,
  type FlaggedWork,
  type QuotationItem,
} from "@buatkerja/data";
import type { CoStatus } from "@buatkerja/db-types";
import { fail, ok, type GetClient } from "./shared";

type Item = {
  position: number;
  description: string;
  unit: string;
  quantity: number | string;
  unit_price: number | string;
  tax_rate: number | string;
  line_total: number | string;
  tax_amount: number | string;
};
type CoRow = {
  id: string;
  co_no: string;
  job_id: string;
  title: string;
  description: string;
  status: CoStatus;
  subtotal: number | string;
  tax_amount: number | string;
  total: number | string;
  sent_at: string | null;
  responded_at: string | null;
  response_note: string | null;
  response_channel: "portal" | "admin_recorded" | null;
  job: {
    job_no: string;
    request: {
      account: { display_name: string } | null;
    } | null;
  } | null;
  items?: Item[];
};

const SUMMARY =
  "id, co_no, job_id, title, description, status, subtotal, tax_amount, total, sent_at, responded_at, response_note, response_channel, job:jobs(job_no, request:service_requests(account:customer_accounts(display_name)))";
const DETAIL = `${SUMMARY}, items:change_order_items(position, description, unit, quantity, unit_price, tax_rate, line_total, tax_amount)`;

function toSummary(r: CoRow): ChangeOrderSummary {
  return {
    id: r.id,
    coNo: r.co_no,
    jobId: r.job_id,
    jobNo: r.job?.job_no ?? "",
    title: r.title,
    customerName: r.job?.request?.account?.display_name ?? "",
    status: r.status,
    total: Number(r.total),
  };
}

function toItem(i: Item): QuotationItem {
  return {
    description: i.description,
    unit: i.unit,
    quantity: Number(i.quantity),
    unit_price: Number(i.unit_price),
    tax_rate: Number(i.tax_rate),
    lineTotal: Number(i.line_total),
    taxAmount: Number(i.tax_amount),
  };
}

function toDetail(r: CoRow): ChangeOrderDetail {
  return {
    ...toSummary(r),
    description: r.description,
    items: [...(r.items ?? [])]
      .sort((a, b) => a.position - b.position)
      .map(toItem),
    subtotal: Number(r.subtotal),
    taxAmount: Number(r.tax_amount),
    sentAt: r.sent_at,
    respondedAt: r.responded_at,
    responseNote: r.response_note,
    responseChannel: r.response_channel,
  };
}

export function createChangeOrdersRepository(
  getClient: GetClient,
): ChangeOrdersRepository {
  async function listAll() {
    const db = await getClient();
    const { data, error } = await db
      .from("change_orders")
      .select(SUMMARY)
      .order("created_at", { ascending: false });
    return error
      ? fail<ChangeOrderSummary[]>(error)
      : ok((data as unknown as CoRow[]).map(toSummary));
  }
  async function get(id: string) {
    const db = await getClient();
    const { data, error } = await db
      .from("change_orders")
      .select(DETAIL)
      .eq("id", id)
      .maybeSingle();
    if (error) return fail<ChangeOrderDetail>(error);
    if (!data)
      return fail<ChangeOrderDetail>({
        code: "PGRST116",
        message: "Extra work not found.",
      });
    return ok(toDetail(data as unknown as CoRow));
  }

  return {
    async flagExtraWork(jobId, description) {
      const db = await getClient();
      const { data: u } = await db.auth.getUser();
      const { error } = await db.from("change_order_requests").insert({
        job_id: jobId,
        raised_by: u.user?.id,
        description: description.trim(),
      });
      return error ? fail(error) : ok(null);
    },

    async listFlagged(filter) {
      const db = await getClient();
      let q = db
        .from("change_order_requests")
        .select(
          "id, job_id, description, status, created_at, job:jobs(job_no, request:service_requests(title)), raiser:profiles!change_order_requests_raised_by_fkey(full_name, email)",
        )
        .order("created_at", { ascending: false });
      if (filter?.jobId) q = q.eq("job_id", filter.jobId);
      const { data, error } = await q;
      if (error) return fail(error);
      type R = {
        id: string;
        job_id: string;
        description: string;
        status: FlaggedWork["status"];
        created_at: string;
        job: { job_no: string; request: { title: string } | null } | null;
        raiser: { full_name: string; email: string } | null;
      };
      return ok(
        (data as unknown as R[]).map(
          (r): FlaggedWork => ({
            id: r.id,
            jobId: r.job_id,
            jobNo: r.job?.job_no ?? "",
            jobTitle: r.job?.request?.title ?? "",
            description: r.description,
            raisedByName: r.raiser?.full_name || r.raiser?.email || "",
            createdAt: r.created_at,
            status: r.status,
          }),
        ),
      );
    },

    async dismissFlag(flagId) {
      const db = await getClient();
      const { error } = await db
        .from("change_order_requests")
        .update({ status: "dismissed" })
        .eq("id", flagId);
      return error ? fail(error) : ok(null);
    },

    async create(jobId, input) {
      const res = await callRpc(await getClient(), "create_change_order", {
        p_job_id: jobId,
        p_title: input.title,
        p_description: input.description ?? "",
        p_source_request_id: input.sourceFlagId ?? null,
      });
      return res.ok ? ok({ changeOrderId: res.data }) : res;
    },

    async listForJob(jobId) {
      const db = await getClient();
      const { data, error } = await db
        .from("change_orders")
        .select(SUMMARY)
        .eq("job_id", jobId)
        .order("created_at", { ascending: false });
      return error
        ? fail<ChangeOrderSummary[]>(error)
        : ok((data as unknown as CoRow[]).map(toSummary));
    },

    listAll,
    get,

    async saveDraft(id, input) {
      const db = await getClient();
      const up = await db
        .from("change_orders")
        .update({ title: input.title, description: input.description ?? "" })
        .eq("id", id);
      if (up.error) return fail(up.error);
      const del = await db
        .from("change_order_items")
        .delete()
        .eq("change_order_id", id);
      if (del.error) return fail(del.error);
      const ins = await db.from("change_order_items").insert(
        input.items.map((i, n) => ({
          change_order_id: id,
          position: n + 1,
          description: i.description,
          unit: i.unit,
          quantity: i.quantity,
          unit_price: i.unit_price,
          tax_rate: i.tax_rate,
        })),
      );
      return ins.error ? fail(ins.error) : ok(null);
    },

    async send(id) {
      return callRpc(await getClient(), "send_change_order", { p_co_id: id });
    },
    async withdraw(id, reason) {
      return callRpc(await getClient(), "withdraw_change_order", {
        p_co_id: id,
        p_reason: reason,
      });
    },
    async recordResponse(id, decision, note) {
      return callRpc(await getClient(), "record_change_order_response", {
        p_co_id: id,
        p_decision: decision,
        p_note: note,
      });
    },

    // customer (RLS limits these to their own account)
    listMine: listAll,
    getMine: get,
    async respond(id, decision, note) {
      return callRpc(await getClient(), "respond_to_change_order", {
        p_co_id: id,
        p_decision: decision,
        p_note: note ?? null,
      });
    },
  };
}
