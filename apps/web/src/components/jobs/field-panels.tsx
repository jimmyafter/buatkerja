"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { PhotoKind } from "@buatkerja/db-types";
import {
  checkJobPhoto,
  PHOTO_KIND_LABEL,
  submitBlockers,
  type FieldEvidence,
} from "@buatkerja/data";
import { materialSchema, progressUpdateSchema } from "@buatkerja/validation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { getFieldRepository } from "@/lib/repositories";

const selectCls =
  "min-h-11 w-full rounded-md border-2 border-input bg-background px-3 text-base";
const areaCls =
  "w-full rounded-md border-2 border-input bg-background p-3 text-base";

function useRun() {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function run(
    fn: () => Promise<{ ok: boolean; error?: { message: string } }>,
    onOk?: () => void,
  ) {
    setBusy(true);
    const res = await fn();
    setBusy(false);
    if (!res.ok) {
      setMsg(res.error?.message ?? "Something went wrong.");
      return;
    }
    setMsg(null);
    onOk?.();
    router.refresh();
  }
  return { msg, setMsg, busy, run };
}

export function FieldPanels({
  jobId,
  evidence,
}: {
  jobId: string;
  evidence: FieldEvidence;
}) {
  return (
    <>
      <PhotoPanel jobId={jobId} evidence={evidence} />
      <ChecklistPanel evidence={evidence} />
      <MaterialPanel jobId={jobId} evidence={evidence} />
      <ProgressPanel jobId={jobId} />
      <SubmitPanel jobId={jobId} evidence={evidence} />
    </>
  );
}

function PhotoPanel({
  jobId,
  evidence,
}: {
  jobId: string;
  evidence: FieldEvidence;
}) {
  const { msg, setMsg, busy, run } = useRun();
  const [kind, setKind] = useState<PhotoKind>("before");
  const [caption, setCaption] = useState("");
  const [file, setFile] = useState<File | null>(null);

  function pick(list: FileList | null) {
    const f = list?.[0] ?? null;
    const problem = f ? checkJobPhoto(f) : null;
    if (problem) {
      setMsg(problem);
      setFile(null);
      return;
    }
    setMsg(null);
    setFile(f);
  }
  return (
    <Card className="mt-4 space-y-3">
      <h2 className="font-semibold">Photos</h2>
      <p className="text-sm text-muted-foreground">
        Photos cannot be deleted once added. Take a BEFORE photo first and an
        AFTER photo when done.
      </p>
      {evidence.photos.length ? (
        <ul className="grid grid-cols-3 gap-2">
          {evidence.photos.map((p) => (
            <li key={p.id}>
              {p.url ? (
                <a href={p.url} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.url}
                    alt={PHOTO_KIND_LABEL[p.kind]}
                    className="aspect-square w-full rounded-lg object-cover"
                  />
                </a>
              ) : null}
              <span className="text-sm font-medium">
                {PHOTO_KIND_LABEL[p.kind]}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <Field id="pk" label="Type">
        <select
          id="pk"
          value={kind}
          onChange={(e) => setKind(e.target.value as PhotoKind)}
          className={selectCls}
        >
          {(Object.keys(PHOTO_KIND_LABEL) as PhotoKind[]).map((k) => (
            <option key={k} value={k}>
              {PHOTO_KIND_LABEL[k]}
            </option>
          ))}
        </select>
      </Field>
      <Field id="pf" label="Photo">
        <Input
          id="pf"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          onChange={(e) => pick(e.target.files)}
        />
      </Field>
      <Field id="pc" label="Caption (optional)">
        <Input
          id="pc"
          value={caption}
          maxLength={200}
          onChange={(e) => setCaption(e.target.value)}
        />
      </Field>
      {msg ? (
        <p role="alert" className="font-medium text-destructive">
          {msg}
        </p>
      ) : null}
      <Button
        variant="accent"
        disabled={busy || !file}
        onClick={() =>
          file &&
          void run(
            () =>
              getFieldRepository().uploadPhoto(
                jobId,
                kind,
                {
                  name: file.name,
                  type: file.type,
                  size: file.size,
                  data: file,
                },
                caption.trim() || undefined,
              ),
            () => {
              setFile(null);
              setCaption("");
            },
          )
        }
      >
        Add photo
      </Button>
    </Card>
  );
}

function ChecklistPanel({ evidence }: { evidence: FieldEvidence }) {
  const { msg, busy, run } = useRun();
  if (evidence.checklist.length === 0) return null;
  return (
    <Card className="mt-4 space-y-2">
      <h2 className="font-semibold">Checklist</h2>
      <ul className="space-y-1">
        {evidence.checklist.map((c) => (
          <li key={c.id}>
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                className="size-6"
                checked={c.done}
                disabled={busy}
                onChange={(e) =>
                  void run(() =>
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
      {msg ? (
        <p role="alert" className="font-medium text-destructive">
          {msg}
        </p>
      ) : null}
    </Card>
  );
}

function MaterialPanel({
  jobId,
  evidence,
}: {
  jobId: string;
  evidence: FieldEvidence;
}) {
  const { msg, setMsg, busy, run } = useRun();
  const [description, setDescription] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("pc");
  function add() {
    const parsed = materialSchema.safeParse({
      description,
      quantity: quantity.trim() === "" ? Number.NaN : Number(quantity),
      unit,
    });
    if (!parsed.success) {
      setMsg(parsed.error.issues[0]?.message ?? "Check the details.");
      return;
    }
    void run(
      () => getFieldRepository().addMaterial(jobId, parsed.data),
      () => {
        setDescription("");
        setQuantity("");
      },
    );
  }
  return (
    <Card className="mt-4 space-y-3">
      <h2 className="font-semibold">Materials used</h2>
      {evidence.materials.length ? (
        <ul className="list-disc pl-5">
          {evidence.materials.map((m) => (
            <li key={m.id}>
              {m.description}: {m.quantity} {m.unit}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="grid grid-cols-3 gap-3">
        <div className="col-span-3">
          <Field id="md" label="What was used">
            <Input
              id="md"
              value={description}
              maxLength={200}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
        </div>
        <Field id="mq" label="Quantity">
          <Input
            id="mq"
            inputMode="decimal"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
        </Field>
        <Field id="mu" label="Unit">
          <Input
            id="mu"
            value={unit}
            maxLength={20}
            onChange={(e) => setUnit(e.target.value)}
          />
        </Field>
      </div>
      {msg ? (
        <p role="alert" className="font-medium text-destructive">
          {msg}
        </p>
      ) : null}
      <Button variant="outline" disabled={busy} onClick={add}>
        Add material
      </Button>
    </Card>
  );
}

function ProgressPanel({ jobId }: { jobId: string }) {
  const { msg, setMsg, busy, run } = useRun();
  const [note, setNote] = useState("");
  const [pct, setPct] = useState("");
  function add() {
    const parsed = progressUpdateSchema.safeParse({
      note,
      progress_pct: pct.trim() === "" ? undefined : Number(pct),
    });
    if (!parsed.success) {
      setMsg(parsed.error.issues[0]?.message ?? "Check the details.");
      return;
    }
    void run(
      () => getFieldRepository().addProgress(jobId, parsed.data),
      () => {
        setNote("");
        setPct("");
      },
    );
  }
  return (
    <Card className="mt-4 space-y-3">
      <h2 className="font-semibold">Progress update</h2>
      <Field id="pn" label="What has been done?">
        <textarea
          id="pn"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          maxLength={1000}
          className={areaCls}
        />
      </Field>
      <Field id="pp" label="Percent done (optional)">
        <Input
          id="pp"
          inputMode="numeric"
          value={pct}
          onChange={(e) => setPct(e.target.value)}
        />
      </Field>
      {msg ? (
        <p role="alert" className="font-medium text-destructive">
          {msg}
        </p>
      ) : null}
      <Button variant="outline" disabled={busy} onClick={add}>
        Post update
      </Button>
    </Card>
  );
}

function SubmitPanel({
  jobId,
  evidence,
}: {
  jobId: string;
  evidence: FieldEvidence;
}) {
  const { msg, busy, run } = useRun();
  const [summary, setSummary] = useState("");
  const blockers = submitBlockers(evidence);
  return (
    <Card className="mt-4 space-y-3">
      <h2 className="font-semibold">Finish the job</h2>
      {blockers.length ? (
        <ul className="list-disc pl-5 text-muted-foreground">
          {blockers.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">
          Everything is in. Your supervisor will check the work.
        </p>
      )}
      <Field id="ss" label="Summary for the supervisor (optional)">
        <textarea
          id="ss"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          rows={2}
          maxLength={1000}
          className={areaCls}
        />
      </Field>
      {msg ? (
        <p role="alert" className="font-medium text-destructive">
          {msg}
        </p>
      ) : null}
      <Button
        variant="accent"
        disabled={busy || blockers.length > 0}
        onClick={() =>
          void run(() =>
            getFieldRepository().submitForVerification(
              jobId,
              summary.trim() || undefined,
            ),
          )
        }
      >
        Submit for checking
      </Button>
    </Card>
  );
}
