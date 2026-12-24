import {
  callRpc,
  formatAddress,
  type AnswerLine,
  type Category,
  type RequestDetail,
  type RequestsRepository,
  type RequestSummary,
} from "@buatkerja/data";
import type { RequestStatus } from "@buatkerja/db-types";
import { REQUEST_STATUS } from "@/lib/request-status";
import { compressImage } from "@/lib/image";
import { fail, myAccountId, NO_ACCOUNT, ok, type GetClient } from "./shared";
import { PROPERTY_COLUMNS, toMyProperty, type PropertyRow } from "./account";

const SUMMARY_COLUMNS =
  "id, request_no, title, status, urgency, submitted_at, created_at, category:service_categories(name), property:properties(label), contact_phone, account:customer_accounts(display_name, members:customer_members(profile:profiles(phone)))";

interface SummaryRow {
  id: string;
  request_no: string;
  title: string;
  status: RequestStatus;
  urgency: "normal" | "urgent";
  submitted_at: string | null;
  created_at: string;
  category: { name: string } | null;
  property: { label: string } | null;
  contact_phone?: string | null;
  account: {
    display_name: string;
    members?: { profile: { phone: string | null } | null }[] | null;
  } | null;
}

function phoneOf(r: SummaryRow): string | null {
  const own = r.contact_phone?.trim();
  if (own) return own;
  const member = (r.account?.members ?? [])
    .map((m) => m.profile?.phone?.trim())
    .find(Boolean);
  return member ?? null;
}

function toSummary(r: SummaryRow): RequestSummary {
  return {
    id: r.id,
    requestNo: r.request_no,
    title: r.title,
    status: r.status,
    categoryName: r.category?.name ?? "",
    propertyLabel: r.property?.label ?? "",
    urgency: r.urgency,
    customerName: r.account?.display_name ?? "",
    customerPhone: phoneOf(r),
    submittedAt: r.submitted_at,
    createdAt: r.created_at,
  };
}

interface DetailRow extends SummaryRow {
  description: string;
  answers: AnswerLine[] | null;
  preferred_from: string | null;
  preferred_to: string | null;
  contact_name: string | null;
  contact_phone: string | null;
  submitted_by: string | null;
  property: {
    label: string;
    address_line1: string;
    address_line2: string | null;
    city: string;
    state: string;
    postcode: string;
  } | null;
  attachments: {
    id: string;
    file_name: string;
    storage_path: string;
    mime_type: string;
  }[];
  events: {
    created_at: string;
    event_type: "status_change" | "note";
    to_status: RequestStatus | null;
    note: string | null;
    actor_id: string | null;
  }[];
}

const DETAIL_COLUMNS =
  "id, request_no, title, status, urgency, submitted_at, created_at, description, answers, preferred_from, preferred_to, contact_name, contact_phone, submitted_by, " +
  "category:service_categories(name), account:customer_accounts(display_name, members:customer_members(profile:profiles(phone))), " +
  "property:properties(label, address_line1, address_line2, city, state, postcode), " +
  "attachments:service_request_attachments(id, file_name, storage_path, mime_type), " +
  "events:service_request_events(created_at, event_type, to_status, note, actor_id)";

function safeFileName(name: string): string {
  return name.replace(/[^A-Za-z0-9._-]+/g, "_").slice(-80) || "file";
}

export function createRequestsRepository(
  getClient: GetClient,
): RequestsRepository {
  return {
    async listCategories() {
      const db = await getClient();
      const { data, error } = await db
        .from("service_categories")
        .select("id, name, icon, keywords, questions, photo_prompts")
        .eq("is_active", true)
        .order("sort_order");
      if (error) return fail(error);
      return ok(
        (
          data as unknown as {
            id: string;
            name: string;
            icon: string | null;
            keywords: string[];
            questions: Category["questions"];
            photo_prompts: Category["photoPrompts"];
          }[]
        ).map((c) => ({
          id: c.id,
          name: c.name,
          icon: c.icon,
          keywords: c.keywords,
          questions: c.questions ?? [],
          photoPrompts: c.photo_prompts ?? [],
        })),
      );
    },

    async listMyProperties() {
      const db = await getClient();
      const { data, error } = await db
        .from("properties")
        .select(PROPERTY_COLUMNS)
        .is("archived_at", null)
        .order("created_at");
      if (error) return fail(error);
      return ok(
        (data as unknown as PropertyRow[]).map(toMyProperty).map((p) => ({
          id: p.id,
          label: p.label,
          address: formatAddress(p),
        })),
      );
    },

    async listMyRequests() {
      const db = await getClient();
      const { data, error } = await db
        .from("service_requests")
        .select(SUMMARY_COLUMNS)
        .order("created_at", { ascending: false });
      return error
        ? fail(error)
        : ok((data as unknown as SummaryRow[]).map(toSummary));
    },

    async saveDraft(input, draftId) {
      const db = await getClient();
      const fields = {
        category_id: input.category_id,
        property_id: input.property_id,
        title: input.title,
        description: input.description,
        answers: input.answers,
        urgency: input.urgency,
        preferred_from: input.preferred_from ?? null,
        preferred_to: input.preferred_to ?? null,
        contact_name: input.contact_name ?? null,
        contact_phone: input.contact_phone ?? null,
        promo_code: input.promo_code ? input.promo_code.toUpperCase() : null,
      };
      if (draftId) {
        const { error } = await db
          .from("service_requests")
          .update(fields)
          .eq("id", draftId);
        return error ? fail(error) : ok({ id: draftId });
      }
      const accountId = await myAccountId(db);
      if (!accountId) return fail(NO_ACCOUNT);
      const { data, error } = await db
        .from("service_requests")
        .insert({ ...fields, account_id: accountId })
        .select("id")
        .single();
      return error ? fail(error) : ok({ id: (data as { id: string }).id });
    },

    async uploadAttachment(requestId, original) {
      const file = await compressImage(original);
      const db = await getClient();
      const { data: req, error: reqErr } = await db
        .from("service_requests")
        .select("account_id")
        .eq("id", requestId)
        .single();
      if (reqErr) return fail(reqErr);
      const accountId = (req as { account_id: string }).account_id;
      const { data: userData } = await db.auth.getUser();
      if (!userData.user) return fail({ code: "42501" });
      const path = `${accountId}/${requestId}/${crypto.randomUUID()}-${safeFileName(file.name)}`;
      const up = await db.storage
        .from("request-attachments")
        .upload(path, file.data, { contentType: file.type, upsert: false });
      if (up.error) return fail({ message: "The file could not be uploaded." });
      const { data, error } = await db
        .from("service_request_attachments")
        .insert({
          request_id: requestId,
          account_id: accountId,
          storage_path: path,
          file_name: file.name,
          mime_type: file.type,
          size_bytes: file.size,
          uploaded_by: userData.user.id,
        })
        .select("id")
        .single();
      if (error) {
        await db.storage.from("request-attachments").remove([path]);
        return fail(error);
      }
      return ok({ id: (data as { id: string }).id });
    },

    async submit(requestId) {
      return callRpc(await getClient(), "submit_service_request", {
        p_request_id: requestId,
      });
    },

    async cancel(requestId, reason) {
      return callRpc(await getClient(), "cancel_service_request", {
        p_request_id: requestId,
        p_reason: reason,
      });
    },

    async listInbox(filter) {
      const db = await getClient();
      let q = db
        .from("service_requests")
        .select(SUMMARY_COLUMNS)
        .neq("status", "draft");
      if (filter?.status) q = q.eq("status", filter.status);
      const { data, error } = await q.order("created_at", { ascending: false });
      return error
        ? fail(error)
        : ok((data as unknown as SummaryRow[]).map(toSummary));
    },

    async createAssistedRequest(input) {
      const db = await getClient();
      return callRpc(db, "create_assisted_request", {
        p_name: input.name,
        p_phone: input.phone,
        p_category_id: input.categoryId,
        p_title: input.title,
        p_description: input.description ?? "",
        p_address1: input.address1,
        p_city: input.city,
        p_state: input.state,
        p_postcode: input.postcode,
      });
    },

    async createCustomerInvite(requestId) {
      const db = await getClient();
      return callRpc(db, "create_customer_invite", { p_request_id: requestId });
    },

    async getRequest(id) {
      const db = await getClient();
      const { data, error } = await db
        .from("service_requests")
        .select(DETAIL_COLUMNS)
        .eq("id", id)
        .maybeSingle();
      if (error) return fail(error);
      if (!data) return fail({ code: "P0002" });
      const r = data as unknown as DetailRow;
      const p = r.property;
      const urls = new Map<string, string>();
      if (r.attachments.length) {
        const signed = await db.storage
          .from("request-attachments")
          .createSignedUrls(
            r.attachments.map((a) => a.storage_path),
            3600,
          );
        for (const item of signed.data ?? []) {
          if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
        }
      }
      const detail: RequestDetail = {
        ...toSummary(r),
        hasAccount: (r.account?.members ?? []).length > 0,
        description: r.description,
        answers: r.answers ?? [],
        preferredFrom: r.preferred_from,
        preferredTo: r.preferred_to,
        contactName: r.contact_name,
        contactPhone: r.contact_phone,
        address: p
          ? formatAddress({
              address_line1: p.address_line1,
              address_line2: p.address_line2 ?? undefined,
              city: p.city,
              state: p.state as never,
              postcode: p.postcode,
            })
          : "",
        attachments: r.attachments.map((a) => {
          const url = urls.get(a.storage_path);
          return {
            id: a.id,
            fileName: a.file_name,
            mimeType: a.mime_type,
            ...(url ? { url } : {}),
          };
        }),
        timeline: [...r.events]
          .sort((a, b) => a.created_at.localeCompare(b.created_at))
          .map((e) => ({
            at: e.created_at,
            byCompany: e.actor_id !== r.submitted_by,
            text:
              e.event_type === "note"
                ? (e.note ?? "")
                : `Status: ${e.to_status ? REQUEST_STATUS[e.to_status].label : ""}${e.note ? `. ${e.note}` : ""}`,
          })),
      };
      return ok(detail);
    },

    async review(id, action, note) {
      return callRpc(await getClient(), "review_service_request", {
        p_request_id: id,
        p_action: action,
        p_note: note ?? null,
      });
    },
  };
}
