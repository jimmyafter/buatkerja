"use client";
import { usePathname } from "next/navigation";
import { ContactButtons } from "@/components/ui/contact-buttons";
import { SUPPORT_PHONE } from "@/lib/phone";

const SECTIONS = ["/portal/invoices", "/portal/requests", "/portal/bookings", "/portal/quotations"];

/** A slim "Need help?" strip at the top of the customer's invoice, request, booking and quotation screens. */
export function HelpBar() {
  const path = usePathname();
  if (!SECTIONS.some((s) => path === s || path.startsWith(`${s}/`))) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl bg-highlight px-3 py-1.5 text-sm">
      <span className="font-semibold">Need help? <span className="font-medium">{SUPPORT_PHONE}</span></span>
      <ContactButtons phone={SUPPORT_PHONE} showNumber={false} />
    </div>
  );
}
