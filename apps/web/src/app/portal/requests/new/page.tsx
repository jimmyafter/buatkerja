import { Unavailable } from "@/components/requests/request-list";
import { RequestWizard } from "@/components/requests/request-wizard";
import { getRequestsRepository } from "@/lib/repositories-server";
import { createServerSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function NewRequest() {
  const repo = getRequestsRepository();
  const db = await createServerSupabase();
  const { data: u } = await db.auth.getUser();
  const { data: me } = u.user
    ? await db.from("profiles").select("full_name").eq("id", u.user.id).maybeSingle()
    : { data: null };
  const firstName = ((me as { full_name?: string } | null)?.full_name ?? "").trim().split(/\s+/)[0] ?? "";
  const [cats, props] = await Promise.all([repo.listCategories(), repo.listMyProperties()]);
  return cats.ok && props.ok ? (
    <RequestWizard categories={cats.data} properties={props.data} firstName={firstName} />
  ) : (
    <Unavailable message={cats.ok ? (props.ok ? "" : props.error.message) : cats.error.message} />
  );
}
