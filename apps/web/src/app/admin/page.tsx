import { Card, StatCard } from "@/components/ui/card";
import { PageHeader } from "@/components/shell/app-shell";

export default function AdminHome() {
  return (
    <>
      <PageHeader title="Operations" subtitle="Today at a glance." />
      <section aria-label="Summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard tone="yellow" label="New requests" value="—" hint="Shown once connected" />
        <StatCard tone="tint" label="Awaiting customer reply" value="—" hint="Shown once connected" />
        <StatCard tone="ink" label="Jobs today" value="—" hint="Shown once connected" />
        <StatCard label="Pending verification" value="—" hint="Shown once connected" />
      </section>
      <Card className="mt-6">
        <h2 className="text-lg font-semibold">Request inbox</h2>
        <p className="mt-1 text-muted-foreground">New requests will be listed here for review once the database is connected.</p>
      </Card>
    </>
  );
}
