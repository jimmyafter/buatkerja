"use client";
import { useState } from "react";
import { useT } from "@/lib/i18n/context";

/** A small "Copy" button for values people paste into their bank app. */
export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const { t } = useT();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={`${t(label)} ${value}`}
      onClick={() => {
        void navigator.clipboard.writeText(value).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        });
      }}
      className="ml-2 inline-flex min-h-9 items-center rounded-full border-2 border-input bg-card px-3 text-sm font-semibold hover:bg-secondary"
    >
      {done ? t("Copied") : t(label)}
    </button>
  );
}
