import { PhoneGate } from "@/components/auth/phone-gate";
import { AppShell } from "@/components/shell/app-shell";
import { HelpBar } from "@/components/shell/help-bar";
import { createServerSupabase } from "@/lib/supabase/server";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const supabase = await createServerSupabase();
  const { data } = await supabase.auth.getUser();
  if (data.user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("phone, full_name, role")
      .eq("id", data.user.id)
      .maybeSingle();
    // Google sign-in gives no mobile number: ask once before anything else.
    if (profile && profile.role === "customer" && !profile.phone) {
      return <PhoneGate userId={data.user.id} name={profile.full_name ?? ""} />;
    }
  }
  return (
    <AppShell area="portal">
      <HelpBar />
      {children}
    </AppShell>
  );
}
