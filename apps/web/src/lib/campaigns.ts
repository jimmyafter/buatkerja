import type { SupabaseClient } from "@supabase/supabase-js";

/** Campaigns, coupons and offers. Talks to the database functions directly; the database enforces every rule. */
export interface Coupon {
  id: string;
  code: string;
  status: "active" | "disabled";
  maxUses: number | null;
  personal: boolean;
  expiresOn: string | null;
}
export interface Campaign {
  id: string;
  name: string;
  description: string;
  discountType: "percent" | "fixed";
  discountValue: number;
  maxDiscount: number | null;
  minSpend: number;
  startsOn: string | null;
  endsOn: string | null;
  status: "active" | "paused" | "ended";
  budgetCap: number | null;
  maxUses: number | null;
  perCustomerLimit: number;
  isPublic: boolean;
  autoRule: "after_job" | null;
  rewardValidDays: number;
  triggerMinSpend: number;
  coupons: Coupon[];
  /** Quotations using it (held or used) and the discount given so far. */
  uses: number;
  given: number;
}
export interface Offer {
  id: string;
  code: string | null;
  name: string;
  description: string;
  personal: boolean;
  discountType: "percent" | "fixed";
  discountValue: number;
  maxDiscount: number | null;
  minSpend: number;
  endsOn: string | null;
}

interface CampaignRow {
  id: string;
  name: string;
  description: string;
  discount_type: "percent" | "fixed";
  discount_value: number | string;
  max_discount: number | string | null;
  min_spend: number | string;
  starts_on: string | null;
  ends_on: string | null;
  status: "active" | "paused" | "ended";
  budget_cap: number | string | null;
  max_uses: number | null;
  per_customer_limit: number;
  is_public: boolean;
  auto_rule: "after_job" | null;
  reward_valid_days: number;
  trigger_min_spend: number | string;
  coupons: {
    id: string;
    code: string;
    status: "active" | "disabled";
    max_uses: number | null;
    account_id: string | null;
    expires_on: string | null;
  }[];
  redemptions: { status: string; amount: number | string }[];
}

const SELECT =
  "id, name, description, discount_type, discount_value, max_discount, min_spend, starts_on, ends_on, status, budget_cap, max_uses, per_customer_limit, is_public, auto_rule, reward_valid_days, trigger_min_spend, coupons(id, code, status, max_uses, account_id, expires_on), redemptions:coupon_redemptions(status, amount)";

const num = (n: number | string | null) => (n === null ? null : Number(n));

function toCampaign(r: CampaignRow): Campaign {
  const live = r.redemptions.filter((x) => x.status !== "released");
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    discountType: r.discount_type,
    discountValue: Number(r.discount_value),
    maxDiscount: num(r.max_discount),
    minSpend: Number(r.min_spend),
    startsOn: r.starts_on,
    endsOn: r.ends_on,
    status: r.status,
    budgetCap: num(r.budget_cap),
    maxUses: r.max_uses,
    perCustomerLimit: r.per_customer_limit,
    isPublic: r.is_public,
    autoRule: r.auto_rule,
    rewardValidDays: r.reward_valid_days,
    triggerMinSpend: Number(r.trigger_min_spend),
    coupons: r.coupons
      .map((c) => ({
        id: c.id,
        code: c.code,
        status: c.status,
        maxUses: c.max_uses,
        personal: c.account_id !== null,
        expiresOn: c.expires_on,
      }))
      .sort((a, b) => a.code.localeCompare(b.code)),
    uses: live.length,
    given: live.reduce((s, x) => s + Number(x.amount), 0),
  };
}

export async function listCampaigns(db: SupabaseClient): Promise<{ ok: true; data: Campaign[] } | { ok: false; message: string }> {
  const { data, error } = await db.from("campaigns").select(SELECT).order("created_at", { ascending: false });
  if (error) return { ok: false, message: error.message };
  return { ok: true, data: (data as unknown as CampaignRow[]).map(toCampaign) };
}

export async function getCampaign(db: SupabaseClient, id: string): Promise<Campaign | null> {
  const { data } = await db.from("campaigns").select(SELECT).eq("id", id).maybeSingle();
  return data ? toCampaign(data as unknown as CampaignRow) : null;
}

export async function listMyOffers(db: SupabaseClient): Promise<Offer[]> {
  const { data, error } = await db.rpc("list_my_offers");
  if (error || !Array.isArray(data)) return [];
  return (data as Record<string, unknown>[]).map((o) => ({
    id: String(o.id),
    code: (o.code as string | null) ?? null,
    name: String(o.name),
    description: String(o.description ?? ""),
    personal: o.personal === true,
    discountType: o.discount_type as "percent" | "fixed",
    discountValue: Number(o.discount_value),
    maxDiscount: o.max_discount === null ? null : Number(o.max_discount),
    minSpend: Number(o.min_spend),
    endsOn: (o.ends_on as string | null) ?? null,
  }));
}

export interface PromoCheck {
  ok: boolean;
  name?: string;
  discountType?: "percent" | "fixed";
  discountValue?: number;
  minSpend?: number;
}
export async function checkPromoCode(db: SupabaseClient, code: string): Promise<PromoCheck> {
  const { data, error } = await db.rpc("check_promo_code", { p_code: code });
  if (error || !data) return { ok: false };
  const d = data as Record<string, unknown>;
  if (d.ok !== true) return { ok: false };
  return {
    ok: true,
    name: String(d.name),
    discountType: d.discount_type as "percent" | "fixed",
    discountValue: Number(d.discount_value),
    minSpend: Number(d.min_spend),
  };
}

export interface CampaignInput {
  id: string | null;
  name: string;
  description: string;
  discountType: "percent" | "fixed";
  discountValue: number;
  maxDiscount: number | null;
  minSpend: number;
  startsOn: string | null;
  endsOn: string | null;
  budgetCap: number | null;
  maxUses: number | null;
  perCustomerLimit: number;
  isPublic: boolean;
  autoRule: "after_job" | null;
  rewardValidDays: number;
  triggerMinSpend: number;
}

type Res<T> = { ok: true; data: T } | { ok: false; message: string };
const wrap = <T>(r: { data: T | null; error: { message: string } | null }): Res<T> =>
  r.error ? { ok: false, message: r.error.message } : { ok: true, data: r.data as T };

export async function saveCampaign(db: SupabaseClient, c: CampaignInput): Promise<Res<string>> {
  return wrap<string>(
    await db.rpc("save_campaign", {
      p_id: c.id,
      p_name: c.name,
      p_description: c.description,
      p_discount_type: c.discountType,
      p_discount_value: c.discountValue,
      p_max_discount: c.maxDiscount,
      p_min_spend: c.minSpend,
      p_starts_on: c.startsOn,
      p_ends_on: c.endsOn,
      p_budget_cap: c.budgetCap,
      p_max_uses: c.maxUses,
      p_per_customer: c.perCustomerLimit,
      p_is_public: c.isPublic,
      p_auto_rule: c.autoRule,
      p_reward_valid_days: c.rewardValidDays,
      p_trigger_min_spend: c.triggerMinSpend,
    }),
  );
}
export async function setCampaignStatus(db: SupabaseClient, id: string, status: "active" | "paused" | "ended") {
  return wrap<null>(await db.rpc("set_campaign_status", { p_id: id, p_status: status }));
}
export async function sendCampaign(db: SupabaseClient, id: string, audience: "all" | "paid", dryRun: boolean) {
  return wrap<number>(await db.rpc("send_campaign_to_customers", { p_campaign_id: id, p_audience: audience, p_dry_run: dryRun }));
}
export async function addCoupon(db: SupabaseClient, campaignId: string, code: string, maxUses: number | null) {
  return wrap<string>(await db.rpc("add_coupon", { p_campaign_id: campaignId, p_code: code || null, p_max_uses: maxUses }));
}
export async function setCouponStatus(db: SupabaseClient, id: string, status: "active" | "disabled") {
  return wrap<null>(await db.rpc("set_coupon_status", { p_id: id, p_status: status }));
}

/** "10% off" / "RM 20 off" */
export function offerLabel(
  type: "percent" | "fixed",
  value: number,
  t: (en: string, vars?: Record<string, string | number>) => string = (en, vars) =>
    en.replace(/\{(\w+)\}/g, (_, k: string) => String(vars?.[k] ?? "")),
): string {
  const v = Number.isInteger(value) ? String(value) : value.toFixed(2);
  return type === "percent" ? t("{v}% off", { v }) : t("RM {v} off", { v });
}
