import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/shell/app-shell";
import { RequestDetailView } from "@/components/requests/request-detail";
import { CancelPanel } from "@/components/requests/cancel-panel";
import { Unavailable } from "@/components/requests/request-list";
import { JobInvoices } from "@/components/billing/job-invoices";
import { getRequestsRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Detail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const res = await getRequestsRepository().getRequest(id);
  return res.ok ? (
    <>
      {res.data.status === "quoted" ? (
        <Card className="mb-4 flex flex-wrap items-center justify-between gap-4 border-transparent bg-highlight">
          <div>
            <p className="text-lg font-bold">Your quotation is ready</p>
            <p className="text-sm">
              Please review and approve it so we can book a visit.
            </p>
          </div>
          <Link
            href="/portal/quotations"
            className={cn(
              buttonVariants({ variant: "default" }),
              "rounded-full",
            )}
          >
            Review and approve
          </Link>
        </Card>
      ) : null}
      <JobInvoices requestId={res.data.id} title="Invoices for this job" />
      <RequestDetailView r={res.data} />
      <CancelPanel id={res.data.id} status={res.data.status} />
    </>
  ) : (
    <>
      <PageHeader title="Request" />
      <Unavailable message={res.error.message} />
    </>
  );
}
