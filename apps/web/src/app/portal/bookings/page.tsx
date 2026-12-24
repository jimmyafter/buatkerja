import { PageHeader } from "@/components/shell/app-shell";
import { formatMyDateTime } from "@buatkerja/data";
import { JobInvoices } from "@/components/billing/job-invoices";
import { BookingList } from "@/components/jobs/lists";
import { Unavailable } from "@/components/requests/request-list";
import { Card } from "@/components/ui/card";
import { summarisePortal } from "@/lib/portal-summary";
import { getT } from "@/lib/i18n/server";
import { getJobsRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page() {
  const { t } = await getT();
  const res = await getJobsRepository().listMyBookings();
  const next = res.ok ? summarisePortal([], [], res.data).nextBooking : null;
  return (
    <>
      <PageHeader title={t("Bookings")} subtitle={t("Your scheduled visits.")} />
      {res.ok && next ? (
        <Card className="mb-6 border-transparent bg-accent text-accent-foreground">
          <p className="text-sm font-medium">{t("Next visit")}</p>
          <p className="mt-1 text-2xl font-bold leading-tight">
            {formatMyDateTime(next.start)}
          </p>
          <p className="mt-1">{next.title}</p>
        </Card>
      ) : null}
      <JobInvoices title={t("Waiting for your payment")} />
      {res.ok ? (
        <BookingList rows={res.data} />
      ) : (
        <Unavailable message={res.error.message} />
      )}
    </>
  );
}
