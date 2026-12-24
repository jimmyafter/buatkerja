"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { useT } from "@/lib/i18n/context";
import { SignOutButton } from "@/components/shell/user-strip";

const PHONE = /^\+?[0-9 -]{8,16}$/;

/** Shown once to customers who signed in with Google and have no mobile number yet. */
export function PhoneGate({ userId, name }: { userId: string; name: string }) {
  const router = useRouter();
  const { t } = useT();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = String(new FormData(e.currentTarget).get("phone") ?? "").trim();
    if (!PHONE.test(value)) {
      setError(t("Enter a valid mobile number, e.g. 012-345 6789"));
      return;
    }
    setBusy(true);
    setError(null);
    const { error: err } = await createBrowserSupabase()
      .from("profiles")
      .update({ phone: value })
      .eq("id", userId);
    if (err) {
      setBusy(false);
      setError(t("Could not save. Please try again."));
      return;
    }
    router.refresh();
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          {name ? t("Welcome, {name}", { name }) : t("Welcome")}
        </h1>
        <p className="mt-1 text-muted-foreground">
          {t("One last step. Add your mobile number so our team can reach you about your jobs by WhatsApp or call.")}
        </p>
      </div>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Field id="phone" label={t("Mobile number")} error={error ?? undefined} hint={t("e.g. 012-345 6789")}>
          <Input id="phone" name="phone" type="tel" autoComplete="tel" aria-invalid={error ? true : undefined} />
        </Field>
        <Button type="submit" variant="accent" className="w-full" disabled={busy}>
          {busy ? t("Please wait…") : t("Continue")}
        </Button>
      </form>
      <div className="text-center">
        <SignOutButton />
      </div>
    </div>
  );
}
