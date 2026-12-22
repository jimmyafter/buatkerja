import Link from "next/link";
import { requestStatusValues, type RequestStatus } from "@buatkerja/db-types";
import { PageHeader } from "@/components/shell/app-shell";
import { RequestList, Unavailable } from "@/components/requests/request-list";
import { CountBadge } from "@/components/shell/nav-badges";
import { SearchBox } from "@/components/shell/search-box";
import { filterRows } from "@/lib/search";
import { getRequestsRepository } from "@/lib/repositories-server";
import { REQUEST_STATUS } from "@/lib/request-status";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
const FILTERS: RequestStatus[] = ["submitted", "under_review", "info_requested", "quoted"];

export default async function Inbox({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const { status, q } = await searchParams;
  const active = (requestStatusValues as readonly string[]).includes(status ?? "") ? (status as RequestStatus) : undefined;
  const res = await getRequestsRepository().listInbox();
  const found = res.ok ? filterRows(res.data, q) : [];
  const waiting = status === "waiting";
  const rows = waiting ? found.filter((r) => r.status === "info_requested" || r.status === "quoted") : active ? found.filter((r) => r.status === active) : found;
  const count = (s?: RequestStatus) => (s ? found.filter((r) => r.status === s).length : found.length);
  // Red = the office has to act. Grey = just a count (we are waiting on the customer, or it is the total).
  const NEEDS_ACTION: RequestStatus[] = ["submitted", "under_review"];
  const href = (s?: RequestStatus) => {
    const p = new URLSearchParams();
    if (s) p.set("status", s);
    if (q) p.set("q", q);
    const qs = p.toString();
    return qs ? `/admin/requests?${qs}` : "/admin/requests";
  };
  return (
    <>
      <PageHeader title="Requests" subtitle="Review new requests, ask for information, then prepare a quotation." />
      <SearchBox q={q} keep={{ status: active }} placeholder="Search by number, customer, title, address..." />
      <nav aria-label="Filter by status" className="mb-4 flex flex-wrap gap-2">
        {[undefined, ...FILTERS].map((s) => (
          <Link
            key={s ?? "all"}
            href={href(s)}
            aria-current={active === s ? "page" : undefined}
            className={cn("inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold", active === s ? "bg-primary text-primary-foreground" : "hover:bg-secondary")}
          >
            {s ? REQUEST_STATUS[s].label : "All"}
            {count(s) > 0 ? (
              s && NEEDS_ACTION.includes(s) ? (
                <CountBadge count={count(s)} className="ml-2" />
              ) : (
                <span className={cn("ml-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-bold", active === s ? "bg-primary-foreground/20" : "bg-secondary")}>{count(s)}</span>
              )
            ) : null}
          </Link>
        ))}
      </nav>
      {waiting ? (
        <p className="mb-3 text-sm text-muted-foreground">Showing requests waiting on the customer. <Link className="font-semibold underline" href="/admin/requests">Show all</Link></p>
      ) : null}
      {res.ok ? <RequestList rows={rows} hrefBase="/admin/requests" showCustomer /> : <Unavailable message={res.error.message} />}
    </>
  );
}
