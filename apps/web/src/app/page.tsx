import { Wrench, ShieldCheck, ClipboardCheck } from "lucide-react";

/**
 * Home page. Sign-in and account links lead to the real sign-in; request links are added
 * with the authentication step (plan phase 2), so nothing here points at a missing page.
 */
export default function HomePage() {
  return (
    <main>
      <section className="bg-brand-yellow text-accent-foreground">
        <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-16 sm:py-24">
          <p className="text-sm font-semibold tracking-wide uppercase">buatkerja.my</p>
          <h1 className="max-w-2xl text-4xl leading-tight font-extrabold sm:text-5xl">
            Home repairs, quoted clearly and done properly.
          </h1>
          <p className="max-w-xl text-lg">
            One company manages your request, quotation, booking, work and invoice, from first
            message to final payment.
          </p>
          <div className="mt-2 flex flex-wrap gap-3">
            <a href="/login" className="inline-flex items-center rounded-md bg-brand-ink px-4 py-2.5 text-sm font-semibold text-primary-foreground">
              Sign in
            </a>
            <a href="/register" className="inline-flex items-center rounded-md border-2 border-brand-ink px-4 py-2.5 text-sm font-semibold">
              Create an account
            </a>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-5xl gap-8 px-4 py-14 sm:grid-cols-3">
        {[
          { icon: ClipboardCheck, title: "Clear quotations", text: "Every price is agreed with you before work starts." },
          { icon: Wrench, title: "Our own trusted team", text: "Employees and vetted partners, assigned by us." },
          { icon: ShieldCheck, title: "Checked and recorded", text: "Photos and supervisor checks on every job." },
        ].map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex flex-col gap-2">
            <Icon aria-hidden className="size-8" />
            <h2 className="text-xl font-bold">{title}</h2>
            <p className="text-muted-foreground">{text}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
