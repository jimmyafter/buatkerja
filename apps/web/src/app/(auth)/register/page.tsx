import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = { title: "Create your account" };

export default async function Page() {
  const { t } = await getT();
  return (
    <>
      <h1 className="mb-1 text-3xl font-bold tracking-tight">{t("Create your account")}</h1>
      <p className="mb-6 text-muted-foreground">{t("For homeowners and businesses.")}</p>
      <AuthForm mode="register" />
    </>
  );
}
