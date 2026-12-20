import { Card, StatCard } from "@/components/ui/card";
import { PageHeader } from "@/components/shell/app-shell";

export default function WorkHome() {
  return (
    <>
      <PageHeader title="My jobs" subtitle="Jobs assigned to you by the company." />
      <section aria-label="Summary" className="grid gap-4 sm:grid-cols-2">
        <StatCard tone="yellow" label="Today" value="—" hint="Shown once connected" />
        <StatCard label="This week" value="—" hint="Shown once connected" />
      </section>
      <Card className="mt-6">
        <p className="text-muted-foreground">Your assigned jobs will appear here. You only ever see jobs an admin has assigned to you.</p>
      </Card>
    </>
  );
}
