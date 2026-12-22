"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";

export type Badges = Record<string, number>;
const BadgesContext = createContext<Badges>({});

/** Keeps the menu counts fresh: refreshed after every page change and once a minute while the page is open. */
export function BadgesProvider({
  initial,
  children,
}: {
  initial: Badges;
  children: ReactNode;
}) {
  const [badges, setBadges] = useState<Badges>(initial);
  const pathname = usePathname();

  useEffect(() => {
    let cancelled = false;
    async function refresh() {
      const { data, error } = await createBrowserSupabase().rpc("nav_badges");
      if (!cancelled && !error && data && typeof data === "object")
        setBadges(data as Badges);
    }
    void refresh();
    const timer = setInterval(refresh, 60_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [pathname]);

  return (
    <BadgesContext.Provider value={badges}>{children}</BadgesContext.Provider>
  );
}

export function useBadge(href: string): number {
  return useContext(BadgesContext)[href] ?? 0;
}

/** Small red circle with a count, shown at the end of a menu item when something needs attention. */
export function CountBadge({
  count,
  className,
}: {
  count: number;
  className?: string;
}) {
  if (count <= 0) return null;
  const text = count > 99 ? "99+" : String(count);
  return (
    <span
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 text-xs leading-none font-bold text-white",
        className,
      )}
      aria-label={`${count} need${count === 1 ? "s" : ""} attention`}
    >
      {text}
    </span>
  );
}
