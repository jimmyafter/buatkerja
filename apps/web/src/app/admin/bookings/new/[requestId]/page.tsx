import { PageHeader } from "@/components/shell/app-shell";
import { BookingForm } from "@/components/jobs/booking-form";
import { Unavailable } from "@/components/requests/request-list";
import { Card } from "@/components/ui/card";
import { ContactButtons } from "@/components/ui/contact-buttons";
import { getJobsRepository, getRequestsRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page({
  params,
}: {
  params: Promise<{ requestId: string }>;
}) {
  const { requestId } = await params;
  const [res, req] = await Promise.all([getJobsRepository().listAssignableWorkers(), getRequestsRepository().getRequest(requestId)]);
  return (
    <>
      <PageHeader
        title="Schedule a booking"
        subtitle="This creates the job that Pros will see."
      />
      {req.ok ? (
        <Card className="mb-4">
          <p className="text-sm text-muted-foreground">{req.data.requestNo} · {req.data.customerName}</p>
          <p className="font-semibold">{req.data.title}</p>
          <p className="text-sm text-muted-foreground">{req.data.propertyLabel} · {req.data.address}</p>
          <p className="mt-2 text-sm font-semibold">Check the day and time with the customer first</p>
          <ContactButtons phone={req.data.customerPhone ?? req.data.contactPhone} className="mt-1" />
        </Card>
      ) : null}
      {res.ok ? (
        <BookingForm requestId={requestId} workers={res.data} />
      ) : (
        <Unavailable message={res.error.message} />
      )}
    </>
  );
}
