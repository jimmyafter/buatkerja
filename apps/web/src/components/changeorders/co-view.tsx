import { CO_STATUS_LABEL, formatRM, type ChangeOrderDetail } from "@buatkerja/data";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { CO_TONE } from "@/lib/co-status";
import { getT } from "@/lib/i18n/server";

export async function ChangeOrderView({ co }: { co: ChangeOrderDetail }) {
  const { t } = await getT();
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm text-muted-foreground">{co.coNo} · {co.jobNo}</p>
          <h2 className="text-lg font-semibold">{co.title}</h2>
        </div>
        <StatusBadge tone={CO_TONE[co.status]}>{CO_STATUS_LABEL[co.status]}</StatusBadge>
      </div>
      {co.description ? <p className="mt-3 whitespace-pre-wrap">{co.description}</p> : null}
      {co.items.length > 0 ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[34rem] text-left text-sm">
            <thead>
              <tr className="border-b text-muted-foreground">
                <th className="py-2 pr-2 font-semibold">{t("Item")}</th><th className="px-2 font-semibold">{t("Qty")}</th>
                <th className="px-2 text-right font-semibold">{t("Price")}</th><th className="px-2 text-right font-semibold">{t("Tax")}</th><th className="pl-2 text-right font-semibold">{t("Line total")}</th>
              </tr>
            </thead>
            <tbody>
              {co.items.map((i, n) => (
                <tr key={n} className="border-b last:border-0">
                  <td className="py-2 pr-2">{i.description}</td>
                  <td className="px-2">{i.quantity} {i.unit}</td>
                  <td className="px-2 text-right">{formatRM(i.unit_price)}</td>
                  <td className="px-2 text-right">{i.tax_rate}%</td>
                  <td className="pl-2 text-right">{formatRM(i.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="mt-3 text-sm text-muted-foreground">{t("No price lines yet.")}</p>}
      <dl className="mt-4 ml-auto max-w-xs space-y-1">
        <div className="flex justify-between"><dt>{t("Subtotal")}</dt><dd>{formatRM(co.subtotal)}</dd></div>
        <div className="flex justify-between"><dt>{t("Tax")}</dt><dd>{formatRM(co.taxAmount)}</dd></div>
        <div className="flex justify-between border-t pt-1 text-lg font-semibold"><dt>{t("Total")}</dt><dd>{formatRM(co.total)}</dd></div>
      </dl>
      {co.responseNote ? (
        <p className="mt-4 rounded-md bg-secondary p-3 text-sm">
          {co.responseChannel === "admin_recorded" ? t("Recorded by our team on the customer's behalf: ") : ""}{co.responseNote}
        </p>
      ) : null}
    </Card>
  );
}
