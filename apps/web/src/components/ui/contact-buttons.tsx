"use client";
import { MessageCircle, Phone } from "lucide-react";
import { useT } from "@/lib/i18n/context";
import { telHref, whatsappHref } from "@/lib/phone";
import { cn } from "@/lib/utils";

/** Call and WhatsApp buttons for a phone number. Shows nothing when there is no number. */
export function ContactButtons({
  phone,
  className,
  showNumber = true,
}: {
  phone: string | null | undefined;
  className?: string;
  showNumber?: boolean;
}) {
  const { t } = useT();
  if (!phone?.trim()) return null;
  const btn =
    "inline-flex min-h-9 items-center gap-1.5 rounded-full border bg-card px-3 text-sm font-semibold hover:bg-secondary";
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-2", className)}>
      {showNumber ? <span className="font-medium">{phone}</span> : null}
      <a href={telHref(phone)} className={btn} aria-label={`${t("Call")} ${phone}`}>
        <Phone aria-hidden className="size-4" /> {t("Call")}
      </a>
      <a
        href={whatsappHref(phone)}
        target="_blank"
        rel="noopener noreferrer"
        className={btn}
        aria-label={`WhatsApp ${phone}`}
      >
        <MessageCircle aria-hidden className="size-4 text-success" /> WhatsApp
      </a>
    </span>
  );
}
