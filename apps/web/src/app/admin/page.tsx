import Link from "next/link";
import { Card, StatCard } from "@/components/ui/card";
import { PageHeader } from "@/components/shell/app-shell";
import { RequestList, Unavailable } from "@/components/requests/request-list";
import {
  getJobsRepository,
  getRequestsRepository,
  todayMY,
} from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

/** The Malaysian calendar date (YYYY-MM-DD) of a timestamp. */
const myDate = (iso: string) =>
  new Date(new Date(iso).getTime() + 8 * 3_600_000).toISOString().slice(0, 10);

export default async function AdminHome() {
  const [inbox, jobs] = await Promise.all([
    getRequestsRepository().listInbox(),
    getJobsRepository().listJobs(),
  ]);
  const today = todayMY();
  const count = <T,>(r: { ok: boolean; data?: T[] }, f: (x: T) => boolean) =>
    r.ok && r.data ? String(r.data.filter(f).length) : "—";
  const fresh = inbox.ok ? inbox.data.filter((r) => r.status === "submitted") : [];
  const hint = (ok: boolean, text: string) => (ok ? text : "Could not load");

  return (
    <>
      <PageHeader title="Operations" subtitle="Today at a glance." />
      <section aria-label="Summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard tone="yellow" label="New requests" href="/admin/requests?status=submitted" value={count(inbox, (r) => r.status === "submitted")} hint={hint(inbox.ok, "Waiting for your review")} />
        <StatCard tone="tint" label="Awaiting customer reply" href="/admin/requests?status=waiting" value={count(inbox, (r) => r.status === "info_requested" || r.status === "quoted")} hint={hint(inbox.ok, "We asked a question or sent a quotation")} />
        <StatCard tone="ink" label="Jobs today" href="/admin/jobs?filter=today" value={count(jobs, (j) => j.status !== "cancelled" && myDate(j.start) === today)} hint={hint(jobs.ok, "Scheduled for today")} />
        <StatCard label="Pending verification" href="/admin/jobs?filter=verify" value={count(jobs, (j) => j.status === "pending_verification")} hint={hint(jobs.ok, "Finished jobs to check")} />
      </section>
      <section aria-labelledby="inbox" className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="inbox" className="text-lg font-semibold">Request inbox</h2>
          <Link href="/admin/requests" className="text-sm font-semibold underline">View all</Link>
        </div>
        {!inbox.ok ? (
          <Unavailable message={inbox.error.message} />
        ) : fresh.length === 0 ? (
          <Card><p className="text-muted-foreground">No new requests. You are all caught up.</p></Card>
        ) : (
          <RequestList rows={fresh.slice(0, 5)} hrefBase="/admin/requests" showCustomer />
        )}
      </section>
    </>
  );
}
