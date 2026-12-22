import { PageHeader } from "@/components/shell/app-shell";
import { InvoiceList } from "@/components/billing/invoice-list";
import { ReadyToInvoiceList } from "@/components/billing/ready-list";
import { Unavailable } from "@/components/requests/request-list";
import { StatusFilter } from "@/components/shell/status-filter";
import { isOverdue } from "@buatkerja/data";
import { SearchBox } from "@/components/shell/search-box";
import { filterRows } from "@/lib/search";
import { getBillingRepository, todayMY } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; filter?: string }>;
}) {
  const { q, filter } = await searchParams;
  const repo = getBillingRepository();
  const [ready, invoices] = await Promise.all([
    repo.listReadyToInvoice(),
    repo.listInvoices(),
  ]);
  if (!invoices.ok)
    return (
      <>
        <PageHeader title="Invoices" />
        <Unavailable message={invoices.error.message} />
      </>
    );
  const today = todayMY();
  const found = filterRows(invoices.data, q);
  const GROUPS: Record<string, (i: (typeof found)[number]) => boolean> = {
    draft: (i) => i.status === "draft",
    overdue: (i) => isOverdue(i, today),
    unpaid: (i) => i.status === "issued" || i.status === "partially_paid",
    paid: (i) => i.status === "paid",
    void: (i) => i.status === "void",
  };
  const active = filter && GROUPS[filter] ? filter : "all";
  const inGroup = (k: string) => {
    const g = GROUPS[k];
    return g ? found.filter(g) : found;
  };
  const rows = inGroup(active);
  return (
    <>
      <PageHeader
        title="Invoices"
        subtitle="Raise invoices for verified jobs and record payments."
      />
      <SearchBox
        q={q}
        placeholder="Search by invoice number, customer, job, amount..."
      />
      <StatusFilter
        basePath="/admin/invoices"
        q={q}
        active={active}
        chips={[
          { key: "all", label: "All", count: found.length },
          {
            key: "draft",
            label: "Drafts to issue",
            count: inGroup("draft").length,
            urgent: true,
          },
          {
            key: "overdue",
            label: "Overdue",
            count: inGroup("overdue").length,
            urgent: true,
          },
          {
            key: "unpaid",
            label: "Waiting for payment",
            count: inGroup("unpaid").length,
          },
          { key: "paid", label: "Paid", count: inGroup("paid").length },
          { key: "void", label: "Void", count: inGroup("void").length },
        ]}
      />
      {active === "all" && ready.ok && filterRows(ready.data, q).length ? (
        <>
          <h2 className="mb-2 font-semibold">Ready to invoice</h2>
          <ReadyToInvoiceList rows={filterRows(ready.data, q)} />
        </>
      ) : null}
      <h2 className="mb-2 mt-6 font-semibold">All invoices</h2>
      <InvoiceList
        rows={rows}
        href={(i) => `/admin/invoices/${i.id}`}
        showCustomer
      />
    </>
  );
}
