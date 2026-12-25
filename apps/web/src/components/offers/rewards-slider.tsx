import Link from "next/link";
import { formatRM } from "@buatkerja/data";
import { CopyButton } from "@/components/ui/copy-button";
import { cn } from "@/lib/utils";
import { offerLabel, type Offer } from "@/lib/campaigns";
import { getT } from "@/lib/i18n/server";

/** The customer's rewards and coupons as a swipeable row at the top of Home. Personal rewards first, then public offers. */
export async function RewardsSlider({ offers }: { offers: Offer[] }) {
  if (offers.length === 0) return null;
  const { t } = await getT();
  const shown = [...offers]
    .sort((a, b) => Number(b.personal) - Number(a.personal) || (a.endsOn ?? "9999").localeCompare(b.endsOn ?? "9999"))
    .slice(0, 3);
  return (
    <section aria-label={t("My rewards and coupons")} className="mb-5">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="font-bold">{t("My rewards and coupons")}</h2>
        <Link href="/portal/offers" className="text-sm font-semibold underline">{t("See all")}</Link>
      </div>
      <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {shown.map((o) => (
          <li key={`${o.personal ? "p" : "c"}${o.id}`} className="w-[78%] shrink-0 snap-start sm:w-72">
            <div className={cn("relative h-full rounded-2xl border-2 border-primary px-3 py-2.5", o.personal ? "bg-accent text-accent-foreground" : "bg-card text-card-foreground")}>
              <Link href="/portal/offers" aria-label={o.name} className="absolute inset-0 rounded-2xl" />
              <p className="line-clamp-1 text-[0.65rem] font-extrabold uppercase leading-none">{o.name}</p>
              <p className="text-xl font-extrabold leading-tight">{offerLabel(o.discountType, o.discountValue, t)}</p>
              <p className="line-clamp-1 text-xs">
                {o.personal ? t("Your reward") : t("For everyone")}
                {o.minSpend > 0 ? ` · ${t("From {amount}", { amount: formatRM(o.minSpend) })}` : ""}
                {o.endsOn ? ` · ${t("until {date}", { date: o.endsOn })}` : ""}
              </p>
              {o.code ? (
                <div className="relative z-10 mt-1.5 flex items-center">
                  <span className="rounded-lg border-2 border-dashed border-primary bg-white/60 px-2.5 py-1 font-mono text-sm font-bold tracking-wider">{o.code}</span>
                  <CopyButton value={o.code} />
                </div>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
