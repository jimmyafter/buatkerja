import Link from "next/link";
import { requestStatusValues, type RequestStatus } from "@buatkerja/db-types";
import { PageHeader } from "@/components/shell/app-shell";
import { RequestList, Unavailable } from "@/components/requests/request-list";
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
  const res = await getRequestsRepository().listInbox(active ? { status: active } : undefined);
  return (
    <>
      <PageHeader title="Requests" subtitle="Review new requests, ask for information, then prepare a quotation." />
      <SearchBox q={q} keep={{ status: active }} placeholder="Search by number, customer, title, address..." />
      <nav aria-label="Filter by status" className="mb-4 flex flex-wrap gap-2">
        {[undefined, ...FILTERS].map((s) => (
          <Link
            key={s ?? "all"}
            href={s ? `/admin/requests?status=${s}` : "/admin/requests"}
            aria-current={active === s ? "page" : undefined}
            className={cn("inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold", active === s ? "bg-primary text-primary-foreground" : "hover:bg-secondary")}
          >
            {s ? REQUEST_STATUS[s].label : "All"}
          </Link>
        ))}
      </nav>
      {res.ok ? <RequestList rows={filterRows(res.data, q)} hrefBase="/admin/requests" showCustomer /> : <Unavailable message={res.error.message} />}
    </>
  );
}
