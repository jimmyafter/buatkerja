import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth/routing";
import { SITE_URL } from "@/lib/supabase/config";
import { createServerSupabase } from "@/lib/supabase/server";

/** Landing point for the links in Supabase emails (confirm email, reset password). */
export async function GET(request: NextRequest) {
  // Behind the web server this process only knows its internal address (0.0.0.0:3000), so use the public one.
  const { searchParams } = request.nextUrl;
  const origin = SITE_URL;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next")) ?? "/login";
  if (code) {
    const supabase = await createServerSupabase();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, origin));
  }
  return NextResponse.redirect(new URL("/login?error=link", origin));
}
