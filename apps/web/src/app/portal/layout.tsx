import { PhoneGate } from "@/components/auth/phone-gate";
import { Welcome } from "@/components/onboarding/welcome";
import { AppShell } from "@/components/shell/app-shell";
import { HelpBar } from "@/components/shell/help-bar";
import { IosInstallHint } from "@/components/pwa/ios-install-hint";
import { createServerSupabase } from "@/lib/supabase/server";
import { getLang } from "@/lib/i18n/server";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const supabase = await createServerSupabase();
  const { data } = await supabase.auth.getUser();
  if (data.user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("phone, full_name, role, welcome_seen_at, language")
      .eq("id", data.user.id)
      .maybeSingle();
    if (profile && profile.role === "customer") {
      // A language picked before signing in lives in a cookie; keep a copy on the profile so emails use it too.
      if (!profile.language) {
        const chosen = await getLang();
        await supabase.from("profiles").update({ language: chosen }).eq("id", data.user.id);
      }
      // 1. Google sign-in gives no mobile number: ask once before anything else.
      if (!profile.phone) {
        return <PhoneGate userId={data.user.id} name={profile.full_name ?? ""} />;
      }
      // 2. A brand new customer sees three welcome screens once. People invited by a
      //    quotation link already belong to an account and go straight to it.
      if (!profile.welcome_seen_at) {
        const { count } = await supabase
          .from("customer_members")
          .select("account_id", { count: "exact", head: true })
          .eq("user_id", data.user.id);
        if (!count) return <Welcome userId={data.user.id} />;
      }
    }
  }
  return (
    <AppShell area="portal">
      <IosInstallHint />
      <HelpBar />
      {children}
    </AppShell>
  );
}
