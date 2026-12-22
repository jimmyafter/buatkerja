import { Card } from "@/components/ui/card";
import { PageHeader } from "./app-shell";
import { AREAS, type AreaKey } from "@/lib/nav";

/** Honest placeholder for screens that are planned but not built. Shows no data. */
export function ComingSoon({ area, href }: { area: AreaKey; href: string }) {
  const item = AREAS[area].items.find((i) => i.href === href);
  return (
    <>
      <PageHeader title={item?.label ?? "Page"} subtitle={item?.description} />
      <Card>
        <p className="font-semibold">This screen is not built yet.</p>
        <p className="mt-1 text-muted-foreground">
          It is planned for a later phase. No data is shown here.
        </p>
      </Card>
    </>
  );
}
