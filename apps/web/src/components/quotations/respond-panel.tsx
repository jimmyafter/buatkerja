"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/context";
import { getQuotationsRepository } from "@/lib/repositories";

/**
 * The customer's answer, shown at the foot of the quotation they are answering. Approve is the big main action;
 * the comment is optional and tucked away; declining asks for an optional reason and a second tap to confirm.
 * On a phone the buttons stack full width so nothing is cut off.
 */
export function RespondPanel({ versionId }: { versionId: string }) {
  const router = useRouter();
  const { t } = useT();
  const [note, setNote] = useState("");
  const [showNote, setShowNote] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function go(decision: "approve" | "reject") {
    setBusy(true);
    const res = await getQuotationsRepository().respond(
      versionId,
      decision,
      note.trim() || undefined,
    );
    setBusy(false);
    if (!res.ok) {
      setMsg(t(res.error.message));
      return;
    }
    setMsg(null);
    router.refresh();
  }

  const box =
    "w-full rounded-md border-2 border-input bg-card p-3 text-base";

  if (declining) {
    return (
      <div className="mt-5 border-t pt-5">
        <h3 className="text-lg font-bold">{t("Decline this quotation?")}</h3>
        <label htmlFor="rnote" className="mt-2 block text-sm font-semibold">
          {t("Tell us why (optional, it helps us fix it)")}
        </label>
        <textarea
          id="rnote"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          maxLength={500}
          className={box}
        />
        {msg ? (
          <p role="alert" className="mt-2 font-medium text-destructive">
            {msg}
          </p>
        ) : null}
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <Button
            variant="outline"
            disabled={busy}
            className="border-input"
            onClick={() => void go("reject")}
          >
            {t("Yes, decline")}
          </Button>
          <button
            type="button"
            className="font-semibold underline"
            onClick={() => setDeclining(false)}
          >
            {t("Go back")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-5 border-t pt-5">
      <h3 className="mb-3 text-lg font-bold">{t("Ready to go ahead?")}</h3>
      {showNote ? (
        <div className="mb-3">
          <label htmlFor="rnote" className="block text-sm font-semibold">
            {t("Comment (optional)")}
          </label>
          <textarea
            id="rnote"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            maxLength={500}
            className={box}
          />
        </div>
      ) : null}
      {msg ? (
        <p role="alert" className="mb-2 font-medium text-destructive">
          {msg}
        </p>
      ) : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button
          variant="accent"
          disabled={busy}
          onClick={() => void go("approve")}
          className="min-h-14 w-full rounded-xl text-lg font-extrabold sm:w-auto sm:px-8"
        >
          {t("Approve quotation")}
        </Button>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => setDeclining(true)}
          className="min-h-12 w-full rounded-xl border-input sm:w-auto"
        >
          {t("Decline")}
        </Button>
      </div>
      {!showNote ? (
        <button
          type="button"
          onClick={() => setShowNote(true)}
          className="mt-3 text-sm font-medium text-muted-foreground underline"
        >
          + {t("Add a comment (optional)")}
        </button>
      ) : null}
    </div>
  );
}
