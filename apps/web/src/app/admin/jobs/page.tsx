import { PageHeader } from "@/components/shell/app-shell";
import { JobList } from "@/components/jobs/lists";
import { SearchBox } from "@/components/shell/search-box";
import { StatusFilter } from "@/components/shell/status-filter";
import { Unavailable } from "@/components/requests/request-list";
import { filterRows } from "@/lib/search";
import { getJobsRepository, todayMY } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

/** The Malaysian calendar date (YYYY-MM-DD) of a timestamp. */
const myDate = (iso: string) =>
  new Date(new Date(iso).getTime() + 8 * 3_600_000).toISOString().slice(0, 10);

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; filter?: string }>;
}) {
  const { q, filter } = await searchParams;
  const res = await getJobsRepository().listJobs();
  const today = todayMY();
  const found = res.ok ? filterRows(res.data, q) : [];
  type Job = (typeof found)[number];
  const GROUPS: Record<string, (j: Job) => boolean> = {
    today: (j) => j.status !== "cancelled" && myDate(j.start) === today,
    verify: (j) => j.status === "pending_verification",
    rework: (j) => j.status === "rework_required",
    active: (j) => ["scheduled", "en_route", "arrived", "in_progress"].includes(j.status),
    done: (j) => j.status === "verified",
    cancelled: (j) => j.status === "cancelled",
  };
  const active = filter && GROUPS[filter] ? filter : "all";
  const inGroup = (k: string) => {
    const g = GROUPS[k];
    return g ? found.filter(g) : found;
  };
  return (
    <>
      <PageHeader title="Jobs" subtitle="Progress and verification." />
      <SearchBox q={q} placeholder="Search by number, customer, address, worker..." />
      <StatusFilter
        basePath="/admin/jobs"
        q={q}
        active={active}
        chips={[
          { key: "all", label: "All", count: found.length },
          { key: "today", label: "Today", count: inGroup("today").length },
          { key: "verify", label: "Pending verification", count: inGroup("verify").length, urgent: true },
          { key: "rework", label: "Rework", count: inGroup("rework").length, urgent: true },
          { key: "active", label: "Scheduled or in progress", count: inGroup("active").length },
          { key: "done", label: "Verified", count: inGroup("done").length },
          { key: "cancelled", label: "Cancelled", count: inGroup("cancelled").length },
        ]}
      />
      {res.ok ? <JobList rows={inGroup(active)} href={(j) => `/admin/jobs/${j.id}`} /> : <Unavailable message={res.error.message} />}
    </>
  );
}
