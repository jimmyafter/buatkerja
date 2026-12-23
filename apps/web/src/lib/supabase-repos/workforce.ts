import {
  callRpc,
  myLocalToIso,
  type WorkerInvite,
  type PartnerRow,
  type TimeOffRecord,
  type WorkerDetail,
  type WorkerRow,
  type WorkforceRepository,
} from "@buatkerja/data";
import type { ApprovalStatus, WorkerType } from "@buatkerja/db-types";
import { fail, ok, type GetClient } from "./shared";

interface WorkerDbRow {
  id: string;
  worker_type: WorkerType;
  partner_id: string | null;
  approval_status: ApprovalStatus;
  profile: { full_name: string; email: string } | null;
  partner: {
    name: string;
    approval_status: ApprovalStatus;
    contract_expires_on: string | null;
  } | null;
  categories: { category: { name: string } | null }[] | null;
}

const WORKER_SELECT =
  "id, worker_type, partner_id, approval_status, profile:profiles!workers_profile_id_fkey(full_name, email), partner:outsource_partners(name, approval_status, contract_expires_on), categories:worker_categories(category:service_categories(name))";

function toWorker(r: WorkerDbRow, active: Map<string, number>): WorkerRow {
  return {
    id: r.id,
    name: r.profile?.full_name || r.profile?.email || "",
    workerType: r.worker_type,
    partnerId: r.partner_id,
    partnerName: r.partner?.name ?? null,
    approval: r.approval_status,
    categories: (r.categories ?? [])
      .map((c) => c.category?.name ?? "")
      .filter(Boolean),
    activeJobs: active.get(r.id) ?? 0,
  };
}

export function createWorkforceRepository(
  getClient: GetClient,
): WorkforceRepository {
  async function activeCounts(
    db: Awaited<ReturnType<GetClient>>,
  ): Promise<Map<string, number>> {
    const { data } = await db
      .from("job_assignments")
      .select("worker_id, job:jobs!inner(status)")
      .is("released_at", null)
      .not("job.status", "in", "(verified,cancelled)");
    const m = new Map<string, number>();
    for (const r of (data ?? []) as { worker_id: string }[])
      m.set(r.worker_id, (m.get(r.worker_id) ?? 0) + 1);
    return m;
  }

  return {
    async listWorkers() {
      const db = await getClient();
      const { data, error } = await db.from("workers").select(WORKER_SELECT);
      if (error) return fail(error);
      const active = await activeCounts(db);
      const rows = (data as unknown as WorkerDbRow[]).map((r) =>
        toWorker(r, active),
      );
      rows.sort((a, b) => a.name.localeCompare(b.name));
      return ok(rows);
    },

    async getWorker(id) {
      const db = await getClient();
      const { data, error } = await db
        .from("workers")
        .select(WORKER_SELECT)
        .eq("id", id)
        .maybeSingle();
      if (error) return fail(error);
      if (!data)
        return fail({ code: "PGRST116", message: "Worker not found." });
      const row = data as unknown as WorkerDbRow;
      const { data: off, error: offErr } = await db
        .from("worker_time_off")
        .select("id, kind, starts_at, ends_at, reason")
        .eq("worker_id", id)
        .order("starts_at", { ascending: false });
      if (offErr) return fail(offErr);
      const active = await activeCounts(db);
      const detail: WorkerDetail = {
        ...toWorker(row, active),
        timeOff: ((off ?? []) as {
          id: string;
          kind: TimeOffRecord["kind"];
          starts_at: string;
          ends_at: string;
          reason: string | null;
        }[]).map((t) => ({
          id: t.id,
          kind: t.kind,
          startsAt: t.starts_at,
          endsAt: t.ends_at,
          reason: t.reason,
        })),
        partnerApproval: row.partner?.approval_status ?? null,
        partnerContractExpiresOn: row.partner?.contract_expires_on ?? null,
      };
      return ok(detail);
    },

    async setWorkerApproval(id, status) {
      const db = await getClient();
      const { error } = await db
        .from("workers")
        .update({ approval_status: status })
        .eq("id", id);
      return error ? fail(error) : ok(null);
    },

    async listPartners() {
      const db = await getClient();
      const { data, error } = await db
        .from("outsource_partners")
        .select(
          "id, name, ssm_registration_no, contact_name, contact_phone, approval_status, contract_expires_on, workers(count)",
        )
        .order("name");
      if (error) return fail(error);
      type P = {
        id: string;
        name: string;
        ssm_registration_no: string | null;
        contact_name: string | null;
        contact_phone: string | null;
        approval_status: ApprovalStatus;
        contract_expires_on: string | null;
        workers: { count: number }[] | null;
      };
      return ok(
        (data as unknown as P[]).map(
          (p): PartnerRow => ({
            id: p.id,
            name: p.name,
            ssmRegistrationNo: p.ssm_registration_no,
            contactName: p.contact_name,
            contactPhone: p.contact_phone,
            approval: p.approval_status,
            contractExpiresOn: p.contract_expires_on,
            workerCount: p.workers?.[0]?.count ?? 0,
          }),
        ),
      );
    },

    async setPartnerApproval(id, status, contractExpiresOn) {
      const db = await getClient();
      const patch: Record<string, unknown> = { approval_status: status };
      if (contractExpiresOn) patch.contract_expires_on = contractExpiresOn;
      const { error } = await db
        .from("outsource_partners")
        .update(patch)
        .eq("id", id);
      return error ? fail(error) : ok(null);
    },

    async addTimeOff(workerId, input) {
      const db = await getClient();
      const { error } = await db.from("worker_time_off").insert({
        worker_id: workerId,
        kind: input.kind,
        starts_at: myLocalToIso(input.starts_at),
        ends_at: myLocalToIso(input.ends_at),
        reason: input.reason ?? null,
      });
      return error ? fail(error) : ok(null);
    },

    async addPartner(input) {
      const db = await getClient();
      const { error } = await db.from("outsource_partners").insert({
        name: input.name,
        ssm_registration_no: input.ssmRegistrationNo || null,
        contact_name: input.contactName || null,
        contact_phone: input.contactPhone || null,
      });
      return error ? fail(error) : ok(null);
    },

    async createInvite(input) {
      const db = await getClient();
      return callRpc(db, "create_worker_invite", {
        p_full_name: input.fullName,
        p_phone: input.phone ?? null,
        p_worker_type: input.workerType,
        p_partner_id: input.workerType === "outsourced" ? (input.partnerId ?? null) : null,
        p_category_ids: input.categoryIds,
      });
    },

    async listInvites() {
      const db = await getClient();
      const { data, error } = await db
        .from("worker_invites")
        .select("id, full_name, phone, worker_type, expires_at, used_at, revoked_at")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) return fail(error);
      return ok(
        (data as unknown as {
          id: string;
          full_name: string;
          phone: string | null;
          worker_type: WorkerType;
          expires_at: string;
          used_at: string | null;
          revoked_at: string | null;
        }[]).map(
          (r): WorkerInvite => ({
            id: r.id,
            fullName: r.full_name,
            phone: r.phone,
            workerType: r.worker_type,
            expiresAt: r.expires_at,
            usedAt: r.used_at,
            revokedAt: r.revoked_at,
          }),
        ),
      );
    },

    async revokeInvite(id) {
      const db = await getClient();
      return callRpc(db, "revoke_worker_invite", { p_invite_id: id });
    },

    async listCategories() {
      const db = await getClient();
      const { data, error } = await db.from("service_categories").select("id, name").order("name");
      return error ? fail(error) : ok(data as { id: string; name: string }[]);
    },
  };
}
