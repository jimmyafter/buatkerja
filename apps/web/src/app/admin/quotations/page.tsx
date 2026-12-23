import Link from "next/link";
import { PageHeader } from "@/components/shell/app-shell";
import { QuotationList } from "@/components/quotations/quotation-list";
import { Unavailable } from "@/components/requests/request-list";
import { StatusFilter } from "@/components/shell/status-filter";
import { SearchBox } from "@/components/shell/search-box";
import { filterRows } from "@/lib/search";
import { getQuotationsRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; filter?: string }>;
}) {
  const { q, filter } = await searchParams;
  const res = await getQuotationsRepository().listAll();
  const found = res.ok ? filterRows(res.data, q) : [];
  const GROUPS: Record<string, (s: string) => boolean> = {
    draft: (s) => s === "draft",
    sent: (s) => s === "sent",
    approved: (s) => s === "approved",
    closed: (s) =>
      ["rejected", "expired", "withdrawn", "superseded"].includes(s),
  };
  const active = filter && GROUPS[filter] ? filter : "all";
  const inGroup = (k: string) => {
    const g = GROUPS[k];
    return g ? found.filter((r) => g(r.latestStatus)) : found;
  };
  const rows = inGroup(active);
  return (
    <>
      <PageHeader
        title="Quotations"
        subtitle="Draft, send and track quotations."
      />
      <p className="mb-3">
        <Link
          href="/admin/quotations/new-customer"
          className="inline-flex min-h-11 items-center rounded-full bg-accent px-5 font-semibold text-accent-foreground"
        >
          New quotation for a customer without an account
        </Link>
      </p>
      <SearchBox
        q={q}
        placeholder="Search by number, customer, title, amount..."
      />
      <StatusFilter
        basePath="/admin/quotations"
        q={q}
        active={active}
        chips={[
          { key: "all", label: "All", count: found.length },
          {
            key: "draft",
            label: "Drafts to finish",
            count: inGroup("draft").length,
            urgent: true,
          },
          {
            key: "sent",
            label: "Waiting for customer",
            count: inGroup("sent").length,
          },
          {
            key: "approved",
            label: "Approved",
            count: inGroup("approved").length,
          },
          {
            key: "closed",
            label: "Declined or closed",
            count: inGroup("closed").length,
          },
        ]}
      />
      {res.ok ? (
        <QuotationList
          rows={rows}
          href={(r) => `/admin/quotations/${r.requestId}`}
          showCustomer
        />
      ) : (
        <Unavailable message={res.error.message} />
      )}
    </>
  );
}
