"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { getWorkforceRepository } from "@/lib/repositories";

export function RevokeInviteButton({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button variant="outline" disabled={busy} onClick={async () => { setBusy(true); await getWorkforceRepository().revokeInvite(id); setBusy(false); router.refresh(); }}>Cancel invite</Button>
  );
}
