import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ deleted?: string }>;
}) {
  const { deleted } = await searchParams;
  return (
    <>
      <h1 className="mb-1 text-3xl font-bold tracking-tight">Sign in</h1>
      <p className="mb-6 text-muted-foreground">Welcome back.</p>
      {deleted ? (
        <p role="status" className="mb-4 rounded-md bg-secondary p-3 text-sm font-medium">
          Your account was deleted. Thank you for using BuatKerja.
        </p>
      ) : null}
      <AuthForm mode="login" />
    </>
  );
}
