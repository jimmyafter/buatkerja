"use client";
import { Camera, Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { PhotoKind } from "@buatkerja/db-types";
import {
  checkJobPhoto,
  submitBlockers,
  type FieldEvidence,
} from "@buatkerja/data";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getFieldRepository } from "@/lib/repositories";
import { JobPhotos } from "./job-photos";

function PhotoStep({
  n,
  kind,
  title,
  hint,
  photos,
  inputRef,
  busy,
  onPick,
}: {
  n: number;
  kind: PhotoKind;
  title: string;
  hint: string;
  photos: FieldEvidence["photos"];
  inputRef: React.RefObject<HTMLInputElement | null>;
  busy: boolean;
  onPick: (
    kind: PhotoKind,
    list: FileList | null,
    input: HTMLInputElement | null,
  ) => void;
}) {
  const ok = photos.length > 0;
  return (
    <div className="border-t py-4">
      <div className="flex items-center gap-3">
        <span
          className={
            ok
              ? "flex size-7 items-center justify-center rounded-full bg-green-700 text-white"
              : "flex size-7 items-center justify-center rounded-full border-2 border-foreground text-sm font-bold"
          }
        >
          {ok ? <Check className="size-4" aria-hidden /> : n}
        </span>
        <div className="flex-1">
          <p className="font-semibold">{title}</p>
          <p className="text-sm text-muted-foreground">{ok ? "Added" : hint}</p>
        </div>
      </div>
      {ok ? <JobPhotos photos={photos} /> : null}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        className="sr-only"
        aria-label={`${title} file`}
        onChange={(e) => onPick(kind, e.target.files, e.target)}
      />
      <Button
        type="button"
        variant={ok ? "outline" : "accent"}
        className="mt-3 w-full"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
      >
        <Camera className="size-5" aria-hidden />
        {ok ? `Add another ${title.toLowerCase()}` : `Add ${title}`}
      </Button>
    </div>
  );
}

/** One clear card: the photos and checklist the job needs, then Submit. */
export function FinishCard({
  jobId,
  evidence,
}: {
  jobId: string;
  evidence: FieldEvidence;
}) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState("");
  const beforeRef = useRef<HTMLInputElement>(null);
  const afterRef = useRef<HTMLInputElement>(null);

  const blockers = submitBlockers(evidence);
  const before = evidence.photos.filter((p) => p.kind === "before");
  const after = evidence.photos.filter(
    (p) =>
      p.kind === "after" &&
      (!evidence.lastRejectedAt || p.takenAt > evidence.lastRejectedAt),
  );
  const required = evidence.checklist.filter((c) => c.required);
  const steps = 2 + (required.length ? 1 : 0);
  const done =
    (before.length ? 1 : 0) +
    (after.length ? 1 : 0) +
    (required.length && required.every((c) => c.done) ? 1 : 0);

  async function act(
    fn: () => Promise<{ ok: boolean; error?: { message: string } }>,
  ) {
    setBusy(true);
    const res = await fn();
    setBusy(false);
    if (!res.ok) {
      setMsg(res.error?.message ?? "Something went wrong.");
      return;
    }
    setMsg(null);
    router.refresh();
  }
  function upload(
    kind: PhotoKind,
    list: FileList | null,
    input: HTMLInputElement | null,
  ) {
    const f = list?.[0];
    if (!f) return;
    const problem = checkJobPhoto(f);
    if (problem) {
      setMsg(problem);
      return;
    }
    void act(() =>
      getFieldRepository().uploadPhoto(jobId, kind, {
        name: f.name,
        type: f.type,
        size: f.size,
        data: f,
      }),
    );
    if (input) input.value = "";
  }

  return (
    <Card className="mt-4 border-2 border-foreground">
      <div className="flex items-baseline justify-between">
        <h2 className="text-xl font-bold">Finish this job</h2>
        <p className="font-semibold">
          {done} of {steps} done
        </p>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-secondary">
        <div
          className="h-2 bg-foreground"
          style={{ width: `${(done / steps) * 100}%` }}
        />
      </div>

      <PhotoStep
        n={1}
        kind="before"
        title="Before photo"
        hint="Show how it looked before you started."
        photos={before}
        inputRef={beforeRef}
        busy={busy}
        onPick={upload}
      />
      <PhotoStep
        n={2}
        kind="after"
        title="After photo"
        hint={
          evidence.lastRejectedAt
            ? "Take a new photo of the finished work."
            : "Show the finished work."
        }
        photos={after}
        inputRef={afterRef}
        busy={busy}
        onPick={upload}
      />

      {required.length ? (
        <div className="border-t py-4">
          <p className="font-semibold">Checklist</p>
          <ul className="mt-1 space-y-1">
            {evidence.checklist.map((c) => (
              <li key={c.id}>
                <label className="flex min-h-11 items-center gap-3">
                  <input
                    type="checkbox"
                    className="size-6"
                    checked={c.done}
                    disabled={busy}
                    onChange={(e) =>
                      void act(() =>
                        getFieldRepository().setChecklistItem(
                          c.id,
                          e.target.checked,
                        ),
                      )
                    }
                  />
                  <span>
                    {c.label}
                    {c.required ? "" : " (optional)"}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="border-t pt-4">
        <label htmlFor="ss" className="block text-sm font-semibold">
          Note for the supervisor (optional)
        </label>
        <textarea
          id="ss"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          rows={2}
          maxLength={1000}
          className="mt-1 w-full rounded-md border-2 border-input bg-background p-3 text-base"
        />
        {msg ? (
          <p role="alert" className="mt-2 font-medium text-destructive">
            {msg}
          </p>
        ) : null}
        <Button
          type="button"
          variant="accent"
          className="mt-3 w-full"
          disabled={busy || blockers.length > 0}
          onClick={() =>
            void act(() =>
              getFieldRepository().submitForVerification(
                jobId,
                summary.trim() || undefined,
              ),
            )
          }
        >
          Submit for checking
        </Button>
        <p className="mt-2 text-center text-sm text-muted-foreground">
          {blockers.length
            ? blockers.join(" ")
            : "Everything is in. Your supervisor will check the work."}
        </p>
      </div>
    </Card>
  );
}
