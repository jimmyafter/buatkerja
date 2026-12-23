import Link from "next/link";
import { PageHeader } from "@/components/shell/app-shell";
import { Card } from "@/components/ui/card";
import { Unavailable } from "@/components/requests/request-list";
import { InviteForm } from "@/components/workforce/invite-form";
import { RevokeInviteButton } from "@/components/workforce/revoke-invite-button";
import { formatDateTimeMY } from "@/lib/utils";
import { getWorkforceRepository, todayMY } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Page() {
  const repo = getWorkforceRepository();
  const [partners, categories, invites] = await Promise.all([repo.listPartners(), repo.listCategories(), repo.listInvites()]);
  if (!partners.ok) return (<><PageHeader title="Invite a worker" /><Unavailable message={partners.error.message} /></>);
  const today = todayMY();
  const pending = invites.ok ? invites.data.filter((i) => !i.usedAt && !i.revokedAt && i.expiresAt.slice(0, 10) >= today) : [];
  return (
    <>
      <PageHeader title="Invite a worker" subtitle="They get a one-time link, choose their own password, and are approved straight away." />
      <p className="mb-4"><Link className="font-semibold underline" href="/admin/workers">Back to workers</Link></p>
      <InviteForm
        partners={partners.data.filter((p) => p.approval === "approved").map((p) => ({ id: p.id, name: p.name }))}
        categories={categories.ok ? categories.data : []}
      />
      <h2 className="mb-2 mt-8 font-semibold">Waiting to be used</h2>
      {pending.length === 0 ? <Card><p className="text-muted-foreground">No open invites.</p></Card> : (
        <ul className="space-y-3">
          {pending.map((i) => (
            <li key={i.id}>
              <Card className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">{i.fullName}</p>
                  <p className="text-sm text-muted-foreground">{i.workerType === "employee" ? "Employee" : "Outsourced"} · expires {formatDateTimeMY(i.expiresAt)}</p>
                </div>
                <RevokeInviteButton id={i.id} />
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
