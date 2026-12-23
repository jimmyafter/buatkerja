import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/auth/auth-form";
import { callRpc } from "@buatkerja/data";
import { createServerSupabase } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Join as a worker", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const db = await createServerSupabase();
  const res = await callRpc(db, "check_worker_invite", { p_token: token });
  const invite = res.ok ? res.data : null;
  if (!invite) {
    return (
      <>
        <h1 className="mb-1 text-3xl font-bold tracking-tight">This invite link has expired</h1>
        <p className="mb-6 text-muted-foreground">It may have been used already, cancelled, or is older than 7 days. Ask the office to send you a new link.</p>
        <Link className="font-semibold underline" href="/login">Go to sign in</Link>
      </>
    );
  }
  return (
    <>
      <h1 className="mb-1 text-3xl font-bold tracking-tight">Welcome, {invite.full_name}</h1>
      <p className="mb-6 text-muted-foreground">Set up your worker account. Use your own email and choose a password only you know.</p>
      <AuthForm mode="register" inviteToken={token} defaults={{ full_name: invite.full_name, phone: invite.phone ?? "" }} />
    </>
  );
}
