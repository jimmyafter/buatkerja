import { PageHeader } from "@/components/shell/app-shell";
import { createServerSupabase } from "@/lib/supabase/server";
import { notificationHref } from "@/lib/notification-link";
import type { AreaKey } from "@/lib/nav";
import { EmailSwitch } from "./email-switch";
import { MarkAllRead, NoteLink } from "./mark-read";
import Link from "next/link";
import { getT } from "@/lib/i18n/server";
import { translateNotice } from "@/lib/i18n/notice";

function when(iso: string): string {
  return new Intl.DateTimeFormat("en-MY", {
    timeZone: "Asia/Kuala_Lumpur",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export async function NotificationsPage({ area }: { area: AreaKey }) {
  const { t, lang } = await getT();
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  if (!user) return null;
  const [{ data: notes }, { data: prefs }] = await Promise.all([
    supabase
      .from("notifications")
      .select("id, title, body, entity_type, entity_id, read_at, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("notification_prefs")
      .select("email_enabled")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);
  const list = notes ?? [];
  const unread = list.filter((n) => !n.read_at).length;
  return (
    <div className="max-w-2xl space-y-5">
      <PageHeader title={t("Notifications")} subtitle={t("Updates about your jobs.")} />
      {area !== "work" ? (
        <EmailSwitch
          userId={user.id}
          email={user.email ?? ""}
          initial={prefs?.email_enabled ?? true}
        />
      ) : null}
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {unread ? t("{n} new", { n: unread }) : t("You are all caught up")}
        </p>
        <div className="flex items-center gap-2">
          {area === "admin" ? (
            <Link
              href="/admin/notifications/sent"
              className="rounded-md border px-3 py-1.5 text-sm font-semibold hover:bg-secondary"
            >
              {t("Messages sent")}
            </Link>
          ) : null}
          <MarkAllRead disabled={unread === 0} />
        </div>
      </div>
      {list.length === 0 ? (
        <p className="rounded-2xl border bg-card p-6 text-center text-muted-foreground">
          {t("Nothing yet. Updates will show here.")}
        </p>
      ) : (
        <ul className="space-y-2">
          {list.map((raw) => {
            const n = { ...raw, ...translateNotice(lang, raw.title, raw.body) };
            return (
            <li
              key={n.id}
              className={`rounded-2xl border p-4 ${n.read_at ? "bg-card" : "border-primary bg-primary/10"}`}
            >
              <NoteLink
                id={n.id}
                unread={!n.read_at}
                href={notificationHref(area, n.entity_type, n.entity_id)}
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="font-semibold">{n.title}</p>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {when(n.created_at)}
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{n.body}</p>
              </NoteLink>
            </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
