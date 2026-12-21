"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { createBrowserSupabase } from "@/lib/supabase/browser";

export function ResetPasswordForm() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? "");
    if (password.length < 10) return setError("Use at least 10 characters.");
    if (password !== String(form.get("confirm") ?? ""))
      return setError("The two passwords do not match.");
    setError(null);
    setBusy(true);
    const { error: err } = await createBrowserSupabase().auth.updateUser({
      password,
    });
    if (err) {
      setBusy(false);
      return setError(
        "We could not change your password. The link may have expired. Request a new one.",
      );
    }
    window.location.assign("/login");
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <Field id="password" label="New password">
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
        />
      </Field>
      <Field id="confirm" label="Repeat new password">
        <Input
          id="confirm"
          name="confirm"
          type="password"
          autoComplete="new-password"
        />
      </Field>
      {error ? (
        <p
          role="alert"
          className="rounded-md bg-secondary p-3 text-sm font-medium text-destructive"
        >
          {error}
        </p>
      ) : null}
      <Button type="submit" variant="accent" className="w-full" disabled={busy}>
        {busy ? "Please wait…" : "Save new password"}
      </Button>
    </form>
  );
}
