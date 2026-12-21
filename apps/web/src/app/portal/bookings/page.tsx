import { PageHeader } from "@/components/shell/app-shell";
import { BookingList } from "@/components/jobs/lists";
import { Unavailable } from "@/components/requests/request-list";
import { getJobsRepository } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export default async function Page() {
  const res = await getJobsRepository().listMyBookings();
  return (
    <>
      <PageHeader title="Bookings" subtitle="Your scheduled visits." />
      {res.ok ? <BookingList rows={res.data} /> : <Unavailable message={res.error.message} />}
    </>
  );
}
