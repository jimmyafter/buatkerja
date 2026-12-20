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
      <main className="flex items-center justify-center p-6">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
