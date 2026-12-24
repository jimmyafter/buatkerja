import Link from "next/link";
import { PageHeader } from "@/components/shell/app-shell";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { Unavailable } from "@/components/requests/request-list";
import { formatRM } from "@buatkerja/data";
import { listCampaigns, offerLabel } from "@/lib/campaigns";
import { createServerSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const tone = { active: "success", paused: "warning", ended: "neutral" } as const;
const word = { active: "Running", paused: "Paused", ended: "Ended" } as const;

export default async function Page() {
  const res = await listCampaigns(await createServerSupabase());
  return (
    <>
      <PageHeader title="Campaigns" subtitle="Discounts and rewards. Create a campaign, add coupon codes, and stop it whenever you want." />
      <p className="mb-4">
        <Button asChild variant="accent">
          <Link href="/admin/campaigns/new">New campaign</Link>
        </Button>
      </p>
      {!res.ok ? (
        <Unavailable message={res.message} />
      ) : res.data.length === 0 ? (
        <Card>
          <p className="text-muted-foreground">No campaigns yet. Create the first one.</p>
        </Card>
      ) : (
        <ul className="space-y-3">
          {res.data.map((c) => (
            <li key={c.id}>
              <Card className="relative">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <Link href={`/admin/campaigns/${c.id}`} className="text-lg font-semibold after:absolute after:inset-0">
                      {c.name}
                    </Link>
                    <p className="text-sm text-muted-foreground">
                      {offerLabel(c.discountType, c.discountValue)}
                      {c.autoRule ? " · automatic reward after a paid job" : ""}
                      {c.endsOn ? ` · until ${c.endsOn}` : ""}
                    </p>
                  </div>
                  <StatusBadge tone={tone[c.status]}>{word[c.status]}</StatusBadge>
                </div>
                <p className="mt-2 text-sm">
                  Used {c.uses}
                  {c.maxUses ? ` of ${c.maxUses}` : ""} times · {formatRM(c.given)} given
                  {c.budgetCap ? ` of ${formatRM(c.budgetCap)}` : ""} · {c.coupons.filter((x) => !x.personal).length} code
                  {c.coupons.filter((x) => !x.personal).length === 1 ? "" : "s"}
                </p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
