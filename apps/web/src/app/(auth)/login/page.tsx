import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ deleted?: string }>;
}) {
  const { deleted } = await searchParams;
  const { t } = await getT();
  return (
    <>
      <h1 className="mb-1 text-3xl font-bold tracking-tight">{t("Sign in")}</h1>
      <p className="mb-6 text-muted-foreground">{t("Welcome back.")}</p>
      {deleted ? (
        <p role="status" className="mb-4 rounded-md bg-secondary p-3 text-sm font-medium">
          {t("Your account was deleted. Thank you for using BuatKerja.")}
        </p>
      ) : null}
      <AuthForm mode="login" />
    </>
  );
}
