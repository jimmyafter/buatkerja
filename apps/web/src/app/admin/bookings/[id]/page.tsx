import Link from "next/link";
import { formatMyDateTime } from "@buatkerja/data";
import { PageHeader } from "@/components/shell/app-shell";
import { BookingCancelPanel } from "@/components/jobs/booking-cancel-panel";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { Unavailable } from "@/components/requests/request-list";
import { BOOKING_STATUS } from "@/lib/job-status";
import { getJobsRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const repo = getJobsRepository();
  const res = await repo.getBooking(id);
  if (!res.ok) return (<><PageHeader title="Booking" /><Unavailable message={res.error.message} /></>);
  const b = res.data;
  const job = b.jobId ? await repo.getJob(b.jobId) : null;
  return (
    <>
      <PageHeader title={b.title} subtitle={b.bookingNo} />
      <div className="mb-4"><StatusBadge tone={BOOKING_STATUS[b.status].tone}>{BOOKING_STATUS[b.status].label}</StatusBadge></div>
      <Card>
        <p>{b.customerName} · {b.requestNo}</p>
        <p className="mt-1 font-medium">{formatMyDateTime(b.start)} to {formatMyDateTime(b.end)}</p>
        {b.jobId ? <p className="mt-3"><Link className="underline" href={`/admin/jobs/${b.jobId}`}>Open the job and assign workers</Link></p> : null}
      </Card>
      <BookingCancelPanel bookingId={b.id} status={b.status} jobStatus={job?.ok ? job.data.status : null} />
    </>
  );
}
