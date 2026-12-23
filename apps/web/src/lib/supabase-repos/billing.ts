import {
  callRpc,
  describeInvoiceChanges,
  formatAddress,
  type BillingRepository,
  type InvoiceDetail,
  type InvoiceLine,
  type InvoiceSummary,
  type PaymentRecord,
  type ReadyToInvoice,
} from "@buatkerja/data";
import type {
  InvoiceItemSource,
  InvoiceStatus,
  PaymentMethod,
} from "@buatkerja/db-types";
import { fail, ok, type GetClient } from "./shared";

type Req = {
  request_no: string;
  title: string;
  account: { display_name: string } | null;
} | null;

type InvoiceRow = {
  id: string;
  invoice_no: string | null;
  job_id: string;
  request_id: string;
  kind: "final" | "deposit";
  status: InvoiceStatus;
  issue_date: string | null;
  due_date: string | null;
  subtotal: number | string;
  tax_amount: number | string;
  total: number | string;
  amount_paid: number | string;
  void_reason: string | null;
  job: { job_no: string } | null;
  request: Req;
};

const SUMMARY_SELECT =
  "id, invoice_no, job_id, request_id, kind, status, issue_date, due_date, subtotal, tax_amount, total, amount_paid, void_reason, job:jobs(job_no), request:service_requests(request_no, title, account:customer_accounts(display_name))";

function toSummary(r: InvoiceRow): InvoiceSummary {
  return {
    id: r.id,
    invoiceNo: r.invoice_no,
    kind: r.kind,
    jobNo: r.job?.job_no ?? "",
    requestId: r.request_id,
    requestNo: r.request?.request_no ?? "",
    title: r.request?.title ?? "",
    customerName: r.request?.account?.display_name ?? "",
    status: r.status,
    issueDate: r.issue_date,
    dueDate: r.due_date,
    total: Number(r.total),
    amountPaid: Number(r.amount_paid),
  };
}

export function createBillingRepository(
  getClient: GetClient,
): BillingRepository {
  async function list(filter?: { status?: InvoiceStatus }) {
    const db = await getClient();
    let q = db.from("invoices").select(SUMMARY_SELECT);
    if (filter?.status) q = q.eq("status", filter.status);
    const { data, error } = await q.order("created_at", { ascending: false });
    return error
      ? fail<InvoiceSummary[]>(error)
      : ok((data as unknown as InvoiceRow[]).map(toSummary));
  }

  async function detail(id: string) {
    const db = await getClient();
    const [inv, items, pays] = await Promise.all([
      db.from("invoices").select(SUMMARY_SELECT).eq("id", id).maybeSingle(),
      db
        .from("invoice_items")
        .select(
          "position, description, unit, quantity, unit_price, tax_rate, line_total, tax_amount, source_type, source_id, edited",
        )
        .eq("invoice_id", id)
        .order("position"),
      db
        .from("payments")
        .select(
          "id, amount, method, reference, paid_at, notes, voided_at, void_reason",
        )
        .eq("invoice_id", id)
        .order("paid_at"),
    ]);
    if (inv.error) return fail<InvoiceDetail>(inv.error);
    if (!inv.data) return fail<InvoiceDetail>({ code: "P0002" });
    const err = items.error ?? pays.error;
    if (err) return fail<InvoiceDetail>(err);
    const r = inv.data as unknown as InvoiceRow;
    let jobTotal: number | null = null;
    if (r.kind === "deposit") {
      const { data: j } = await db
        .from("jobs")
        .select("booking:bookings(version:quotation_versions(total))")
        .eq("id", r.job_id)
        .maybeSingle();
      const v = (
        j as unknown as {
          booking: { version: { total: number | string } | null } | null;
        } | null
      )?.booking?.version;
      jobTotal = v ? Number(v.total) : null;
    }
    const { data: cust } = await db
      .from("service_requests")
      .select(
        "contact_name, contact_phone, property:properties(address_line1, address_line2, city, state, postcode), account:customer_accounts(display_name, billing_email, members:customer_members(profile:profiles(email, phone)))",
      )
      .eq("id", r.request_id)
      .maybeSingle();
    type Cust = {
      contact_name: string | null;
      contact_phone: string | null;
      property: {
        address_line1: string;
        address_line2: string | null;
        city: string;
        state: string;
        postcode: string;
      } | null;
      account: {
        display_name: string;
        billing_email: string | null;
        members: { profile: { email: string; phone: string | null } | null }[] | null;
      } | null;
    } | null;
    const c = cust as unknown as Cust;
    const memberProfile = c?.account?.members?.find((m) => m.profile)?.profile ?? null;
    const billedTo = c
      ? {
          name: c.account?.display_name ?? r.request?.account?.display_name ?? "",
          email: c.account?.billing_email ?? memberProfile?.email ?? null,
          phone: memberProfile?.phone ?? c.contact_phone ?? null,
          address: c.property ? formatAddress(c.property as never) : "",
        }
      : null;
    let replaces: InvoiceDetail["replaces"] = null;
    const { data: link } = await db
      .from("invoices")
      .select("replaces_invoice_id, correction_note")
      .eq("id", id)
      .maybeSingle();
    const prevId = (link as { replaces_invoice_id: string | null } | null)?.replaces_invoice_id;
    if (prevId) {
      const [prev, prevItems] = await Promise.all([
        db.from("invoices").select("invoice_no").eq("id", prevId).maybeSingle(),
        db
          .from("invoice_items")
          .select("position, description, unit, quantity, unit_price, tax_rate, line_total, source_type, source_id")
          .eq("invoice_id", prevId)
          .order("position"),
      ]);
      const before = ((prevItems.data ?? []) as unknown as {
        description: string;
        quantity: number | string;
        unit_price: number | string;
        tax_rate: number | string;
        line_total: number | string;
        source_type: InvoiceItemSource;
        source_id: string | null;
      }[]).map((i) => ({
        description: i.description,
        quantity: Number(i.quantity),
        unitPrice: Number(i.unit_price),
        taxRate: Number(i.tax_rate),
        lineTotal: Number(i.line_total),
        source: i.source_type,
        sourceId: i.source_id,
      }));
      const after = (items.data as unknown as {
        description: string;
        quantity: number | string;
        unit_price: number | string;
        tax_rate: number | string;
        line_total: number | string;
        source_type: InvoiceItemSource;
        source_id: string | null;
      }[]).map((i) => ({
        description: i.description,
        quantity: Number(i.quantity),
        unitPrice: Number(i.unit_price),
        taxRate: Number(i.tax_rate),
        lineTotal: Number(i.line_total),
        source: i.source_type,
        sourceId: i.source_id,
      }));
      replaces = {
        invoiceNo: (prev.data as { invoice_no: string | null } | null)?.invoice_no ?? null,
        reason: (link as { correction_note: string | null } | null)?.correction_note ?? null,
        changes: describeInvoiceChanges(before, after),
      };
    }
    const d: InvoiceDetail = {
      ...toSummary(r),
      replaces,
      billedTo,
      subtotal: Number(r.subtotal),
      taxAmount: Number(r.tax_amount),
      voidReason: r.void_reason,
      jobTotal,
      items: (
        items.data as unknown as {
          position: number;
          description: string;
          unit: string;
          quantity: number | string;
          unit_price: number | string;
          tax_rate: number | string;
          line_total: number | string;
          tax_amount: number | string;
          source_type: InvoiceItemSource;
          source_id: string | null;
          edited: boolean;
        }[]
      ).map(
        (i): InvoiceLine => ({
          position: i.position,
          description: i.description,
          unit: i.unit,
          quantity: Number(i.quantity),
          unitPrice: Number(i.unit_price),
          taxRate: Number(i.tax_rate),
          lineTotal: Number(i.line_total),
          taxAmount: Number(i.tax_amount),
          source: i.source_type,
          sourceId: i.source_id,
          edited: i.edited,
        }),
      ),
      payments: (
        pays.data as unknown as {
          id: string;
          amount: number | string;
          method: PaymentMethod;
          reference: string | null;
          paid_at: string;
          notes: string | null;
          voided_at: string | null;
          void_reason: string | null;
        }[]
      ).map(
        (p): PaymentRecord => ({
          id: p.id,
          amount: Number(p.amount),
          method: p.method,
          reference: p.reference,
          paidAt: p.paid_at,
          notes: p.notes,
          voidedAt: p.voided_at,
          voidReason: p.void_reason,
        }),
      ),
    };
    return ok(d);
  }

  return {
    async listReadyToInvoice() {
      const db = await getClient();
      const [jobs, live, sent, open] = await Promise.all([
        db
          .from("jobs")
          .select(
            "id, job_no, request:service_requests(title, account:customer_accounts(display_name))",
          )
          .eq("status", "verified")
          .order("verified_at"),
        db
          .from("invoices")
          .select("job_id")
          .eq("kind", "final")
          .neq("status", "void"),
        db.from("change_orders").select("job_id").eq("status", "sent"),
        db.from("change_order_requests").select("job_id").eq("status", "open"),
      ]);
      const err = jobs.error ?? live.error ?? sent.error ?? open.error;
      if (err) return fail<ReadyToInvoice[]>(err);
      const has = (rows: unknown) =>
        new Set((rows as { job_id: string }[]).map((r) => r.job_id));
      const invoiced = has(live.data);
      const waiting = has(sent.data);
      const untriaged = has(open.data);
      return ok(
        (
          jobs.data as unknown as {
            id: string;
            job_no: string;
            request: {
              title: string;
              account: { display_name: string } | null;
            } | null;
          }[]
        )
          .filter((j) => !invoiced.has(j.id))
          .map(
            (j): ReadyToInvoice => ({
              jobId: j.id,
              jobNo: j.job_no,
              title: j.request?.title ?? "",
              customerName: j.request?.account?.display_name ?? "",
              blocker: waiting.has(j.id)
                ? "Extra work is waiting for the customer's decision."
                : untriaged.has(j.id)
                  ? "Extra work flagged by the Pro has not been handled yet."
                  : null,
            }),
          ),
      );
    },

    async createDraft(jobId) {
      const res = await callRpc(await getClient(), "create_invoice_draft", {
        p_job_id: jobId,
      });
      return res.ok ? ok({ invoiceId: res.data }) : res;
    },

    listInvoices: list,
    getInvoice: detail,

    async issue(id, dueDate) {
      const res = await callRpc(await getClient(), "issue_invoice", {
        p_invoice_id: id,
        p_due_date: dueDate ?? null,
      });
      return res.ok ? ok({ invoiceNo: res.data }) : res;
    },

    async voidInvoice(id, reason) {
      return callRpc(await getClient(), "void_invoice", {
        p_invoice_id: id,
        p_reason: reason,
      });
    },

    async recordPayment(invoiceId, input) {
      const db = await getClient();
      const { data: u } = await db.auth.getUser();
      if (!u.user) return fail({ code: "42501" });
      const { data: inv, error: e1 } = await db
        .from("invoices")
        .select("account_id")
        .eq("id", invoiceId)
        .single();
      if (e1) return fail(e1);
      const { error } = await db.from("payments").insert({
        invoice_id: invoiceId,
        account_id: (inv as { account_id: string }).account_id,
        amount: input.amount,
        method: input.method,
        reference: input.reference ?? null,
        notes: input.notes ?? null,
        // The form asks for a date; record it as midday Malaysia time.
        paid_at: `${input.paid_on}T12:00:00+08:00`,
        recorded_by: u.user.id,
      });
      return error ? fail(error) : ok(null);
    },

    async voidPayment(paymentId, reason) {
      return callRpc(await getClient(), "void_payment", {
        p_payment_id: paymentId,
        p_reason: reason,
      });
    },

    async editLine(invoiceId, position, input, reason) {
      const db = await getClient();
      return callRpc(db, "edit_invoice_line", {
        p_invoice_id: invoiceId,
        p_position: position,
        p_description: input.description,
        p_quantity: input.quantity,
        p_unit_price: input.unitPrice,
        p_tax_rate: input.taxRate,
        p_reason: reason,
      });
    },

    async correctInvoice(id, reason) {
      const db = await getClient();
      return callRpc(db, "correct_invoice", { p_invoice_id: id, p_reason: reason });
    },

    async addCharge(invoiceId, input) {
      const db = await getClient();
      const { data: last, error: e1 } = await db
        .from("invoice_items")
        .select("position")
        .eq("invoice_id", invoiceId)
        .order("position", { ascending: false })
        .limit(1);
      if (e1) return fail(e1);
      const next = ((last as { position: number }[] | null)?.[0]?.position ?? 0) + 1;
      const { error } = await db.from("invoice_items").insert({
        invoice_id: invoiceId,
        position: next,
        description: input.description,
        unit: "unit",
        quantity: input.quantity,
        unit_price: input.unitPrice,
        tax_rate: input.taxRate,
        source_type: "adjustment",
      });
      return error ? fail(error) : ok(null);
    },

    async removeCharge(invoiceId, position) {
      const db = await getClient();
      const { error } = await db
        .from("invoice_items")
        .delete()
        .eq("invoice_id", invoiceId)
        .eq("position", position)
        .eq("source_type", "adjustment")
        .neq("unit", "deposit");
      return error ? fail(error) : ok(null);
    },

    listMyInvoices: () => list(),
    getMyInvoice: detail,
  };
}
