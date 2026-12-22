import { PageHeader } from "@/components/shell/app-shell";
import { BookingForm } from "@/components/jobs/booking-form";
import { Unavailable } from "@/components/requests/request-list";
import { getJobsRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page({
  params,
}: {
  params: Promise<{ requestId: string }>;
}) {
  const { requestId } = await params;
  const res = await getJobsRepository().listAssignableWorkers();
  return (
    <>
      <PageHeader
        title="Schedule a booking"
        subtitle="This creates the job that workers will see."
      />
      {res.ok ? (
        <BookingForm requestId={requestId} workers={res.data} />
      ) : (
        <Unavailable message={res.error.message} />
      )}
    </>
  );
}
