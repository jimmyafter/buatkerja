import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function Page() {
  const { t } = await getT();
  return (
    <>
      <h1 className="mb-1 text-3xl font-bold tracking-tight">
        {t("Choose a new password")}
      </h1>
      <p className="mb-6 text-muted-foreground">{t("Use at least 10 characters.")}</p>
      <ResetPasswordForm />
    </>
  );
}
