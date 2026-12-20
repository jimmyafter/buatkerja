import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, StatCard } from "@/components/ui/card";
import { PageHeader } from "@/components/shell/app-shell";
import { cn } from "@/lib/utils";

export default function PortalHome() {
  return (
    <>
      <PageHeader title="Welcome back" subtitle="Track your repair requests, quotations and bookings." />
      <section aria-label="Summary" className="grid gap-4 sm:grid-cols-3">
        <StatCard tone="yellow" label="Open requests" value="—" hint="Shown once connected" />
        <StatCard tone="tint" label="Quotations to review" value="—" hint="Shown once connected" />
        <StatCard label="Upcoming visits" value="—" hint="Shown once connected" />
      </section>
      <Card className="mt-6 flex flex-col items-start gap-3">
        <h2 className="text-lg font-semibold">Need something fixed?</h2>
        <p className="text-muted-foreground">Describe the problem and add photos. We review it, send a quotation, then schedule a visit. Inspections are free.</p>
        <Link href="/portal/requests" className={cn(buttonVariants({ variant: "default" }))}>Go to requests</Link>
      </Card>
    </>
  );
}
