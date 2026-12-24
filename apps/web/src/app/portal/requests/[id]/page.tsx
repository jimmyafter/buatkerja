import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/shell/app-shell";
import { RequestDetailView } from "@/components/requests/request-detail";
import { CancelPanel } from "@/components/requests/cancel-panel";
import { Unavailable } from "@/components/requests/request-list";
import { JobInvoices } from "@/components/billing/job-invoices";
import { getT } from "@/lib/i18n/server";
import { getRequestsRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Detail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { t } = await getT();
  const res = await getRequestsRepository().getRequest(id);
  return res.ok ? (
    <>
      {res.data.status === "quoted" ? (
        <Card className="mb-4 flex flex-wrap items-center justify-between gap-4 border-transparent bg-highlight">
          <div>
            <p className="text-lg font-bold">{t("Your quotation is ready")}</p>
            <p className="text-sm">
              {t("Please review and approve it so we can book a visit.")}
            </p>
          </div>
          <Link
            href="/portal/quotations"
            className={cn(
              buttonVariants({ variant: "default" }),
              "rounded-full",
            )}
          >
            {t("Review and approve")}
          </Link>
        </Card>
      ) : null}
      <JobInvoices requestId={res.data.id} title={t("Invoices for this job")} />
      <RequestDetailView r={res.data} />
      <CancelPanel id={res.data.id} status={res.data.status} />
    </>
  ) : (
    <>
      <PageHeader title={t("Request")} />
      <Unavailable message={res.error.message} />
    </>
  );
}
