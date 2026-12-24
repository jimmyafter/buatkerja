"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { ZodType, ZodTypeDef } from "zod";
import { Button } from "@/components/ui/button";
import { GoogleButton } from "./google-button";
import { Field, Input } from "@/components/ui/input";
import { getAuthClient, type AuthResult } from "@/lib/auth/auth-client";
import { parseForm, type FieldErrors } from "@/lib/auth/form-state";
import { safeNext } from "@/lib/auth/routing";
import { useT } from "@/lib/i18n/context";
import { forgotSchema, loginSchema, registerSchema } from "@buatkerja/validation";

type Mode = "login" | "register" | "forgot";
type FieldDef = { name: string; label: string; type: string; autoComplete: string; hint?: string };

const config: Record<Mode, { fields: FieldDef[]; submit: string; schema: ZodType<unknown, ZodTypeDef, unknown>; success?: string }> = {
  login: {
    submit: "Sign in",
    schema: loginSchema,
    fields: [
      { name: "email", label: "Email", type: "email", autoComplete: "email" },
      { name: "password", label: "Password", type: "password", autoComplete: "current-password" },
    ],
  },
  register: {
    submit: "Create account",
    schema: registerSchema,
    fields: [
      { name: "full_name", label: "Full name", type: "text", autoComplete: "name" },
      { name: "phone", label: "Mobile number", type: "tel", autoComplete: "tel", hint: "For WhatsApp and calls about your jobs, e.g. 012-345 6789." },
      { name: "email", label: "Email", type: "email", autoComplete: "email" },
      { name: "password", label: "Password", type: "password", autoComplete: "new-password", hint: "At least 10 characters." },
    ],
  },
  forgot: {
    submit: "Send reset link",
    schema: forgotSchema,
    success: "If that email has an account, a reset link is on its way.",
    fields: [{ name: "email", label: "Email", type: "email", autoComplete: "email" }],
  },
};

export function AuthForm({ mode, inviteToken, customerInviteToken, after, defaults }: { mode: Mode; inviteToken?: string; customerInviteToken?: string; after?: string; defaults?: Record<string, string> }) {
  const cfg = config[mode];
  const { t } = useT();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState<{ tone: "error" | "ok"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const values = Object.fromEntries(cfg.fields.map((f) => [f.name, String(form.get(f.name) ?? "")]));
    const parsed = parseForm(cfg.schema, values);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      setNotice(null);
      return;
    }
    setErrors({});
    setBusy(true);
    const client = getAuthClient();
    const data = parsed.data as never;
    const res: AuthResult =
      mode === "login" ? await client.signIn(data) : mode === "register" ? await client.signUp(
        inviteToken || customerInviteToken
          ? ({ ...(data as object), ...(inviteToken ? { invite_token: inviteToken } : {}), ...(customerInviteToken ? { customer_invite_token: customerInviteToken, next: after } : {}) } as never)
          : data,
      ) : await client.requestPasswordReset(data);
    if (res.ok && mode === "login") {
      // The proxy sends signed-in people from /login to the right area for their role.
      window.location.assign(safeNext(new URLSearchParams(window.location.search).get("next")) ?? "/login");
      return;
    }
    if (res.ok && mode === "register" && !res.message) {
      window.location.assign(after ?? "/login");
      return;
    }
    setBusy(false);
    setNotice(res.ok ? { tone: "ok", text: t(res.message ?? cfg.success ?? "Done.") } : { tone: "error", text: t(res.message) });
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {mode !== "forgot" && !inviteToken ? <GoogleButton next={after} /> : null}
      {cfg.fields.map((f) => (
        <Field key={f.name} id={f.name} label={t(f.label)} error={errors[f.name] ? t(errors[f.name]!) : undefined} {...(f.hint ? { hint: t(f.hint) } : {})}>
          <Input
            id={f.name}
            name={f.name}
            type={f.type}
            defaultValue={defaults?.[f.name]}
            autoComplete={f.autoComplete}
            aria-invalid={errors[f.name] ? true : undefined}
            aria-describedby={errors[f.name] ? `${f.name}-error` : undefined}
          />
        </Field>
      ))}
      {notice ? (
        <p role={notice.tone === "error" ? "alert" : "status"} className={notice.tone === "error" ? "rounded-md bg-secondary p-3 text-sm font-medium text-destructive" : "rounded-md bg-secondary p-3 text-sm font-medium text-success"}>
          {notice.text}
        </p>
      ) : null}
      <Button type="submit" variant="accent" className="w-full" disabled={busy}>{busy ? t("Please wait…") : t(cfg.submit)}</Button>
      <p className="text-center text-sm text-muted-foreground">
        {mode === "login" ? (
          <>
            <Link className="font-semibold underline" href="/forgot-password">{t("Forgot password?")}</Link> · <Link className="font-semibold underline" href="/register">{t("Create an account")}</Link>
          </>
        ) : (
          <>{t("Already have an account?")} <Link className="font-semibold underline" href="/login">{t("Sign in")}</Link></>
        )}
      </p>
    </form>
  );
}
