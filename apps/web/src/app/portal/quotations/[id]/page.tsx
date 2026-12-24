import { canRespond } from "@buatkerja/data";
import { PageHeader } from "@/components/shell/app-shell";
import { RespondPanel } from "@/components/quotations/respond-panel";
import { VersionView } from "@/components/quotations/version-view";
import { Unavailable } from "@/components/requests/request-list";
import { PayAccordion } from "@/components/billing/pay-accordion";
import { JobInvoices } from "@/components/billing/job-invoices";
import { getT } from "@/lib/i18n/server";
import {
  getBillingRepository,
  getQuotationsRepository,
  todayMY,
} from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { t } = await getT();
  const res = await getQuotationsRepository().getMine(id);
  if (!res.ok)
    return (
      <>
        <PageHeader title={t("Quotation")} />
        <Unavailable message={res.error.message} />
      </>
    );
  const invs = await getBillingRepository().listMyInvoices();
  const unpaidDeposit = invs.ok
    ? invs.data.find(
        (i) =>
          i.requestId === res.data.requestId &&
          i.kind === "deposit" &&
          (i.status === "issued" || i.status === "partially_paid"),
      )
    : undefined;
  const versions = [...res.data.versions].reverse();
  const open = versions.find((v) => canRespond(v, todayMY()));
  return (
    <>
      <PageHeader title={t("Quotation {no}", { no: res.data.quoteNo })} />
      <JobInvoices
        requestId={res.data.requestId}
        title={t("Invoices for this job")}
      />
      {open && open.versionNo > 1 ? (
        <p className="mt-4 rounded-md bg-highlight p-3 font-semibold">
          {t("We updated your quotation. Please review the revised version below and give your answer.")}
        </p>
      ) : null}
      {versions.map((v) => (
        <VersionView
          key={v.id}
          v={v}
          footer={
            open && v.id === open.id ? (
              <RespondPanel versionId={v.id} />
            ) : v.status === "approved" && unpaidDeposit ? (
              <PayAccordion invoice={unpaidDeposit} />
            ) : undefined
          }
        />
      ))}
    </>
  );
}
