import Link from "next/link";
import { CountBadge } from "@/components/shell/nav-badges";
import { cn } from "@/lib/utils";

export interface FilterChip {
  key: string;
  label: string;
  count: number;
  /** Red circle: the office has to act. Otherwise a plain grey count. */
  urgent?: boolean;
}

/** Filter buttons with counts. `key` "all" is the unfiltered view; the page reads `?filter=` and `?q=`. */
export function StatusFilter({
  chips,
  active,
  q,
  basePath,
  keep,
}: {
  chips: FilterChip[];
  active: string;
  q?: string;
  basePath: string;
  /** Extra query parameters to keep, such as the jobs view. */
  keep?: Record<string, string>;
}) {
  const href = (key: string) => {
    const p = new URLSearchParams(keep);
    if (key !== "all") p.set("filter", key);
    if (q) p.set("q", q);
    const qs = p.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
  return (
    <nav aria-label="Filter" className="mb-4 flex flex-wrap gap-2">
      {chips.map((c) => (
        <Link
          key={c.key}
          href={href(c.key)}
          aria-current={active === c.key ? "page" : undefined}
          className={cn(
            "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold",
            active === c.key
              ? "bg-primary text-primary-foreground"
              : "hover:bg-secondary",
          )}
        >
          {c.label}
          {c.count > 0 ? (
            c.urgent ? (
              <CountBadge count={c.count} className="ml-2" />
            ) : (
              <span
                className={cn(
                  "ml-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-bold",
                  active === c.key
                    ? "bg-primary-foreground/20"
                    : "bg-secondary",
                )}
              >
                {c.count}
              </span>
            )
          ) : null}
        </Link>
      ))}
    </nav>
  );
}
