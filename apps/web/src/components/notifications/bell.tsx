import Link from "next/link";
import { Bell } from "lucide-react";
import { getT } from "@/lib/i18n/server";

export async function NotificationBell({
  area,
  unread,
}: {
  area: string;
  unread: number;
}) {
  const { t } = await getT();
  return (
    <Link
      href={`/${area}/notifications`}
      className="relative inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-semibold hover:bg-secondary"
      aria-label={unread ? t("Notifications, {n} new", { n: unread }) : t("Notifications")}
    >
      <Bell className="size-4" aria-hidden />
      <span className="hidden sm:inline">{t("Notifications")}</span>
      {unread > 0 ? (
        <span className="rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground">
          {unread > 99 ? "99+" : unread}
        </span>
      ) : null}
    </Link>
  );
}
