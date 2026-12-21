import Link from "next/link";
import { AREAS, type AreaKey } from "@/lib/nav";
import { BottomNav, SideNav } from "./nav-links";

/** Layout shared by /portal, /admin and /work: sidebar on desktop, bottom bar on mobile. */
export function AppShell({ area, children }: { area: AreaKey; children: React.ReactNode }) {
  const cfg = AREAS[area];
  const roots = [`/${area}`];
  return (
    <div className="min-h-dvh bg-secondary lg:p-4">
      <div className="mx-auto flex min-h-dvh max-w-7xl overflow-hidden bg-background lg:min-h-[calc(100dvh-2rem)] lg:rounded-3xl lg:border">
        <aside className="hidden w-64 shrink-0 flex-col gap-6 border-r p-5 lg:flex">
          <Link href="/" className="flex items-center gap-2 text-xl font-bold">
            <span aria-hidden className="flex size-9 items-center justify-center rounded-xl bg-accent text-base font-bold text-accent-foreground">B</span>
            BuatKerja
          </Link>
          <SideNav items={cfg.items} roots={roots} />
          <div className="mt-auto rounded-2xl bg-secondary p-4 text-sm text-muted-foreground">
            <p className="font-semibold text-foreground">Need a hand?</p>
            <p className="mt-1">Contact the company from Support.</p>
          </div>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
          <div role="status" className="bg-highlight px-5 py-2 text-sm font-medium">
            Not connected to the database yet. Nothing on this screen is real data.
          </div>
          <main className="flex-1 p-5 lg:p-8">{children}</main>
        </div>
      </div>
      <BottomNav items={cfg.items} roots={roots} />
    </div>
  );
}

export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="mb-6">
      <h1 className="text-2xl font-bold tracking-tight lg:text-3xl">{title}</h1>
      {subtitle ? <p className="mt-1 text-muted-foreground">{subtitle}</p> : null}
    </header>
  );
}
