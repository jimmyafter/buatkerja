import { PageHeader } from "@/components/shell/app-shell";
import { Card } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { formatRM } from "@buatkerja/data";
import { getT } from "@/lib/i18n/server";
import { listMyOffers, offerLabel } from "@/lib/campaigns";
import { createServerSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Page() {
  const { t } = await getT();
  const offers = await listMyOffers(await createServerSupabase());
  return (
    <>
      <PageHeader title={t("Offers")} subtitle={t("Discounts and rewards for you.")} />
      {offers.length === 0 ? (
        <Card>
          <p className="font-semibold">{t("No offers right now.")}</p>
          <p className="mt-1 text-muted-foreground">{t("When we have a discount or reward for you, it will show here.")}</p>
        </Card>
      ) : (
        <ul className="space-y-3">
          {offers.map((o) => (
            <li key={`${o.personal ? "p" : "c"}${o.id}`}>
              <Card className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-2xl font-extrabold">{offerLabel(o.discountType, o.discountValue, t)}</p>
                  {o.personal ? <span className="rounded-full bg-accent px-3 py-1 text-sm font-bold text-accent-foreground">{t("Your reward")}</span> : null}
                </div>
                <p className="font-semibold">{o.name}</p>
                {o.description ? <p className="text-sm text-muted-foreground">{o.description}</p> : null}
                <p className="text-sm text-muted-foreground">
                  {[
                    o.maxDiscount ? t("Up to {amount}", { amount: formatRM(o.maxDiscount) }) : null,
                    o.minSpend > 0 ? t("For quotations of {amount} or more", { amount: formatRM(o.minSpend) }) : null,
                    o.endsOn ? t("Valid until {date}", { date: o.endsOn }) : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {o.code ? (
                  <div className="flex items-center gap-2 rounded-xl border-2 border-dashed p-3">
                    <span className="font-mono text-lg font-bold tracking-wider">{o.code}</span>
                    <CopyButton value={o.code} />
                  </div>
                ) : null}
              </Card>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-sm text-muted-foreground">{t("Type the code in the last step when you request a service. Our team can also apply it to your quotation.")}</p>
    </>
  );
}
