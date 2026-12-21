import { isReportPeriod, type ReportPeriod } from "@buatkerja/data";
import { PageHeader } from "@/components/shell/app-shell";
import { PeriodTabs, ReportView } from "@/components/reports/report-view";
import { Unavailable } from "@/components/requests/request-list";
import { getReportsRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const { period: raw } = await searchParams;
  const period: ReportPeriod = isReportPeriod(raw) ? raw : "month";
  const res = await getReportsRepository().get(period);
  return (
    <>
      <PageHeader title="Reports" subtitle="How the business is doing." />
      <div className="mb-5"><PeriodTabs current={period} /></div>
      {res.ok ? <ReportView r={res.data} /> : <Unavailable message={res.error.message} />}
    </>
  );
}
