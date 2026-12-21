"use client";
import { LogOut } from "lucide-react";
import { createBrowserSupabase } from "@/lib/supabase/browser";

export function SignOutButton() {
  return (
    <button
      type="button"
      onClick={async () => {
        await createBrowserSupabase().auth.signOut();
        window.location.assign("/login");
      }}
      className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-semibold hover:bg-secondary"
    >
      <LogOut className="size-4" aria-hidden /> Sign out
    </button>
  );
}
