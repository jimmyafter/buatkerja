import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = { title: "Sign in" };

export default function Page() {
  return (
    <>
      <h1 className="mb-1 text-3xl font-bold tracking-tight">Sign in</h1>
      <p className="mb-6 text-muted-foreground">Welcome back.</p>
      <AuthForm mode="login" />
    </>
  );
}
