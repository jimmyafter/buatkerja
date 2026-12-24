import { cookies, headers } from "next/headers";
import { createServerSupabase } from "@/lib/supabase/server";
import { LANG_COOKIE, isLang, langFromHeader, translate, type Lang } from "./core";
import { ms } from "./ms";

/** The visitor's language: their choice (cookie), else the one saved on their profile, else the phone's language. */
export async function getLang(): Promise<Lang> {
  const c = (await cookies()).get(LANG_COOKIE)?.value;
  if (isLang(c)) return c;
  try {
    const supabase = await createServerSupabase();
    const { data } = await supabase.auth.getUser();
    if (data.user) {
      const { data: p } = await supabase.from("profiles").select("language").eq("id", data.user.id).maybeSingle();
      if (isLang(p?.language)) return p.language;
    }
  } catch {
    // Fall through to the browser language.
  }
  return langFromHeader((await headers()).get("accept-language"));
}

/** For server components: `const { t } = await getT();` */
export async function getT() {
  const lang = await getLang();
  const dict = lang === "ms" ? ms : {};
  return { lang, t: (en: string, vars?: Record<string, string | number>) => translate(dict, en, vars) };
}
