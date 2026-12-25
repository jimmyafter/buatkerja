import Link from "next/link";
import { formatMyDateTime, formatRM, outstanding } from "@buatkerja/data";
import { buttonVariants } from "@/components/ui/button";
import { Card, StatCard } from "@/components/ui/card";
import { PhonePrompt } from "@/components/account/phone-prompt";
import { getT } from "@/lib/i18n/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { HomeBackdrop } from "@/components/offers/home-backdrop";
import { RewardsSlider } from "@/components/offers/rewards-slider";
import { listMyOffers } from "@/lib/campaigns";
import { RequestList } from "@/components/requests/request-list";
import { summarisePortal } from "@/lib/portal-summary";
import { getBillingRepository, getJobsRepository, getQuotationsRepository, getRequestsRepository } from "@/lib/repositories-server";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PortalHome() {
  const { t } = await getT();
  const db = await createServerSupabase();
  const { data: u } = await db.auth.getUser();
  const { data: me } = u.user
    ? await db.from("profiles").select("phone, full_name").eq("id", u.user.id).maybeSingle()
    : { data: null };
  const firstName = ((me as { full_name?: string } | null)?.full_name ?? "").trim().split(/\s+/)[0] ?? "";
  const needsPhone = !!u.user && !((me as { phone: string | null } | null)?.phone ?? "").trim();
  const [offers, requests, quotes, bookings, invoices] = await Promise.all([
    listMyOffers(db),
    getRequestsRepository().listMyRequests(),
    getQuotationsRepository().listMine(),
    getJobsRepository().listMyBookings(),
    getBillingRepository().listMyInvoices(),
  ]);
  const connected = requests.ok && quotes.ok && bookings.ok;
  const s = connected ? summarisePortal(requests.data, quotes.data, bookings.data) : null;
  const dash = "—";
  const hint = (text: string) => (connected ? text : t("Shown once connected"));
  const unpaid = invoices.ok ? invoices.data.filter((i) => i.status === "issued" || i.status === "partially_paid").reduce((a, i) => a + outstanding(i), 0) : null;
  const firstQuote = s?.quotationsToReview[0];
  const firstUnpaid = invoices.ok
    ? invoices.data
        .filter((i) => i.status === "issued" || i.status === "partially_paid")
        .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""))[0]
    : undefined;

  return (
    <div className="relative isolate">
      <HomeBackdrop />
      <header className="relative mb-5">
        <div className="flex items-center justify-between gap-3">
          <h1 className="min-w-0 text-xl font-bold tracking-tight sm:text-2xl lg:text-3xl">{firstName ? t("Welcome {name} \u{1F44B}", { name: firstName }) : t("Welcome \u{1F44B}")}</h1>
          <Link href="/portal/requests/new" className={cn(buttonVariants({ variant: "default" }), "min-h-10 shrink-0 whitespace-nowrap rounded-full px-4 text-sm sm:min-h-11 sm:px-5 sm:text-base")}>{t("New request")}</Link>
        </div>
        <p className="mt-1 text-sm text-muted-foreground sm:text-base">{t("Home service and repairs made easy!")}</p>
      </header>
      {needsPhone ? <PhonePrompt /> : null}
      <RewardsSlider offers={offers} />
      {requests.ok && requests.data.length === 0 ? (
        <section aria-label={t("Get started")} className="mb-6 rounded-3xl border-2 border-primary bg-accent p-6">
          <h2 className="text-2xl font-extrabold tracking-tight">{t("What needs fixing?")}</h2>
          <p className="mt-1 max-w-md">{t("Tell us in a few taps. We send one clear quotation, and a site inspection is free.")}</p>
          <Link href="/portal/requests/new" className={cn(buttonVariants({ variant: "default" }), "mt-4 rounded-full")}>{t("Request a service")}</Link>
          <ol className="mt-5 grid gap-2 text-sm font-medium sm:grid-cols-3">
            <li className="rounded-xl bg-white/70 p-3"><b>1.</b> {t("Tell us what you need")}</li>
            <li className="rounded-xl bg-white/70 p-3"><b>2.</b> {t("Get a clear quotation")}</li>
            <li className="rounded-xl bg-white/70 p-3"><b>3.</b> {t("Approve, and we do the work")}</li>
          </ol>
        </section>
      ) : null}
      <section aria-label={t("Summary")} className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard tone="yellow" href="/portal/quotations" label={t("Quotations waiting for you")} value={s ? String(s.quotationsToReview.length) : dash} hint={hint(t("Review and approve"))} />
        <StatCard tone="tint" href="/portal/bookings" label={t("Next visit")} value={s ? (s.nextBooking ? formatMyDateTime(s.nextBooking.start) : t("None yet")) : dash} hint={hint(s?.nextBooking?.title ?? t("Booked after you approve"))} />
        <StatCard href="/portal/invoices" label={t("Unpaid invoices")} value={unpaid === null ? dash : formatRM(Math.round(unpaid * 100) / 100)} hint={unpaid === null ? t("Shown once connected") : t("Amount still to pay")} />
        <StatCard href="/portal/requests" label={t("Open requests")} value={s ? String(s.openRequests) : dash} hint={hint(t("Being worked on"))} />
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[3fr_2fr]">
        <section aria-labelledby="mine">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="mine" className="text-lg font-semibold">{t("My requests")}</h2>
            <Link href="/portal/requests" className="text-sm font-semibold underline">{t("View all")}</Link>
          </div>
          {requests.ok ? <RequestList rows={requests.data.slice(0, 4)} hrefBase="/portal/requests" /> : (
            <Card><p className="text-muted-foreground">{t("Your requests will appear here. Start with “New request”: describe the problem, add photos, and we will send a quotation.")}</p></Card>
          )}
        </section>
        <section aria-labelledby="soon" className="space-y-3">
          <h2 id="soon" className="text-lg font-semibold">{t("Coming up")}</h2>
          {firstQuote ? (
            <Card className="border-transparent bg-highlight">
              <p className="font-bold">{t("Quotation {no} is ready", { no: firstQuote.quoteNo })}</p>
              <p className="mt-1 text-sm">{t("{amount}, valid until {date}.", { amount: formatRM(firstQuote.total), date: firstQuote.validUntil ?? "" })}</p>
              <Link href={`/portal/quotations/${firstQuote.quotationId}`} className={cn(buttonVariants({ variant: "default" }), "mt-3 rounded-full")}>{t("Review and approve")}</Link>
            </Card>
          ) : null}
          {firstUnpaid ? (
            <Card>
              <p className="font-semibold">
                {t(firstUnpaid.kind === "deposit" ? "Deposit {no}: {amount} to pay" : "Invoice {no}: {amount} to pay", { no: firstUnpaid.invoiceNo ?? "", amount: formatRM(outstanding(firstUnpaid)) })}
              </p>
              {firstUnpaid.dueDate ? <p className="mt-1 text-sm text-muted-foreground">{t("Due {date}", { date: firstUnpaid.dueDate })}</p> : null}
              <Link href={`/portal/invoices/${firstUnpaid.id}`} className="mt-2 inline-block text-sm font-semibold underline">{t("See how to pay")}</Link>
            </Card>
          ) : null}
          {s?.nextBooking ? (
            <Card>
              <p className="text-sm text-muted-foreground">{formatMyDateTime(s.nextBooking.start)}</p>
              <p className="font-semibold">{s.nextBooking.title}</p>
              <Link href="/portal/bookings" className="mt-2 inline-block text-sm font-semibold underline">{t("See booking")}</Link>
            </Card>
          ) : null}
          {!firstQuote && !firstUnpaid && !s?.nextBooking ? <Card><p className="text-muted-foreground">{t("Nothing scheduled. Quotations to approve and booked visits show up here.")}</p></Card> : null}
        </section>
      </div>
    </div>
  );
}
