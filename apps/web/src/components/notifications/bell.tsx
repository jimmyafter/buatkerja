import Link from "next/link";
import { Bell } from "lucide-react";

export function NotificationBell({
  area,
  unread,
}: {
  area: string;
  unread: number;
}) {
  return (
    <Link
      href={`/${area}/notifications`}
      className="relative inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-semibold hover:bg-secondary"
      aria-label={unread ? `Notifications, ${unread} new` : "Notifications"}
    >
      <Bell className="size-4" aria-hidden />
      <span className="hidden sm:inline">Notifications</span>
      {unread > 0 ? (
        <span className="rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground">
          {unread > 99 ? "99+" : unread}
        </span>
      ) : null}
    </Link>
  );
}
