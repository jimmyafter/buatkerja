"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { RequestStatus } from "@buatkerja/db-types";
import { canCancel } from "@buatkerja/data";
import { cancelReasonSchema } from "@buatkerja/validation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useT } from "@/lib/i18n/context";
import { getRequestsRepository } from "@/lib/repositories";

export function CancelPanel({ id, status }: { id: string; status: RequestStatus }) {
  const router = useRouter();
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!canCancel(status)) return null;

  async function confirm() {
    const parsed = cancelReasonSchema.safeParse({ reason });
    if (!parsed.success) { setMsg(t(parsed.error.issues[0]?.message ?? "Tell us why.")); return; }
    setBusy(true);
    const res = await getRequestsRepository().cancel(id, parsed.data.reason);
    setBusy(false);
    if (!res.ok) { setMsg(t(res.error.message)); return; }
    router.refresh(); setOpen(false);
  }

  return (
    <Card className="mt-4 space-y-3">
      {open ? (
        <>
          <label htmlFor="cancel-reason" className="block font-semibold">{t("Why are you cancelling?")}</label>
          <textarea id="cancel-reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500} className="w-full rounded-md border-2 border-input bg-card p-3 text-base" />
          {msg ? <p role="alert" className="font-medium text-destructive">{msg}</p> : null}
          <div className="flex gap-3">
            <Button variant="destructive" disabled={busy} onClick={() => void confirm()}>{t("Cancel this request")}</Button>
            <Button variant="outline" onClick={() => setOpen(false)}>{t("Keep it")}</Button>
          </div>
        </>
      ) : (
        <Button variant="outline" onClick={() => setOpen(true)}>{t("Cancel request")}</Button>
      )}
    </Card>
  );
}
