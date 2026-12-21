import { isReportPeriod, reportToCsv } from "@buatkerja/data";
import { getReportsRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("period");
  const period = isReportPeriod(raw) ? raw : "month";
  const res = await getReportsRepository().get(period);
  if (!res.ok) return new Response(res.error.message, { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } });
  return new Response(reportToCsv(res.data), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="report-${res.data.from}-to-${res.data.to}.csv"` },
  });
}
