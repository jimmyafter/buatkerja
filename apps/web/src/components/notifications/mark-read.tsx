"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { useT } from "@/lib/i18n/context";

export function MarkAllRead({ disabled }: { disabled: boolean }) {
  const router = useRouter();
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={disabled || busy}
      onClick={async () => {
        setBusy(true);
        await createBrowserSupabase()
          .from("notifications")
          .update({ read_at: new Date().toISOString() })
          .is("read_at", null);
        setBusy(false);
        router.refresh();
      }}
      className="rounded-md border px-3 py-1.5 text-sm font-semibold hover:bg-secondary disabled:opacity-50"
    >
      {t("Mark all as read")}
    </button>
  );
}

/** Link that marks one note read, then goes to it. */
export function NoteLink({
  id,
  href,
  unread,
  children,
}: {
  id: string;
  href: string;
  unread: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  return (
    <a
      href={href}
      onClick={async (e) => {
        if (!unread) return;
        e.preventDefault();
        await createBrowserSupabase()
          .from("notifications")
          .update({ read_at: new Date().toISOString() })
          .eq("id", id);
        router.push(href);
      }}
      className="block"
    >
      {children}
    </a>
  );
}
