import Link from "next/link";
import { formatAddress } from "@buatkerja/data";
import { PageHeader } from "@/components/shell/app-shell";
import { Card } from "@/components/ui/card";
import { Unavailable } from "@/components/requests/request-list";
import { ArchiveButton, PropertyForm } from "@/components/account/account-forms";
import { getAccountRepository } from "@/lib/repositories-server";

export const dynamic = "force-dynamic";

export default async function Properties() {
  const repo = getAccountRepository();
  const acc = await repo.getMyAccount();
  if (!acc.ok) return <><PageHeader title="Properties" /><Unavailable message={acc.error.message} /></>;
  if (!acc.data) {
    return (
      <>
        <PageHeader title="Properties" />
        <Card><p className="font-semibold">Set up your account first.</p><Link className="mt-2 inline-block font-semibold underline" href="/portal/account">Set up account</Link></Card>
      </>
    );
  }
  const res = await repo.listProperties();
  return (
    <>
      <PageHeader title="Properties" subtitle="Where we do the work. Businesses can add several." />
      {res.ok ? (
        res.data.length ? (
          <ul className="mb-6 space-y-3">
            {res.data.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4">
                <span><span className="block font-semibold">{p.label}</span><span className="text-muted-foreground">{formatAddress(p)}</span></span>
                <ArchiveButton id={p.id} name={p.label} />
              </li>
            ))}
          </ul>
        ) : <p className="mb-6 text-muted-foreground">No properties yet. Add your first one below.</p>
      ) : <Unavailable message={res.error.message} />}
      <Card><h2 className="mb-4 text-lg font-semibold">Add a property</h2><PropertyForm /></Card>
    </>
  );
}
