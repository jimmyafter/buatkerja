"use server";
import { cookies } from "next/headers";
import { createServerSupabase } from "@/lib/supabase/server";
import { LANG_COOKIE, isLang } from "./core";

/** Remember the visitor's language in this browser and, when signed in, on their profile (so it follows them to a new phone). */
export async function setLanguage(lang: string): Promise<void> {
  if (!isLang(lang)) return;
  (await cookies()).set(LANG_COOKIE, lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  try {
    const supabase = await createServerSupabase();
    const { data } = await supabase.auth.getUser();
    if (data.user) await supabase.from("profiles").update({ language: lang }).eq("id", data.user.id);
  } catch {
    // The cookie is enough for this browser.
  }
}
