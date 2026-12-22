"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  FileText,
  Inbox,
  LayoutDashboard,
  MapPin,
  Phone,
  Receipt,
  Settings,
  Users,
  Wrench,
} from "lucide-react";
import type { ComponentType } from "react";
import { cn } from "@/lib/utils";
import { isActive, type NavItem } from "@/lib/nav";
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
      <span className="flex-1">{it.label}</span>
      <CountBadge count={count} />
    </Link>
  );
}

/** Mobile bottom bar shows the first five items; the rest stay reachable from the sidebar drawer on larger screens. */
export function BottomNav({
  items,
  roots,
}: {
  items: NavItem[];
  roots: string[];
}) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 flex border-t bg-background pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {items.slice(0, 5).map((it) => (
        <BottomItem key={it.href} it={it} pathname={pathname} roots={roots} />
      ))}
    </nav>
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
      {it.label}
    </Link>
  );
}
