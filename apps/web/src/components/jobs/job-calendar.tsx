import Link from "next/link";
import type { JobSummary } from "@buatkerja/data";
import {
  addDays,
  addMonths,
  dayNumber,
  monthGrid,
  monthLabel,
  myDateKey,
  weekDays,
} from "@/lib/calendar";
import { cn } from "@/lib/utils";

export type JobsView = "week" | "month" | "list";

const NEEDS_CHECK = ["pending_verification", "rework_required"];
const WEEKDAY = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Week strip or month grid with a dot per job. Everything is a link, so it works on the server with no scripting. */
export function JobCalendar({
  jobs,
  view,
  selected,
  today,
  q,
}: {
  jobs: JobSummary[];
  view: "week" | "month";
  selected: string;
  today: string;
  q?: string;
}) {
  const byDay = new Map<string, JobSummary[]>();
  for (const j of jobs) {
    if (j.status === "cancelled") continue;
    const k = myDateKey(j.start);
    byDay.set(k, [...(byDay.get(k) ?? []), j]);
  }
  const href = (v: JobsView, date?: string) => {
    const p = new URLSearchParams();
    if (v !== "week") p.set("view", v);
    if (date && v !== "list") p.set("date", date);
    if (q) p.set("q", q);
    const s = p.toString();
    return s ? `/admin/jobs?${s}` : "/admin/jobs";
  };
  const prev =
    view === "week" ? addDays(selected, -7) : addMonths(selected, -1);
  const next = view === "week" ? addDays(selected, 7) : addMonths(selected, 1);
  const jump = (d: string) =>
    d.slice(0, 7) === today.slice(0, 7) && view === "month" ? today : d;

  const Dots = ({ day, on }: { day: string; on: boolean }) => {
    const list = byDay.get(day) ?? [];
    const red = list.some((j) => NEEDS_CHECK.includes(j.status));
    return (
      <span
        className="flex h-2 items-center justify-center gap-1"
        aria-label={`${list.length} jobs`}
      >
        {list.slice(0, 3).map((_, i) => (
          <span
            key={i}
            className={cn(
              "size-[7px] rounded-full",
              red && i === 0
                ? "bg-destructive"
                : on
                  ? "bg-accent"
                  : "bg-foreground",
            )}
          />
        ))}
      </span>
    );
  };
  const Day = ({ day, tall }: { day: string; tall?: boolean }) => {
    const on = day === selected;
    const other = view === "month" && day.slice(0, 7) !== selected.slice(0, 7);
    return (
      <Link
        href={href(view, day)}
        aria-current={on ? "date" : undefined}
        className={cn(
          "flex flex-col items-center justify-center border text-center",
          tall ? "min-h-16 gap-1 rounded-xl py-2" : "gap-1 rounded-[28px] py-3",
          on
            ? "border-primary bg-primary text-primary-foreground"
            : "bg-card hover:bg-secondary",
          day === today && !on && "border-2 border-accent",
          other && !on && "text-muted-foreground",
        )}
      >
        {!tall ? (
          <span className="text-sm font-semibold opacity-85">
            {WEEKDAY[(new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7]}
          </span>
        ) : null}
        <span className="text-xl font-extrabold">{dayNumber(day)}</span>
        <Dots day={day} on={on} />
      </Link>
    );
  };

  const toggle = (v: JobsView, label: string) => (
    <Link
      key={v}
      href={href(v, selected)}
      aria-current={view === v ? "page" : undefined}
      className={cn(
        "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold",
        view === v
          ? "bg-primary text-primary-foreground"
          : "hover:bg-secondary",
      )}
    >
      {label}
    </Link>
  );

  return (
    <>
      <nav aria-label="Jobs view" className="mb-4 flex gap-2">
        {toggle("week", "Week")}
        {toggle("month", "Month")}
        {toggle("list", "List (all jobs)")}
      </nav>
      <section aria-label="Calendar" className="rounded-2xl border bg-card p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold">{monthLabel(selected)}</h2>
          <div className="flex items-center gap-2">
            <Link
              href={href(view, today)}
              className="inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-semibold hover:bg-secondary"
            >
              Today
            </Link>
            <Link
              href={href(view, jump(prev))}
              aria-label="Previous"
              className="inline-flex size-10 items-center justify-center rounded-full border text-xl font-extrabold hover:bg-secondary"
            >
              &lsaquo;
            </Link>
            <Link
              href={href(view, jump(next))}
              aria-label="Next"
              className="inline-flex size-10 items-center justify-center rounded-full border text-xl font-extrabold hover:bg-secondary"
            >
              &rsaquo;
            </Link>
          </div>
        </div>
        {view === "week" ? (
          <div className="grid grid-cols-7 gap-2 sm:gap-3">
            {weekDays(selected).map((d) => (
              <Day key={d} day={d} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {WEEKDAY.map((w) => (
              <div
                key={w}
                className="text-center text-sm font-semibold text-muted-foreground"
              >
                {w}
              </div>
            ))}
            {monthGrid(selected).map((d) => (
              <Day key={d} day={d} tall />
            ))}
          </div>
        )}
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
          <span>● a job that day</span>
          <span>
            <span className="text-destructive">●</span> needs checking or rework
          </span>
          <span>
            <span className="rounded-full border-2 border-accent px-1.5">
              today
            </span>
          </span>
        </p>
      </section>
    </>
  );
}
