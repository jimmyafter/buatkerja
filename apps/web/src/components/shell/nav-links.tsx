"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  FileText,
  Inbox,
  Menu,
  LayoutDashboard,
  MapPin,
  Phone,
  Receipt,
  Settings,
  Tag,
  Users,
  Wrench,
} from "lucide-react";
import { useState, type ComponentType } from "react";
import { cn } from "@/lib/utils";
import { isActive, type NavItem } from "@/lib/nav";
import { useT } from "@/lib/i18n/context";
import { CountBadge, useBadge } from "./nav-badges";

const icons: Record<
  string,
  ComponentType<{ className?: string; "aria-hidden"?: boolean }>
> = {
  layout: LayoutDashboard,
  inbox: Inbox,
  file: FileText,
  calendar: CalendarDays,
  receipt: Receipt,
  map: MapPin,
  phone: Phone,
  wrench: Wrench,
  users: Users,
  chart: BarChart3,
  clipboard: ClipboardList,
  settings: Settings,
  tag: Tag,
};

export function SideNav({
  items,
  roots,
}: {
  items: NavItem[];
  roots: string[];
}) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {items.map((it) => (
        <SideItem key={it.href} it={it} pathname={pathname} roots={roots} />
      ))}
    </nav>
  );
}

function SideItem({
  it,
  pathname,
  roots,
}: {
  it: NavItem;
  pathname: string;
  roots: string[];
}) {
  const { t } = useT();
  const count = useBadge(it.href);
  const Icon = icons[it.icon] ?? LayoutDashboard;
  const active = isActive(pathname, it.href, roots);
  return (
    <Link
      href={it.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center gap-3 rounded-xl px-3 text-base font-medium",
        active
          ? "border-l-4 border-primary bg-highlight font-semibold"
          : "border-l-4 border-transparent hover:bg-secondary",
      )}
    >
      <Icon className="size-5" aria-hidden />
      <span className="flex-1">{t(it.label)}</span>
      <CountBadge count={count} />
    </Link>
  );
}

/** Mobile bottom bar: the pinned items (or the first four), plus a "More" button that opens the rest. */
export function BottomNav({
  items,
  roots,
}: {
  items: NavItem[];
  roots: string[];
}) {
  const pathname = usePathname();
  const { t } = useT();
  const [more, setMore] = useState(false);
  const pinned = items.filter((i) => i.bottom);
  const main = items.length <= 5 ? items : pinned.length ? pinned.slice(0, 4) : items.slice(0, 4);
  const rest = items.filter((i) => !main.includes(i));
  const restActive = rest.some((i) => isActive(pathname, i.href, roots));
  return (
    <>
      {more && rest.length ? (
        <div className="fixed inset-0 z-30 lg:hidden" onClick={() => setMore(false)}>
          <div
            className="absolute inset-x-0 bottom-0 rounded-t-3xl border-t bg-card p-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] shadow-lg"
            onClick={(e) => {
              e.stopPropagation();
              if ((e.target as HTMLElement).closest("a")) setMore(false);
            }}
          >
            <nav aria-label="More" className="flex flex-col gap-1">
              {rest.map((it) => (
                <SideItem key={it.href} it={it} pathname={pathname} roots={roots} />
              ))}
            </nav>
          </div>
        </div>
      ) : null}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 flex border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {main.map((it) => (
          <BottomItem key={it.href} it={it} pathname={pathname} roots={roots} />
        ))}
        {rest.length ? (
          <button
            type="button"
            aria-expanded={more}
            onClick={() => setMore((m) => !m)}
            className={cn(
              "relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold",
              more || restActive ? "bg-accent text-accent-foreground" : "text-muted-foreground",
            )}
          >
            <Menu className="size-5" aria-hidden />
            {t("More")}
          </button>
        ) : null}
      </nav>
    </>
  );
}

function BottomItem({
  it,
  pathname,
  roots,
}: {
  it: NavItem;
  pathname: string;
  roots: string[];
}) {
  const { t } = useT();
  const count = useBadge(it.href);
  const Icon = icons[it.icon] ?? LayoutDashboard;
  const active = isActive(pathname, it.href, roots);
  return (
    <Link
      href={it.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold",
        active ? "bg-accent text-accent-foreground" : "text-muted-foreground",
      )}
    >
      <span className="relative">
        <Icon className="size-5" aria-hidden />
        <CountBadge
          count={count}
          className="absolute -top-2 left-3 h-4 min-w-4 px-1 text-[10px]"
        />
      </span>
      {t(it.label)}
    </Link>
  );
}
