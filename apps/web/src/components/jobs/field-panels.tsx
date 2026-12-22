"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { PhotoKind } from "@buatkerja/db-types";
import {
  checkJobPhoto,
  PHOTO_KIND_LABEL,
  type FieldEvidence,
} from "@buatkerja/data";
import { materialSchema, progressUpdateSchema } from "@buatkerja/validation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { getFieldRepository } from "@/lib/repositories";
import { FinishCard } from "./finish-card";
import { JobPhotos } from "./job-photos";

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
      <FinishCard jobId={jobId} evidence={evidence} />
      <details className="mt-4 rounded-2xl border bg-card">
        <summary className="min-h-14 cursor-pointer list-none px-4 py-4 font-semibold">
          Also on this job (optional)
        </summary>
        <div className="px-4 pb-4">
          <ProgressPanel jobId={jobId} />
          <MaterialPanel jobId={jobId} evidence={evidence} />
          <PhotoPanel jobId={jobId} evidence={evidence} />
        </div>
      </details>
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
  const others = evidence.photos.filter(
    (p) => p.kind === "progress" || p.kind === "issue",
  );
  const [kind, setKind] = useState<PhotoKind>("progress");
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
      <h2 className="font-semibold">Other photos</h2>
      <p className="text-sm text-muted-foreground">
        Photos cannot be deleted once added. Use this for photos taken during
        the job or a problem you found.
      </p>
      {others.length ? <JobPhotos photos={others} /> : null}
      <Field id="pk" label="Type">
        <select
          id="pk"
          value={kind}
          onChange={(e) => setKind(e.target.value as PhotoKind)}
          className={selectCls}
        >
          {(["progress", "issue"] as PhotoKind[]).map((k) => (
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
