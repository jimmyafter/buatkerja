import { PageHeader } from "@/components/shell/app-shell";
import { JobList } from "@/components/jobs/lists";
import { SearchBox } from "@/components/shell/search-box";
import { StatusFilter } from "@/components/shell/status-filter";
import { Unavailable } from "@/components/requests/request-list";
import { JobCalendar } from "@/components/jobs/job-calendar";
import { dayLabel, isDateKey, myDateKey } from "@/lib/calendar";
import { filterRows } from "@/lib/search";
import { getJobsRepository, todayMY } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

/** The Malaysian calendar date (YYYY-MM-DD) of a timestamp. */
const myDate = (iso: string) =>
  new Date(new Date(iso).getTime() + 8 * 3_600_000).toISOString().slice(0, 10);

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    filter?: string;
    view?: string;
    date?: string;
  }>;
}) {
  const { q, filter, view: v, date } = await searchParams;
  const view = v === "month" || v === "list" ? v : filter ? "list" : "week";
  const res = await getJobsRepository().listJobs();
  const today = todayMY();
  const found = res.ok ? filterRows(res.data, q) : [];
  type Job = (typeof found)[number];
  const GROUPS: Record<string, (j: Job) => boolean> = {
    today: (j) => j.status !== "cancelled" && myDate(j.start) === today,
    verify: (j) => j.status === "pending_verification",
    rework: (j) => j.status === "rework_required",
    active: (j) =>
      ["scheduled", "en_route", "arrived", "in_progress"].includes(j.status),
    done: (j) => j.status === "verified",
    cancelled: (j) => j.status === "cancelled",
  };
  const active = filter && GROUPS[filter] ? filter : "all";
  const inGroup = (k: string) => {
    const g = GROUPS[k];
    return g ? found.filter(g) : found;
  };
  const selected = isDateKey(date) ? date : today;
  const dayJobs = found
    .filter((j) => j.status !== "cancelled" && myDateKey(j.start) === selected)
    .sort((a, b) => a.start.localeCompare(b.start));
  return (
    <>
      <PageHeader title="Jobs" subtitle="Progress and verification." />
      <SearchBox
        q={q}
        keep={{ view: view === "list" ? undefined : view }}
        placeholder="Search by number, customer, address, worker..."
      />
      {view !== "list" ? (
        <>
          <JobCalendar
            jobs={found}
            view={view}
            selected={selected}
            today={today}
            q={q}
          />
          <h2 className="mb-3 mt-6 text-lg font-semibold">
            {dayLabel(selected)} · {dayJobs.length}{" "}
            {dayJobs.length === 1 ? "job" : "jobs"}
          </h2>
          {res.ok ? (
            dayJobs.length ? (
              <JobList rows={dayJobs} href={(j) => `/admin/jobs/${j.id}`} />
            ) : (
              <p className="rounded-2xl border bg-card p-5 text-muted-foreground">
                No jobs on this day.
              </p>
            )
          ) : (
            <Unavailable message={res.error.message} />
          )}
        </>
      ) : (
        <>
          <StatusFilter
            basePath="/admin/jobs"
            keep={{ view: "list" }}
            q={q}
            active={active}
            chips={[
              { key: "all", label: "All", count: found.length },
              { key: "today", label: "Today", count: inGroup("today").length },
              {
                key: "verify",
                label: "Pending verification",
                count: inGroup("verify").length,
                urgent: true,
              },
              {
                key: "rework",
                label: "Rework",
                count: inGroup("rework").length,
                urgent: true,
              },
              {
                key: "active",
                label: "Scheduled or in progress",
                count: inGroup("active").length,
              },
              { key: "done", label: "Verified", count: inGroup("done").length },
              {
                key: "cancelled",
                label: "Cancelled",
                count: inGroup("cancelled").length,
              },
            ]}
          />
          {res.ok ? (
            <JobList
              rows={inGroup(active)}
              href={(j) => `/admin/jobs/${j.id}`}
            />
          ) : (
            <Unavailable message={res.error.message} />
          )}
        </>
      )}
    </>
  );
}
