"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { getWorkforceRepository } from "@/lib/repositories";

/** Add an outsourcing partner. It starts as "waiting for approval"; approve it with a contract end date on the Workers page. */
export function PartnerForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    const phone = v("phone");
    if (v("contact").length < 2) return setError("Enter the contact person's name.");
    if (phone && !/^\+?[0-9 -]{8,16}$/.test(phone)) return setError("Enter a valid phone number, e.g. 012-345 6789.");
    setError(null);
    setBusy(true);
    const res = await getWorkforceRepository().addPartner({
      name: v("name") || v("contact"),
      ...(v("ssm") ? { ssmRegistrationNo: v("ssm") } : {}),
      contactName: v("contact"),
      ...(phone ? { contactPhone: phone } : {}),
    });
    setBusy(false);
    if (!res.ok) return setError(res.error.message);
    router.push("/admin/workers");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-xl space-y-4">
      <Field id="contact" label="Contact person"><Input id="contact" name="contact" autoComplete="off" /></Field>
      <Field id="phone" label="Contact phone (optional)"><Input id="phone" name="phone" type="tel" autoComplete="off" /></Field>
      <Field id="name" label="Company name (optional)" hint="If left empty, the contact person's name is used."><Input id="name" name="name" autoComplete="off" /></Field>
      <Field id="ssm" label="SSM registration no. (optional)"><Input id="ssm" name="ssm" autoComplete="off" /></Field>
      {error ? <p role="alert" className="text-sm font-medium text-destructive">{error}</p> : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="accent" disabled={busy}>{busy ? "Saving…" : "Add partner"}</Button>
        <Link className="font-semibold underline" href="/admin/workers">Cancel</Link>
      </div>
    </form>
  );
}
