"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ATTACHMENT_MAX_COUNT, checkAttachment, type Category, type PropertyOption } from "@buatkerja/data";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { getRequestsRepository } from "@/lib/repositories";
import { saveOrSubmitRequest } from "@/lib/requests/submit-flow";
import type { FieldErrors } from "@/lib/auth/form-state";

const selectCls = "min-h-11 w-full rounded-md border-2 border-input bg-card px-3 text-base aria-[invalid=true]:border-destructive";

export function NewRequestForm({ categories, properties }: { categories: Category[]; properties: PropertyOption[] }) {
  const router = useRouter();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<{ tone: "error" | "ok"; text: string } | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [fileNote, setFileNote] = useState<string | null>(null);
  const [draftId, setDraftId] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  function onFiles(list: FileList | null) {
    const picked = Array.from(list ?? []);
    const bad = picked.map(checkAttachment).find((p) => p !== null) ?? null;
    if (bad) { setFileNote(bad); return; }
    if (picked.length > ATTACHMENT_MAX_COUNT) { setFileNote(`Attach at most ${ATTACHMENT_MAX_COUNT} files.`); return; }
    setFileNote(null);
    setFiles(picked);
  }

  async function run(form: HTMLFormElement, mode: "draft" | "submit") {
    const fd = new FormData(form);
    const values: Record<string, string> = {};
    for (const k of ["category_id", "property_id", "title", "description", "urgency", "preferred_from", "preferred_to", "contact_name", "contact_phone"]) values[k] = String(fd.get(k) ?? "");
    setBusy(true);
    const res = await saveOrSubmitRequest(getRequestsRepository(), values, files.map((f) => ({ name: f.name, type: f.type, size: f.size, data: f })), mode, draftId);
    setBusy(false);
    if (!res.ok) {
      setErrors(res.errors ?? {});
      setMessage(res.message ? { tone: "error", text: res.message } : res.errors ? { tone: "error", text: "Please fix the highlighted fields." } : null);
      return;
    }
    setErrors({});
    setDraftId(res.id);
    if (res.submitted) { router.push("/portal/requests"); return; }
    setMessage({ tone: "ok", text: res.uploadWarnings.length ? `Draft saved. ${res.uploadWarnings.join(" ")}` : "Draft saved. You can finish it later." });
  }

  const onSubmit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); void run(e.currentTarget, "submit"); };
  const err = (k: string) => (errors[k] ? { "aria-invalid": true as const, "aria-describedby": `${k}-error` } : {});

  if (properties.length === 0) {
    return <Card><p className="font-semibold">Add a property first.</p><p className="mt-1 text-muted-foreground">We need to know where the work is. Add an address under Properties, then come back.</p></Card>;
  }

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-2xl space-y-5">
      <Card className="space-y-4">
        <h2 className="text-lg font-semibold">1. What needs fixing?</h2>
        <Field id="category_id" label="Service" error={errors.category_id}>
          <select id="category_id" name="category_id" defaultValue="" className={selectCls} {...err("category_id")}>
            <option value="" disabled>Choose a service</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field id="property_id" label="Property" error={errors.property_id}>
          <select id="property_id" name="property_id" defaultValue={properties.length === 1 ? properties[0]?.id : ""} className={selectCls} {...err("property_id")}>
            <option value="" disabled>Choose a property</option>
            {properties.map((p) => <option key={p.id} value={p.id}>{p.label} — {p.address}</option>)}
          </select>
        </Field>
        <Field id="title" label="Short title" error={errors.title} hint="For example: Leaking kitchen sink">
          <Input id="title" name="title" maxLength={120} {...err("title")} />
        </Field>
        <Field id="description" label="Details (optional)" error={errors.description} hint="Anything we should know: what you need, where, colours, size, since when...">
          <textarea id="description" name="description" rows={5} maxLength={4000} className="w-full rounded-md border-2 border-input bg-card p-3 text-base aria-[invalid=true]:border-destructive" {...err("description")} />
        </Field>
        <Field id="urgency" label="How urgent is it?">
          <select id="urgency" name="urgency" defaultValue="normal" className={selectCls}>
            <option value="normal">Normal</option>
            <option value="urgent">Urgent</option>
          </select>
        </Field>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg font-semibold">2. Photos</h2>
        <Field id="files" label="Add photos or a PDF (optional)" hint={`Up to ${ATTACHMENT_MAX_COUNT} files, 10 MB each. Photos help us quote faster.`} error={fileNote ?? undefined}>
          <Input id="files" type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => onFiles(e.target.files)} className="py-2" />
        </Field>
        {files.length ? <ul className="list-disc pl-5 text-sm">{files.map((f) => <li key={f.name}>{f.name}</li>)}</ul> : null}
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg font-semibold">3. When and who?</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="preferred_from" label="Preferred from" error={errors.preferred_from}><Input id="preferred_from" name="preferred_from" type="date" {...err("preferred_from")} /></Field>
          <Field id="preferred_to" label="Preferred until" error={errors.preferred_to}><Input id="preferred_to" name="preferred_to" type="date" {...err("preferred_to")} /></Field>
          <Field id="contact_name" label="Contact person on site (optional)" error={errors.contact_name}><Input id="contact_name" name="contact_name" autoComplete="name" /></Field>
          <Field id="contact_phone" label="Contact phone (optional)" error={errors.contact_phone}><Input id="contact_phone" name="contact_phone" type="tel" autoComplete="tel" {...err("contact_phone")} /></Field>
        </div>
      </Card>

      {message ? (
        <p role={message.tone === "error" ? "alert" : "status"} className={message.tone === "error" ? "rounded-md bg-secondary p-3 font-medium text-destructive" : "rounded-md bg-secondary p-3 font-medium text-success"}>{message.text}</p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="accent" disabled={busy}>{busy ? "Please wait…" : "Submit request"}</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={(e) => { const f = e.currentTarget.form; if (f) void run(f, "draft"); }}>Save draft</Button>
      </div>
    </form>
  );
}
