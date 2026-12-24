import { Card } from "@/components/ui/card";
import { PageHeader } from "./app-shell";
import { AREAS, type AreaKey } from "@/lib/nav";
import { getT } from "@/lib/i18n/server";

/** Honest placeholder for screens that are planned but not built. Shows no data. */
export async function ComingSoon({ area, href }: { area: AreaKey; href: string }) {
  const { t } = await getT();
  const item = AREAS[area].items.find((i) => i.href === href);
  return (
    <>
      <PageHeader title={t(item?.label ?? "Page")} subtitle={item?.description ? t(item.description) : undefined} />
      <Card>
        <p className="font-semibold">{t("This screen is not built yet.")}</p>
        <p className="mt-1 text-muted-foreground">
          {t("It is planned for a later phase. No data is shown here.")}
        </p>
      </Card>
    </>
  );
}
