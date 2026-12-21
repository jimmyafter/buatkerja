import Link from "next/link";
import { AREAS, type AreaKey } from "@/lib/nav";
import { createServerSupabase } from "@/lib/supabase/server";
import { BottomNav, SideNav } from "./nav-links";
import { SignOutButton } from "./user-strip";

/** Layout shared by /portal, /admin and /work: sidebar on desktop, bottom bar on mobile. */
export async function AppShell({ area, children }: { area: AreaKey; children: React.ReactNode }) {
  const cfg = AREAS[area];
  const supabase = await createServerSupabase();
  const { data } = await supabase.auth.getUser();
  const { data: profile } = data.user
    ? await supabase.from("profiles").select("full_name, email").eq("id", data.user.id).maybeSingle()
    : { data: null };
  const roots = [`/${area}`];
  return (
    <div className="min-h-dvh bg-background">
      <div className="flex min-h-dvh w-full">
        <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 overflow-y-auto border-r bg-background p-5 lg:flex">
          <Link href="/" className="flex items-center gap-2 text-xl font-bold">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-mark.svg" alt="" className="h-9 w-auto" />
            BuatKerja
          </Link>
          <SideNav items={cfg.items} roots={roots} />
          <div className="mt-auto rounded-2xl bg-secondary p-4 text-sm text-muted-foreground">
            <p className="font-semibold text-foreground">Need a hand?</p>
            <p className="mt-1">Contact the company from Support.</p>
          </div>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
          <div className="flex items-center justify-between gap-3 border-b px-5 py-2 text-sm">
            <span className="min-w-0 truncate text-muted-foreground">
              Signed in as <span className="font-semibold text-foreground">{profile?.full_name || profile?.email || data.user?.email}</span>
            </span>
            <SignOutButton />
          </div>
          <div role="status" className="bg-highlight px-5 py-2 text-sm font-medium">
            Not connected to the database yet. Nothing on this screen is real data.
          </div>
          <main className="flex-1 p-5 lg:px-10 lg:py-8">{children}</main>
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
