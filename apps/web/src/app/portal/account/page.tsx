import Link from "next/link";
import { PageHeader } from "@/components/shell/app-shell";
import { AccountSetupForm } from "@/components/account/account-forms";
import { DeleteAccount } from "@/components/account/delete-account";
import { EditPhone } from "@/components/account/edit-phone";
import { Card } from "@/components/ui/card";
import { createServerSupabase } from "@/lib/supabase/server";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 border-b py-3 last:border-0 sm:flex-row sm:items-baseline sm:gap-6">
      <dt className="w-40 shrink-0 text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words font-medium">{children}</dd>
    </div>
  );
}

export default async function AccountPage() {
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  const [{ data: profile }, { data: accounts }] = user
    ? await Promise.all([
        supabase.from("profiles").select("full_name, email, phone").eq("id", user.id).maybeSingle(),
        supabase
          .from("customer_accounts")
          .select("display_name, account_type, company_name, ssm_registration_no, billing_email, billing_address")
          .limit(1),
      ])
    : [{ data: null }, { data: null }];
  const account = accounts?.[0] ?? null;

  if (!user || !account) {
    return (
      <>
        <PageHeader title="Set up your account" subtitle="Tell us who we are working for. You can add properties next." />
        <AccountSetupForm />
        {user ? <DeleteAccount /> : null}
      </>
    );
  }
  return (
    <>
      <PageHeader title="Account" subtitle="Your details and settings." />
      <div className="max-w-xl space-y-4">
        <Card>
          <h2 className="mb-1 font-bold">You</h2>
          <dl>
            <Row label="Name">{profile?.full_name || account.display_name}</Row>
            <Row label="Email">{profile?.email ?? user.email}</Row>
            <Row label="Mobile number"><EditPhone userId={user.id} phone={profile?.phone ?? ""} /></Row>
          </dl>
        </Card>
        <Card>
          <h2 className="mb-1 font-bold">{account.account_type === "business" ? "Business" : "Homeowner"}</h2>
          <dl>
            <Row label="Account name">{account.display_name}</Row>
            {account.company_name ? <Row label="Company">{account.company_name}</Row> : null}
            {account.ssm_registration_no ? <Row label="SSM no.">{account.ssm_registration_no}</Row> : null}
            <Row label="Billing email">{account.billing_email || "Not added"}</Row>
            <Row label="Billing address">{account.billing_address || "Not added"}</Row>
          </dl>
          <p className="mt-3 text-sm text-muted-foreground">To change these, call or WhatsApp us from the help bar.</p>
        </Card>
        <Card>
          <h2 className="mb-2 font-bold">More</h2>
          <div className="flex flex-wrap gap-3">
            <Link href="/portal/properties" className="rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-secondary">My properties</Link>
            <Link href="/portal/notifications" className="rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-secondary">Notifications</Link>
          </div>
        </Card>
      </div>
      <DeleteAccount />
    </>
  );
}
