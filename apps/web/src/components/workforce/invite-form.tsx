"use client";
import { useState, type FormEvent } from "react";
import type { WorkerType } from "@buatkerja/db-types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { getWorkforceRepository } from "@/lib/repositories";
import { whatsappHref } from "@/lib/phone";
import { useRouter } from "next/navigation";

/** Office form: create a one-time sign-up link for a new worker, then copy it or send it on WhatsApp. */
export function InviteForm({ partners, categories }: { partners: { id: string; name: string }[]; categories: { id: string; name: string }[] }) {
  const router = useRouter();
  const [type, setType] = useState<WorkerType>("employee");
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [made, setMade] = useState<{ name: string; phone: string; link: string } | null>(null);
  const [copied, setCopied] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get("name") ?? "").trim();
    const phone = String(f.get("phone") ?? "").trim();
    const partnerId = String(f.get("partner") ?? "");
    if (name.length < 2) return setError("Enter the Pro's name.");
    if (phone && !/^\+?[0-9 -]{8,16}$/.test(phone)) return setError("Enter a valid mobile number, e.g. 012-345 6789.");
    if (type === "outsourced" && !partnerId) return setError("Choose the outsourcing partner.");
    setError(null);
    setBusy(true);
    const res = await getWorkforceRepository().createInvite({
      fullName: name,
      ...(phone ? { phone } : {}),
      workerType: type,
      ...(type === "outsourced" ? { partnerId } : {}),
      categoryIds: picked,
    });
    setBusy(false);
    if (!res.ok) return setError(res.error.message);
    setMade({ name, phone, link: `${window.location.origin}/join/${res.data}` });
    router.refresh();
  }

  if (made) {
    const text = `Hi ${made.name}, you have been invited to join buatkerja as a Pro. Open this link to set up your account (valid for 7 days, works once): ${made.link}`;
    const wa = made.phone ? `${whatsappHref(made.phone)}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`;
    return (
      <Card className="space-y-3">
        <p className="font-semibold">Invite ready for {made.name}</p>
        <p className="text-sm text-muted-foreground">Send this link to the Pro. It works once and expires in 7 days. It is shown only now, so copy or send it before leaving this page.</p>
        <p className="break-all rounded-md bg-muted p-3 text-sm">{made.link}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="accent" onClick={() => { void navigator.clipboard.writeText(made.link).then(() => setCopied(true)); }}>{copied ? "Copied" : "Copy link"}</Button>
          <a href={wa} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center rounded-full border bg-card px-5 font-semibold hover:bg-secondary">Send on WhatsApp</a>
          <Button variant="outline" onClick={() => { setMade(null); setPicked([]); setCopied(false); }}>Invite another</Button>
        </div>
      </Card>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-xl space-y-4">
      <Field id="name" label="Pro's name"><Input id="name" name="name" autoComplete="off" /></Field>
      <Field id="phone" label="Mobile number (optional)" hint="Used to open WhatsApp with the link ready to send."><Input id="phone" name="phone" type="tel" autoComplete="off" /></Field>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">Type</legend>
        {(["employee", "outsourced"] as const).map((t) => (
          <label key={t} className="flex min-h-11 items-center gap-3 rounded-xl border bg-card px-4">
            <input type="radio" name="type" checked={type === t} onChange={() => setType(t)} />
            <span>{t === "employee" ? "Our employee" : "From an outsourcing partner"}</span>
          </label>
        ))}
      </fieldset>
      {type === "outsourced" && partners.length === 0 ? (
        <p className="rounded-md bg-highlight p-3 text-sm font-semibold">There are no approved outsourcing partners yet, so nobody can be invited from a partner. Choose &quot;Our employee&quot; for now.</p>
      ) : type === "outsourced" ? (
        <Field id="partner" label="Partner">
          <select id="partner" name="partner" className="min-h-11 w-full rounded-md border-2 border-input bg-card px-3 text-base" defaultValue="">
            <option value="" disabled>Choose a partner</option>
            {partners.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </Field>
      ) : null}
      {categories.length ? (
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">Skills (optional)</legend>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => {
              const on = picked.includes(c.id);
              return (
                <button key={c.id} type="button" aria-pressed={on} onClick={() => setPicked(on ? picked.filter((x) => x !== c.id) : [...picked, c.id])} className={`min-h-10 rounded-full border px-4 text-sm font-semibold ${on ? "bg-accent text-accent-foreground" : "bg-card"}`}>{c.name}</button>
              );
            })}
          </div>
        </fieldset>
      ) : null}
      {error ? <p role="alert" className="text-sm font-medium text-destructive">{error}</p> : null}
      <Button type="submit" variant="accent" disabled={busy}>{busy ? "Creating…" : "Create invite link"}</Button>
    </form>
  );
}
