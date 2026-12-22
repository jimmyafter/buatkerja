import type { InvoiceStatus } from "@buatkerja/db-types";
import type { Tone } from "@/components/ui/status-badge";

export const INVOICE_STATUS: Record<
  InvoiceStatus,
  { label: string; tone: Tone }
> = {
  draft: { label: "Draft", tone: "neutral" },
  issued: { label: "Unpaid", tone: "warning" },
  partially_paid: { label: "Part paid", tone: "warning" },
  paid: { label: "Paid", tone: "success" },
  void: { label: "Void", tone: "neutral" },
};
