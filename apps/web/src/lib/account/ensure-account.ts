import { getAccountRepository } from "@/lib/repositories";
import { createBrowserSupabase } from "@/lib/supabase/browser";

/**
 * A new customer never fills in an "account" form. The homeowner account is made quietly from their name
 * the first time one is needed (finishing the welcome screens, or sending a first request).
 */
export async function ensureAccount(): Promise<{ ok: true } | { ok: false; message: string }> {
  const repo = getAccountRepository();
  const mine = await repo.getMyAccount();
  if (!mine.ok) return { ok: false, message: mine.error.message };
  if (mine.data) return { ok: true };
  const db = createBrowserSupabase();
  const { data: u } = await db.auth.getUser();
  const { data: p } = u.user
    ? await db.from("profiles").select("full_name, email").eq("id", u.user.id).maybeSingle()
    : { data: null };
  const raw = ((p as { full_name?: string; email?: string } | null)?.full_name ?? "").trim();
  const fallback = ((p as { email?: string } | null)?.email ?? "").split("@")[0] ?? "";
  const name = (raw || fallback || "Customer").padEnd(2, " ").trim() || "Customer";
  const res = await repo.createAccount({ account_type: "individual", display_name: name });
  return res.ok ? { ok: true } : { ok: false, message: res.error.message };
}
