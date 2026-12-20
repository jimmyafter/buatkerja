import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-2xl border bg-card p-5 text-card-foreground", className)} {...props} />;
}

type Tone = "yellow" | "tint" | "ink" | "plain";
const tones: Record<Tone, string> = {
  yellow: "bg-accent text-accent-foreground border-transparent",
  tint: "bg-highlight text-foreground border-transparent",
  ink: "bg-primary text-primary-foreground border-transparent",
  plain: "bg-card text-card-foreground",
};

/** Big headline-number card (reference style). `value` is a string so an unconnected state can show "—". */
export function StatCard({ label, value, hint, tone = "plain" }: { label: string; value: string; hint?: string; tone?: Tone }) {
  return (
    <div className={cn("flex min-h-36 flex-col justify-between rounded-2xl border p-5", tones[tone])}>
      <p className="text-sm font-medium">{label}</p>
      <div>
        <p className="text-4xl font-semibold tracking-tight">{value}</p>
        {hint ? <p className={cn("mt-1 text-sm", tone === "ink" ? "text-primary-foreground" : "text-muted-foreground")}>{hint}</p> : null}
      </div>
    </div>
  );
}
