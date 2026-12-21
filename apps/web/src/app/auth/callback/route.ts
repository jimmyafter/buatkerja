import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth/routing";
import { createServerSupabase } from "@/lib/supabase/server";

/** Landing point for the links in Supabase emails (confirm email, reset password). */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next")) ?? "/login";
  if (code) {
    const supabase = await createServerSupabase();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, origin));
  }
  return NextResponse.redirect(new URL("/login?error=link", origin));
}
