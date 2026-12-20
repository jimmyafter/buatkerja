import { cn } from "@/lib/utils";

export type Tone = "success" | "warning" | "danger" | "neutral";
const map: Record<Tone, string> = {
  success: "bg-secondary text-success",
  warning: "bg-warning-background text-warning",
  danger: "bg-secondary text-destructive",
  neutral: "bg-secondary text-foreground",
};
/** Status is always text + colour (never colour alone). */
export function StatusBadge({ tone = "neutral", children }: { tone?: Tone; children: React.ReactNode }) {
  return <span className={cn("inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold", map[tone])}>{children}</span>;
}
