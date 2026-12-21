import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = { title: "Choose a new password" };

export default function Page() {
  return (
    <>
      <h1 className="mb-1 text-3xl font-bold tracking-tight">
        Choose a new password
      </h1>
      <p className="mb-6 text-muted-foreground">Use at least 10 characters.</p>
      <ResetPasswordForm />
    </>
  );
}
