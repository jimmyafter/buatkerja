"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { customerAccountSchema, MY_STATES, PROPERTY_TYPES, propertySchema } from "@buatkerja/validation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { parseForm, type FieldErrors } from "@/lib/auth/form-state";
import { getAccountRepository } from "@/lib/repositories";
import { useT } from "@/lib/i18n/context";

const selectCls = "min-h-11 w-full rounded-md border-2 border-input bg-card px-3 text-base";
const label = (v: string) => v.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const val = (fd: FormData, k: string) => String(fd.get(k) ?? "");
const bad = (errors: FieldErrors, k: string) => (errors[k] ? { "aria-invalid": true as const, "aria-describedby": `${k}-error` } : {});

function Notice({ text }: { text: string | null }) {
  return text ? <p role="alert" className="rounded-md bg-secondary p-3 font-medium text-destructive">{text}</p> : null;
}

export function AccountSetupForm() {
  const router = useRouter();
  const { t } = useT();
  const [type, setType] = useState<"individual" | "business">("individual");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const raw: Record<string, string> = { account_type: type };
    for (const k of ["display_name", "company_name", "ssm_registration_no", "billing_email", "billing_address"]) raw[k] = val(fd, k);
    const parsed = parseForm(customerAccountSchema, Object.fromEntries(Object.entries(raw).filter(([, v]) => v !== "")));
    if (!parsed.ok) { setErrors(parsed.errors); setMsg(null); return; }
    setErrors({}); setBusy(true);
    const res = await getAccountRepository().createAccount(parsed.data);
    setBusy(false);
    if (!res.ok) { setMsg(t(res.error.message)); return; }
    router.push("/portal/properties");
  }

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-xl space-y-4">
      <Card className="space-y-4">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{t("I am a")}</legend>
          <div className="flex gap-3">
            {(["individual", "business"] as const).map((ty) => (
              <label key={ty} className="flex min-h-11 flex-1 cursor-pointer items-center gap-2 rounded-md border-2 px-3 font-medium has-[:checked]:border-primary has-[:checked]:bg-accent">
                <input type="radio" name="account_type" value={ty} checked={type === ty} onChange={() => setType(ty)} />
                {ty === "individual" ? t("Homeowner") : t("Business")}
              </label>
            ))}
          </div>
        </fieldset>
        <Field id="display_name" label={t("Your name")} error={errors.display_name ? t(errors.display_name) : undefined}><Input id="display_name" name="display_name" autoComplete="name" {...bad(errors, "display_name")} /></Field>
        {type === "business" ? (
          <>
            <Field id="company_name" label={t("Company name")} error={errors.company_name ? t(errors.company_name) : undefined}><Input id="company_name" name="company_name" {...bad(errors, "company_name")} /></Field>
            <Field id="ssm_registration_no" label={t("SSM registration no. (optional)")}><Input id="ssm_registration_no" name="ssm_registration_no" /></Field>
          </>
        ) : null}
        <Field id="billing_email" label={t("Billing email (optional)")} error={errors.billing_email ? t(errors.billing_email) : undefined}><Input id="billing_email" name="billing_email" type="email" {...bad(errors, "billing_email")} /></Field>
        <Field id="billing_address" label={t("Billing address (optional)")}><Input id="billing_address" name="billing_address" /></Field>
      </Card>
      <Notice text={msg} />
      <Button type="submit" variant="accent" disabled={busy}>{busy ? t("Please wait…") : t("Continue")}</Button>
    </form>
  );
}

export function PropertyForm({ onDone }: { onDone?: () => void }) {
  const router = useRouter();
  const { t } = useT();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const raw: Record<string, string> = {};
    for (const k of ["label", "property_type", "address_line1", "address_line2", "city", "state", "postcode", "access_notes"]) raw[k] = val(fd, k);
    const parsed = parseForm(propertySchema, Object.fromEntries(Object.entries(raw).filter(([, v]) => v !== "")));
    if (!parsed.ok) { setErrors(parsed.errors); setMsg(null); return; }
    setErrors({}); setBusy(true);
    const res = await getAccountRepository().saveProperty(parsed.data);
    setBusy(false);
    if (!res.ok) { setMsg(t(res.error.message)); return; }
    form.reset(); onDone?.(); router.refresh();
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="label" label={t("Name for this place")} error={errors.label ? t(errors.label) : undefined} hint={t("For example: Home, Shop lot")}><Input id="label" name="label" {...bad(errors, "label")} /></Field>
        <Field id="property_type" label={t("Type")}>
          <select id="property_type" name="property_type" defaultValue="landed_house" className={selectCls}>{PROPERTY_TYPES.map((ty) => <option key={ty} value={ty}>{t(label(ty))}</option>)}</select>
        </Field>
      </div>
      <Field id="address_line1" label={t("Street address")} error={errors.address_line1 ? t(errors.address_line1) : undefined}><Input id="address_line1" name="address_line1" autoComplete="address-line1" {...bad(errors, "address_line1")} /></Field>
      <Field id="address_line2" label={t("Unit, floor or building (optional)")}><Input id="address_line2" name="address_line2" autoComplete="address-line2" /></Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field id="city" label={t("City")} error={errors.city ? t(errors.city) : undefined}><Input id="city" name="city" autoComplete="address-level2" {...bad(errors, "city")} /></Field>
        <Field id="state" label={t("State")} error={errors.state ? t(errors.state) : undefined}>
          <select id="state" name="state" defaultValue="" className={selectCls} {...bad(errors, "state")}>
            <option value="" disabled>{t("Choose")}</option>{MY_STATES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
          </select>
        </Field>
        <Field id="postcode" label={t("Postcode")} error={errors.postcode ? t(errors.postcode) : undefined}><Input id="postcode" name="postcode" inputMode="numeric" maxLength={5} autoComplete="postal-code" {...bad(errors, "postcode")} /></Field>
      </div>
      <Field id="access_notes" label={t("Access notes (optional)")} hint={t("Gate code, guard house, parking, pets…")}><Input id="access_notes" name="access_notes" /></Field>
      <Notice text={msg} />
      <Button type="submit" variant="accent" disabled={busy}>{busy ? t("Please wait…") : t("Save property")}</Button>
    </form>
  );
}

export function ArchiveButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const { t } = useT();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <>
      <Button variant="outline" aria-label={`${t("Remove")} ${name}`} onClick={async () => {
        const res = await getAccountRepository().archiveProperty(id);
        if (!res.ok) setMsg(t(res.error.message)); else router.refresh();
      }}>{t("Remove")}</Button>
      <Notice text={msg} />
    </>
  );
}
