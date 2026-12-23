"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { MY_STATES } from "@buatkerja/validation";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { getRequestsRepository } from "@/lib/repositories";

const selectCls = "min-h-12 w-full rounded-xl border bg-card px-3";
const label = (s: string) => s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

/** Staff: start a request for a customer who has no sign-in yet, then carry on to the quotation. */
export function AssistedRequestForm({ categories }: { categories: { id: string; name: string }[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    if (v("name").length < 2) return setError("Enter the customer's name.");
    if (!/^\+?[0-9 -]{8,16}$/.test(v("phone"))) return setError("Enter a valid mobile number, e.g. 012-345 6789.");
    if (!v("category")) return setError("Choose the type of job.");
    if (v("title").length < 3) return setError("Describe the job in a few words.");
    if (v("address1").length < 3 || v("city").length < 2) return setError("Enter the job address.");
    if (!/^[0-9]{5}$/.test(v("postcode"))) return setError("Enter the 5-digit postcode.");
    if (!v("state")) return setError("Choose the state.");
    setError(null);
    setBusy(true);
    const res = await getRequestsRepository().createAssistedRequest({
      name: v("name"),
      phone: v("phone"),
      categoryId: v("category"),
      title: v("title"),
      ...(v("description") ? { description: v("description") } : {}),
      address1: v("address1"),
      city: v("city"),
      state: v("state"),
      postcode: v("postcode"),
    });
    setBusy(false);
    if (!res.ok) return setError(res.error.message);
    router.push(`/admin/quotations/${res.data}`);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-xl space-y-4">
      <Field id="name" label="Customer name"><Input id="name" name="name" autoComplete="off" /></Field>
      <Field id="phone" label="Mobile number" hint="The quotation link is sent here on WhatsApp."><Input id="phone" name="phone" type="tel" autoComplete="off" /></Field>
      <Field id="category" label="Type of job">
        <select id="category" name="category" defaultValue="" className={selectCls}>
          <option value="" disabled>Choose a type</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <Field id="title" label="What is the job?"><Input id="title" name="title" autoComplete="off" /></Field>
      <Field id="description" label="Details (optional)"><Input id="description" name="description" autoComplete="off" /></Field>
      <Field id="address1" label="Job address"><Input id="address1" name="address1" autoComplete="off" /></Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field id="city" label="City"><Input id="city" name="city" autoComplete="off" /></Field>
        <Field id="state" label="State">
          <select id="state" name="state" defaultValue="" className={selectCls}>
            <option value="" disabled>Choose</option>
            {MY_STATES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
          </select>
        </Field>
        <Field id="postcode" label="Postcode"><Input id="postcode" name="postcode" inputMode="numeric" autoComplete="off" /></Field>
      </div>
      {error ? <p role="alert" className="text-sm font-medium text-destructive">{error}</p> : null}
      <Button type="submit" variant="accent" disabled={busy}>{busy ? "Saving…" : "Continue to the quotation"}</Button>
    </form>
  );
}
