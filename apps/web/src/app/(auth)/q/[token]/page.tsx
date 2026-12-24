import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { callRpc, formatRM } from "@buatkerja/data";
import { AuthForm } from "@/components/auth/auth-form";
import { ClaimButton } from "@/components/auth/claim-button";
import { getT } from "@/lib/i18n/server";
import { createServerSupabase } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Your quotation", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { t } = await getT();
  const db = await createServerSupabase();
  const res = await callRpc(db, "check_customer_invite", { p_token: token });
  const inv = res.ok ? res.data : null;
  const { data: auth } = await db.auth.getUser();
  const signedIn = Boolean(auth.user);

  if (!inv || inv.state === "expired") {
    return (
      <>
        <h1 className="mb-1 text-3xl font-bold tracking-tight">{t("This link has expired")}</h1>
        <p className="mb-6 text-muted-foreground">{t("Please ask us for a new link, or sign in if you already have an account.")}</p>
        <Link className="font-semibold underline" href="/login">{t("Go to sign in")}</Link>
      </>
    );
  }
  if (inv.state === "used") {
    // Opened again after signing up: take them to their quotation (through sign-in if needed).
    const target = inv.quotation_id ? `/portal/quotations/${inv.quotation_id}` : "/portal";
    redirect(signedIn ? target : `/login?next=${encodeURIComponent(target)}`);
  }

  const target = inv.quotation_id ? `/portal/quotations/${inv.quotation_id}` : "/portal";
  return (
    <>
      <h1 className="mb-1 text-3xl font-bold tracking-tight">{inv.name ? t("Hi {name}, your quotation is ready", { name: inv.name }) : t("Your quotation is ready")}</h1>
      <p className="mb-4 text-muted-foreground">{inv.title}</p>
      <div className="mb-6 rounded-2xl border bg-card p-4">
        {(inv.items ?? []).map((i, n) => (
          <div key={n} className="flex justify-between gap-3 border-b py-2 text-sm last:border-0">
            <span>{i.description} · {i.quantity} {i.unit}</span>
            <span className="whitespace-nowrap">{formatRM(Number(i.line_total))}</span>
          </div>
        ))}
        {inv.total !== null && inv.total !== undefined ? <p className="mt-2 text-right text-lg font-extrabold">{t("Total")} {formatRM(Number(inv.total))}</p> : null}
      </div>
      {signedIn ? (
        <ClaimButton token={token} fallback={target} />
      ) : (
        <>
          <h2 className="mb-1 text-lg font-bold">{t("Create your account to approve")}</h2>
          <p className="mb-4 text-sm text-muted-foreground">{t("It takes one minute. You can follow the job here afterwards.")}</p>
          <AuthForm mode="register" customerInviteToken={token} after={target} defaults={{ full_name: inv.name ?? "", phone: inv.phone ?? "" }} />
        </>
      )}
    </>
  );
}
