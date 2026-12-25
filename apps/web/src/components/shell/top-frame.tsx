"use client";
import { usePathname } from "next/navigation";
import { HomeBackdrop } from "@/components/offers/home-backdrop";
import { cn } from "@/lib/utils";

/** The "Signed in as" strip. On the customer Home it goes clear so the yellow pattern shows through it. */
export function TopFrame({ children }: { children: React.ReactNode }) {
  const home = usePathname() === "/portal";
  return (
    <>
      {home ? <HomeBackdrop /> : null}
      <div className={cn("flex items-center justify-between gap-3 border-b px-5 py-2 text-sm", home && "border-transparent")}>{children}</div>
    </>
  );
}
