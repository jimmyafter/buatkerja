import Link from "next/link";
import { formatMyDateTime, formatRM, outstanding } from "@buatkerja/data";
import { buttonVariants } from "@/components/ui/button";
import { Card, StatCard } from "@/components/ui/card";
import { PhonePrompt } from "@/components/account/phone-prompt";
import { createServerSupabase } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shell/app-shell";
import { RequestList } from "@/components/requests/request-list";
import { summarisePortal } from "@/lib/portal-summary";
import { getBillingRepository, getJobsRepository, getQuotationsRepository, getRequestsRepository } from "@/lib/repositories-server";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PortalHome() {
  const db = await createServerSupabase();
  const { data: u } = await db.auth.getUser();
  const { data: me } = u.user
    ? await db.from("profiles").select("phone").eq("id", u.user.id).maybeSingle()
    : { data: null };
  const needsPhone = !!u.user && !((me as { phone: string | null } | null)?.phone ?? "").trim();
  const [requests, quotes, bookings, invoices] = await Promise.all([
    getRequestsRepository().listMyRequests(),
    getQuotationsRepository().listMine(),
    getJobsRepository().listMyBookings(),
    getBillingRepository().listMyInvoices(),
  ]);
  const connected = requests.ok && quotes.ok && bookings.ok;
  const s = connected ? summarisePortal(requests.data, quotes.data, bookings.data) : null;
  const dash = "—";
  const hint = (text: string) => (connected ? text : "Shown once connected");
  const unpaid = invoices.ok ? invoices.data.filter((i) => i.status === "issued" || i.status === "partially_paid").reduce((a, i) => a + outstanding(i), 0) : null;
  const firstQuote = s?.quotationsToReview[0];
  const firstUnpaid = invoices.ok
    ? invoices.data
        .filter((i) => i.status === "issued" || i.status === "partially_paid")
        .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""))[0]
    : undefined;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <PageHeader title="Welcome back" subtitle="Track your repairs, quotations and visits in one place." />
        <Link href="/portal/requests/new" className={cn(buttonVariants({ variant: "default" }), "rounded-full")}>New request</Link>
      </div>
      {needsPhone ? <PhonePrompt /> : null}
      {requests.ok && requests.data.length === 0 ? (
        <section aria-label="Get started" className="mb-6 rounded-3xl border-2 border-primary bg-accent p-6">
          <h2 className="text-2xl font-extrabold tracking-tight">What needs fixing?</h2>
          <p className="mt-1 max-w-md">Tell us in a few taps. We send one clear quotation, and a site inspection is free.</p>
          <Link href="/portal/requests/new" className={cn(buttonVariants({ variant: "default" }), "mt-4 rounded-full")}>Request a service</Link>
          <ol className="mt-5 grid gap-2 text-sm font-medium sm:grid-cols-3">
            <li className="rounded-xl bg-white/70 p-3"><b>1.</b> Tell us what you need</li>
            <li className="rounded-xl bg-white/70 p-3"><b>2.</b> Get a clear quotation</li>
            <li className="rounded-xl bg-white/70 p-3"><b>3.</b> Approve, and we do the work</li>
          </ol>
        </section>
      ) : null}
      <section aria-label="Summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard tone="yellow" href="/portal/quotations" label="Quotations waiting for you" value={s ? String(s.quotationsToReview.length) : dash} hint={hint("Review and approve to book a visit")} />
        <StatCard tone="tint" href="/portal/bookings" label="Next visit" value={s ? (s.nextBooking ? formatMyDateTime(s.nextBooking.start) : "None yet") : dash} hint={hint(s?.nextBooking?.title ?? "Booked after you approve a quotation")} />
        <StatCard href="/portal/invoices" label="Unpaid invoices" value={unpaid === null ? dash : formatRM(Math.round(unpaid * 100) / 100)} hint={unpaid === null ? "Shown once connected" : "Amount still to pay"} />
        <StatCard href="/portal/requests" label="Open requests" value={s ? String(s.openRequests) : dash} hint={hint("Requests we are still working on")} />
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[3fr_2fr]">
        <section aria-labelledby="mine">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="mine" className="text-lg font-semibold">My requests</h2>
            <Link href="/portal/requests" className="text-sm font-semibold underline">View all</Link>
          </div>
          {requests.ok ? <RequestList rows={requests.data.slice(0, 4)} hrefBase="/portal/requests" /> : (
            <Card><p className="text-muted-foreground">Your requests will appear here. Start with “New request”: describe the problem, add photos, and we will send a quotation.</p></Card>
          )}
        </section>
        <section aria-labelledby="soon" className="space-y-3">
          <h2 id="soon" className="text-lg font-semibold">Coming up</h2>
          {firstQuote ? (
            <Card className="border-transparent bg-highlight">
              <p className="font-bold">Quotation {firstQuote.quoteNo} is ready</p>
              <p className="mt-1 text-sm">{formatRM(firstQuote.total)}, valid until {firstQuote.validUntil}.</p>
              <Link href={`/portal/quotations/${firstQuote.quotationId}`} className={cn(buttonVariants({ variant: "default" }), "mt-3 rounded-full")}>Review and approve</Link>
            </Card>
          ) : null}
          {firstUnpaid ? (
            <Card>
              <p className="font-semibold">
                {firstUnpaid.kind === "deposit" ? "Deposit" : "Invoice"} {firstUnpaid.invoiceNo}: {formatRM(outstanding(firstUnpaid))} to pay
              </p>
              {firstUnpaid.dueDate ? <p className="mt-1 text-sm text-muted-foreground">Due {firstUnpaid.dueDate}</p> : null}
              <Link href={`/portal/invoices/${firstUnpaid.id}`} className="mt-2 inline-block text-sm font-semibold underline">See how to pay</Link>
            </Card>
          ) : null}
          {s?.nextBooking ? (
            <Card>
              <p className="text-sm text-muted-foreground">{formatMyDateTime(s.nextBooking.start)}</p>
              <p className="font-semibold">{s.nextBooking.title}</p>
              <Link href="/portal/bookings" className="mt-2 inline-block text-sm font-semibold underline">See booking</Link>
            </Card>
          ) : null}
          {!firstQuote && !firstUnpaid && !s?.nextBooking ? <Card><p className="text-muted-foreground">Nothing scheduled. Quotations to approve and booked visits show up here.</p></Card> : null}
        </section>
      </div>
    </>
  );
}
