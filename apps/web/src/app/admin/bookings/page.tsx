import Link from "next/link";
import { PageHeader } from "@/components/shell/app-shell";
import { BookingList } from "@/components/jobs/lists";
import { Card } from "@/components/ui/card";
import { ContactButtons } from "@/components/ui/contact-buttons";
import { Unavailable } from "@/components/requests/request-list";
import { StatusFilter } from "@/components/shell/status-filter";
import { SearchBox } from "@/components/shell/search-box";
import { filterRows } from "@/lib/search";
import { getJobsRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; filter?: string }>;
}) {
  const { q, filter } = await searchParams;
  const repo = getJobsRepository();
  const [ready, bookings] = await Promise.all([
    repo.listReadyToBook(),
    repo.listBookings(),
  ]);
  if (!ready.ok)
    return (
      <>
        <PageHeader title="Bookings" />
        <Unavailable message={ready.error.message} />
      </>
    );
  const readyRows = filterRows(ready.data, q);
  const bookedAll = bookings.ok ? filterRows(bookings.data, q) : [];
  const GROUPS: Record<string, string> = {
    upcoming: "confirmed",
    completed: "completed",
    cancelled: "cancelled",
  };
  const active =
    filter === "ready" || (filter && GROUPS[filter]) ? filter : "all";
  const bookedCount = (k: string) =>
    bookedAll.filter((b) => b.status === GROUPS[k]).length;
  const booked = GROUPS[active]
    ? bookedAll.filter((b) => b.status === GROUPS[active])
    : bookedAll;
  return (
    <>
      <PageHeader
        title="Bookings"
        subtitle="Schedule approved work and assign Pros."
      />
      <SearchBox
        q={q}
        placeholder="Search by number, customer, address, Pro..."
      />
      <StatusFilter
        basePath="/admin/bookings"
        q={q}
        active={active}
        chips={[
          {
            key: "all",
            label: "All",
            count: readyRows.length + bookedAll.length,
          },
          {
            key: "ready",
            label: "Ready to book",
            count: readyRows.length,
            urgent: true,
          },
          {
            key: "upcoming",
            label: "Upcoming",
            count: bookedCount("upcoming"),
          },
          {
            key: "completed",
            label: "Completed",
            count: bookedCount("completed"),
          },
          {
            key: "cancelled",
            label: "Cancelled",
            count: bookedCount("cancelled"),
          },
        ]}
      />
      {active === "all" || active === "ready" ? (
        <>
          <h2 className="mb-2 font-semibold">Ready to book</h2>
          {readyRows.length === 0 ? (
            <Card>
              <p className="font-semibold">
                {q
                  ? "Nothing matches your search."
                  : "No approved requests waiting."}
              </p>
            </Card>
          ) : (
            <ul className="space-y-3">
              {readyRows.map((r) => (
                <li key={r.requestId}>
                  <div className="relative flex min-h-16 flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4 hover:bg-secondary">
                    <span className="min-w-0">
                      <span className="block text-sm text-muted-foreground">
                        {r.requestNo} · {r.customerName}
                      </span>
                      <Link
                        href={`/admin/bookings/new/${r.requestId}`}
                        className="block truncate text-base font-semibold after:absolute after:inset-0 after:content-['']"
                      >
                        {r.title}
                      </Link>
                      <span className="block text-sm text-muted-foreground">
                        {r.propertyLabel} · {r.address}
                      </span>
                      <ContactButtons phone={r.customerPhone} className="relative z-10 mt-2" />
                    </span>
                    <span className="font-semibold">Schedule</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}
      {active !== "ready" ? (
        <>
          <h2 className="mb-2 mt-6 font-semibold">Booked</h2>
          {bookings.ok ? (
            <BookingList
              rows={booked}
              href={(b) => `/admin/bookings/${b.id}`}
              showCustomer
            />
          ) : (
            <Unavailable message={bookings.error.message} />
          )}
        </>
      ) : null}
    </>
  );
}
