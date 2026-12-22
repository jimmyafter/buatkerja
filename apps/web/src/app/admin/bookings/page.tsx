import Link from "next/link";
import { PageHeader } from "@/components/shell/app-shell";
import { BookingList } from "@/components/jobs/lists";
import { Card } from "@/components/ui/card";
import { Unavailable } from "@/components/requests/request-list";
import { SearchBox } from "@/components/shell/search-box";
import { filterRows } from "@/lib/search";
import { getJobsRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const repo = getJobsRepository();
  const [ready, bookings] = await Promise.all([repo.listReadyToBook(), repo.listBookings()]);
  if (!ready.ok) return (<><PageHeader title="Bookings" /><Unavailable message={ready.error.message} /></>);
  return (
    <>
      <PageHeader title="Bookings" subtitle="Schedule approved work and assign workers." />
      <SearchBox q={q} placeholder="Search by number, customer, address, worker..." />
      <h2 className="mb-2 font-semibold">Ready to book</h2>
      {filterRows(ready.data, q).length === 0 ? <Card><p className="font-semibold">{q ? "Nothing matches your search." : "No approved requests waiting."}</p></Card> : (
        <ul className="space-y-3">
          {filterRows(ready.data, q).map((r) => (
            <li key={r.requestId}>
              <Link href={`/admin/bookings/new/${r.requestId}`} className="flex min-h-16 flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4 hover:bg-secondary">
                <span className="min-w-0">
                  <span className="block text-sm text-muted-foreground">{r.requestNo} · {r.customerName}</span>
                  <span className="block truncate text-base font-semibold">{r.title}</span>
                  <span className="block text-sm text-muted-foreground">{r.propertyLabel} · {r.address}</span>
                </span>
                <span className="font-semibold">Schedule</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <h2 className="mb-2 mt-6 font-semibold">Booked</h2>
      {bookings.ok ? <BookingList rows={filterRows(bookings.data, q)} href={(b) => `/admin/bookings/${b.id}`} showCustomer /> : <Unavailable message={bookings.error.message} />}
    </>
  );
}
