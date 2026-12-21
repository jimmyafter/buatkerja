import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-accent p-10 text-accent-foreground lg:flex">
        <Link href="/" className="text-2xl font-bold">buatkerja</Link>
        <div>
          <p className="text-4xl font-bold leading-tight">Home repairs, handled end to end.</p>
          <p className="mt-3 max-w-md text-lg">Request a repair, review a clear quotation, and track the job until it is done.</p>
        </div>
        <p className="text-sm">Malaysia</p>
      </aside>
      <div className="flex flex-col lg:contents">
        <header className="bg-accent px-7 pb-8 pt-12 text-accent-foreground lg:hidden">
          <Link href="/" aria-label="BuatKerja home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-mark.svg" alt="" className="size-12" />
          </Link>
          <p className="mt-5 text-3xl font-bold leading-tight">Home repairs, sorted.</p>
          <p className="mt-2 text-base">Request, approve and track work on your home or business.</p>
        </header>
        <main className="-mt-4 flex flex-1 items-start justify-center rounded-t-3xl bg-background p-6 lg:mt-0 lg:items-center lg:rounded-none">
          <div className="w-full max-w-md">{children}</div>
        </main>
      </div>
    </div>
  );
}
