import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/config";
import { decideRoute, isAppRole, type AppRole } from "@/lib/auth/routing";

/**
 * Runs before every page. Refreshes the sign-in session, looks up the signed-in person's role in the database,
 * and steers them: not signed in -> sign-in page; wrong area -> their own area; signed in on the sign-in page -> home.
 * The role is read from the database (profiles), never from anything the browser can edit.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list)
          response.cookies.set(name, value, options);
      },
    },
  });

  let role: AppRole | null = null;
  const { data } = await supabase.auth.getUser();
  if (data.user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", data.user.id)
      .maybeSingle();
    if (profile && profile.is_active && isAppRole(profile.role))
      role = profile.role;
  }

  const decision = decideRoute(request.nextUrl.pathname, role);
  if (decision.action === "redirect") {
    const target = new URL(decision.to, request.url);
    const redirect = NextResponse.redirect(target);
    for (const c of response.cookies.getAll()) redirect.cookies.set(c);
    return redirect;
  }
  return response;
}

export const config = {
  // Skip static files, images and the version/purge helpers.
  matcher: [
    "/((?!_next/static|_next/image|api/version|api/purge-cache|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|webmanifest)$).*)",
  ],
};
