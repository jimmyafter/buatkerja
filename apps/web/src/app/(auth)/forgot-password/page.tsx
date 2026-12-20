import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = { title: "Reset your password" };

export default function Page() {
  return (
    <>
      <h1 className="mb-1 text-3xl font-bold tracking-tight">Reset your password</h1>
      <p className="mb-6 text-muted-foreground">We will email you a link.</p>
      <AuthForm mode="forgot" />
    </>
  );
}
