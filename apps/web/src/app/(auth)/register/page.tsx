import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = { title: "Create your account" };

export default function Page() {
  return (
    <>
      <h1 className="mb-1 text-3xl font-bold tracking-tight">Create your account</h1>
      <p className="mb-6 text-muted-foreground">For homeowners and businesses.</p>
      <AuthForm mode="register" />
    </>
  );
}
