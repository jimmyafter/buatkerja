"use client";
import { usePathname } from "next/navigation";
import { ContactButtons } from "@/components/ui/contact-buttons";
import { useT } from "@/lib/i18n/context";
import { SUPPORT_PHONE } from "@/lib/phone";

const SECTIONS = ["/portal/invoices", "/portal/requests", "/portal/bookings", "/portal/quotations"];

/** A slim "Need help?" strip at the top of the customer's invoice, request, booking and quotation screens. */
export function HelpBar() {
  const path = usePathname();
  const { t } = useT();
  if (!SECTIONS.some((s) => path === s || path.startsWith(`${s}/`))) return null;
  return (
    <div className="mb-4 flex items-center justify-between gap-2 rounded-xl bg-highlight px-3 py-1.5 text-sm">
      <span className="whitespace-nowrap font-semibold">{t("Need help?")} <span className="hidden font-medium sm:inline">{SUPPORT_PHONE}</span></span>
      <ContactButtons phone={SUPPORT_PHONE} showNumber={false} className="flex-nowrap gap-1.5" />
    </div>
  );
}
