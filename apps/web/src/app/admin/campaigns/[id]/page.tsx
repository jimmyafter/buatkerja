import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shell/app-shell";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { CampaignForm } from "@/components/campaigns/campaign-form";
import { CampaignStatusButtons, CouponsPanel, SendToCustomers } from "@/components/campaigns/campaign-controls";
import { formatRM } from "@buatkerja/data";
import { getCampaign, offerLabel } from "@/lib/campaigns";
import { createServerSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const tone = { active: "success", paused: "warning", ended: "neutral" } as const;
const word = { active: "Running", paused: "Paused", ended: "Ended" } as const;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await getCampaign(await createServerSupabase(), id);
  if (!c) notFound();
  return (
    <>
      <PageHeader title={c.name} subtitle={offerLabel(c.discountType, c.discountValue)} />
      <p className="mb-4">
        <Link className="font-semibold underline" href="/admin/campaigns">
          Back to campaigns
        </Link>
      </p>
      <div className="space-y-4">
        <Card className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StatusBadge tone={tone[c.status]}>{word[c.status]}</StatusBadge>
            <p className="text-sm">
              Used {c.uses}
              {c.maxUses ? ` of ${c.maxUses}` : ""} times · {formatRM(c.given)} given
              {c.budgetCap ? ` of ${formatRM(c.budgetCap)}` : ""}
            </p>
          </div>
          <CampaignStatusButtons campaign={c} />
          <p className="text-sm text-muted-foreground">
            Pausing or ending stops new use straight away. Quotations the customer has already received keep their discount.
          </p>
        </Card>
        {c.autoRule ? (
          <Card>
            <p>
              This is an <b>automatic reward</b>: after a paid job{c.triggerMinSpend > 0 ? ` of ${formatRM(c.triggerMinSpend)} or more` : ""} the customer gets
              a personal code, valid {c.rewardValidDays} days.
            </p>
          </Card>
        ) : (
          <CouponsPanel campaign={c} />
        )}
        <SendToCustomers campaign={c} />
        {c.status !== "ended" ? <CampaignForm campaign={c} /> : null}
      </div>
    </>
  );
}
