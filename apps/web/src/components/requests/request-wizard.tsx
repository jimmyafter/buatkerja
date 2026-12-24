"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  HardHat,
  Hammer,
  LayoutGrid,
  Paintbrush,
  Search,
  Snowflake,
  Sparkles,
  Trees,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { MY_STATES, propertySchema } from "@buatkerja/validation";
import {
  ATTACHMENT_MAX_COUNT,
  buildAnswerLines,
  buildDescription,
  buildTitle,
  checkAttachment,
  searchServices,
  type Category,
  type PropertyOption,
  type ServiceMatch,
  type ServiceQuestion,
  type WizardAnswers,
} from "@buatkerja/data";
import { AttachmentGallery } from "./attachment-gallery";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getAccountRepository, getRequestsRepository, todayMY } from "@/lib/repositories";
import { ensureAccount } from "@/lib/account/ensure-account";
import { saveOrSubmitRequest } from "@/lib/requests/submit-flow";
import { checkPromoCode, offerLabel, type PromoCheck } from "@/lib/campaigns";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { useT } from "@/lib/i18n/context";

const ICONS: Record<string, LucideIcon> = {
  paint: Paintbrush,
  clean: Sparkles,
  plumbing: Wrench,
  electrical: Zap,
  aircon: Snowflake,
  yard: Trees,
  tiling: LayoutGrid,
  repairs: Hammer,
};
const STEPS = ["What do you need?", "About the job", "Add photos", "Where and when", "Check and send"];
const TOTAL = STEPS.length;

function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-11 rounded-full border-2 px-4 text-sm font-semibold transition-colors ${on ? "border-primary bg-accent" : "border-border bg-card hover:bg-secondary"}`}
    >
      {children}
    </button>
  );
}

export function RequestWizard({ categories, properties, firstName = "" }: { categories: Category[]; properties: PropertyOption[]; firstName?: string }) {
  const router = useRouter();
  const { t } = useT();
  const [step, setStep] = useState(1);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [picked, setPicked] = useState(false);
  const [answers, setAnswers] = useState<WizardAnswers>({});
  const [photos, setPhotos] = useState<Record<number, File[]>>({});
  const [propertyId, setPropertyId] = useState(properties[0]?.id ?? "");
  const [adding, setAdding] = useState(properties.length === 0);
  const [addr, setAddr] = useState({ line1: "", postcode: "", city: "", state: "", label: "" });
  const [createdPropertyId, setCreatedPropertyId] = useState<string | null>(null);
  const [when, setWhen] = useState<"this_week" | "next_week" | "pick">("this_week");
  const [from, setFrom] = useState("");
  const [urgency, setUrgency] = useState<"normal" | "urgent">("normal");
  const [who, setWho] = useState<"me" | "other">("me");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [promo, setPromo] = useState("");
  const [promoInfo, setPromoInfo] = useState<PromoCheck | null>(null);
  const [promoBusy, setPromoBusy] = useState(false);
  const [note, setNote] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftId, setDraftId] = useState<string | undefined>();
  const [sent, setSent] = useState(false);
  const [count, setCount] = useState(3);
  const topRef = useRef<HTMLDivElement>(null);

  // After sending: a short thank-you screen, then Home.
  useEffect(() => {
    if (!sent) return;
    if (count <= 0) { router.replace("/portal/requests"); return; }
    const t = setTimeout(() => setCount((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [sent, count, router]);

  const category = categories.find((c) => c.id === categoryId) ?? null;
  const questions: ServiceQuestion[] = useMemo(() => category?.questions ?? [], [category]);
  const prompts = category?.photoPrompts ?? [];
  const matches: ServiceMatch[] = useMemo(() => searchServices(categories, text), [categories, text]);
  const lines = useMemo(() => buildAnswerLines(questions, answers), [questions, answers]);
  const previewMap = useMemo(() => {
    const m = new Map<File, string>();
    for (const f of Object.values(photos).flat()) m.set(f, URL.createObjectURL(f));
    return m;
  }, [photos]);
  const previews = useMemo(
    () =>
      Object.values(photos)
        .flat()
        .map((f, k) => ({ id: String(k), fileName: f.name, mimeType: f.type, url: previewMap.get(f) ?? "" })),
    [photos, previewMap],
  );
  useEffect(() => () => previewMap.forEach((u) => URL.revokeObjectURL(u)), [previewMap]);
  const allFiles = Object.entries(photos).flatMap(([i, fs]) => fs.map((f) => ({ f, label: prompts[Number(i)]?.label ?? "Photo" })));

  function go(n: number) {
    setError(null);
    setStep(n);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function chooseCategory(id: string, option?: { key: string; v: string }) {
    setCategoryId(id);
    setAnswers(option ? { [option.key]: [option.v] } : {});
    setPhotos({});
    setPicked(Boolean(option));
    go(2);
  }
  function setAnswer(q: ServiceQuestion, value: string) {
    setAnswers((a) => {
      const cur = a[q.key] ?? [];
      if (q.type === "multi") return { ...a, [q.key]: cur.includes(value) ? cur.filter((x) => x !== value) : [...cur, value] };
      return { ...a, [q.key]: cur[0] === value && !q.required ? [] : [value] };
    });
  }
  function addFiles(i: number, list: FileList | null) {
    const picked = Array.from(list ?? []);
    const bad = picked.map(checkAttachment).find((p) => p !== null);
    if (bad) { setError(t(bad)); return; }
    const total = allFiles.length + picked.length;
    if (total > ATTACHMENT_MAX_COUNT) { setError(t("Attach at most {n} files.", { n: ATTACHMENT_MAX_COUNT })); return; }
    setError(null);
    setPhotos((p) => ({ ...p, [i]: [...(p[i] ?? []), ...picked] }));
  }
  function dates(): { from?: string; to?: string } {
    const t = todayMY();
    if (when === "this_week") return { from: t, to: addDays(t, 6) };
    if (when === "next_week") return { from: addDays(t, 7), to: addDays(t, 13) };
    return from ? { from } : {};
  }
  function firstQuestionDone(): boolean {
    const first = questions.find((q) => q.required);
    return !first || (answers[first.key] ?? []).length > 0;
  }

  const stateLabel = (v: string) => v.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  function parseAddress() {
    return propertySchema.safeParse({
      label: addr.label.trim() || "Home",
      property_type: "other",
      address_line1: addr.line1,
      city: addr.city,
      state: addr.state,
      postcode: addr.postcode,
    });
  }
  /** The property to use: a saved one, or the address just typed (saved now, after making the account if needed). */
  async function resolveProperty(): Promise<{ id: string } | { error: string }> {
    if (!adding && propertyId) return { id: propertyId };
    if (createdPropertyId) return { id: createdPropertyId };
    if (!addr.line1.trim()) return { error: t("Please add the address on step 4 first, then save.") };
    const parsed = parseAddress();
    if (!parsed.success) return { error: t(parsed.error.issues[0]?.message ?? "Please check the address.") };
    const acc = await ensureAccount();
    if (!acc.ok) return { error: t(acc.message) };
    const saved = await getAccountRepository().saveProperty(parsed.data);
    if (!saved.ok) return { error: t(saved.error.message) };
    setCreatedPropertyId(saved.data.id);
    return { id: saved.data.id };
  }
  function addressText(): string {
    if (!adding) return properties.find((p) => p.id === propertyId)?.address ?? "";
    return [addr.line1, addr.postcode, addr.city, addr.state ? stateLabel(addr.state) : ""].filter(Boolean).join(", ");
  }
  function continueFrom4() {
    if (adding) {
      const parsed = parseAddress();
      if (!parsed.success) { setError(t(parsed.error.issues[0]?.message ?? "Please check the address.")); return; }
    }
    go(5);
  }

  async function applyPromo() {
    if (promo.trim().length < 3) return;
    setPromoBusy(true);
    setPromoInfo(await checkPromoCode(createBrowserSupabase(), promo));
    setPromoBusy(false);
  }

  async function save(mode: "draft" | "submit") {
    if (!category) return;
    setBusy(true);
    setError(null);
    const prop = await resolveProperty();
    if ("error" in prop) { setBusy(false); setError(prop.error); return; }
    const d = dates();
    const values: Record<string, string> = {
      category_id: category.id,
      property_id: prop.id,
      title: buildTitle(category.name, lines),
      description: buildDescription(note, lines),
      urgency,
      preferred_from: d.from ?? "",
      preferred_to: d.to ?? "",
      contact_name: who === "other" ? contactName : "",
      contact_phone: who === "other" ? contactPhone : "",
      promo_code: promoInfo?.ok ? promo.trim().toUpperCase() : "",
    };
    const files = allFiles.map(({ f, label }) => {
      const named = new File([f], `${label} - ${f.name}`, { type: f.type });
      return { name: named.name, type: named.type, size: named.size, data: named as Blob };
    });
    const res = await saveOrSubmitRequest(getRequestsRepository(), values, files, mode, draftId, lines);
    setBusy(false);
    if (!res.ok) {
      setError(t(res.message ?? (res.errors ? Object.values(res.errors)[0] ?? "Please check the details." : "Something went wrong.")));
      return;
    }
    setDraftId(res.id);
    if (mode === "submit") { setSent(true); return; }
    router.push("/portal/requests");
  }

  if (sent) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-accent px-8 text-center text-accent-foreground">
        {/* The Pro animation goes here. A Lottie file can replace this icon without changing anything else. */}
        <div data-slot="pro-animation" className="flex size-44 items-center justify-center rounded-full bg-white">
          <HardHat className="size-24" strokeWidth={1.5} aria-hidden />
        </div>
        <h1 className="mt-10 text-3xl font-extrabold tracking-tight">{t("We received your request")}</h1>
        <p className="mt-4 max-w-sm text-lg leading-relaxed">
          {t("Our team will serve you as fast as we can. Do check your quotations soon.")}
        </p>
        <button type="button" onClick={() => router.replace("/portal/requests")} className="mt-10 min-h-14 w-full max-w-sm rounded-2xl bg-black text-lg font-bold text-white">
          {t("Okay")}
        </button>
        <p className="mt-4 text-sm font-semibold" aria-live="polite">{t("Taking you to your requests in {n}…", { n: Math.max(count, 0) })}</p>
      </div>
    );
  }

  const tips = questions.flatMap((q) => (answers[q.key] ?? []).map((v) => q.options?.find((o) => o.v === v)?.tip).filter((t): t is string => Boolean(t)));

  return (
    <div ref={topRef} className="max-w-2xl scroll-mt-4 space-y-5 pb-28">
      <div>
        <div className="flex items-center justify-between text-sm font-semibold text-muted-foreground">
          <span>{t("Step {step} of {total}", { step, total: TOTAL })}</span>
          {step >= 2 && category ? (
            <button type="button" className="underline" disabled={busy} onClick={() => void save("draft")}>{t("Save and exit")}</button>
          ) : null}
        </div>
        <div className="mt-2 flex gap-1" aria-hidden>
          {STEPS.map((s, i) => (<span key={s} className={`h-1.5 flex-1 rounded-full ${i < step ? "bg-accent" : "bg-border"}`} />))}
        </div>
        <h2 className="mt-3 text-2xl font-bold tracking-tight">{step === 1 ? (firstName ? t("Hi {name} \u{1F44B}, what do you need today?", { name: firstName }) : t("Hi \u{1F44B}, what do you need today?")) : step === 2 && category ? t("About the {name} job", { name: t(category.name).toLowerCase() }) : t(STEPS[step - 1]!)}</h2>
      </div>

      {step === 1 ? (
        <div className="space-y-4">
          <div>
            <div className="flex items-center gap-2 rounded-xl border-2 border-primary bg-card px-3">
              <Search className="size-5 shrink-0" aria-hidden />
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={t("Type what is wrong, e.g. leaking tap")}
                aria-label={t("Type what is wrong")}
                className="min-h-12 w-full bg-transparent text-base outline-none"
              />
            </div>
            {text.trim().length >= 2 ? (
              <ul className="mt-2 overflow-hidden rounded-xl border-2 border-primary bg-card">
                {matches.map((m) => (
                  <li key={m.label} className="border-b last:border-0">
                    <button type="button" className="w-full px-3 py-3 text-left font-semibold hover:bg-secondary"
                      onClick={() => chooseCategory(m.categoryId, m.option && m.questionKey ? { key: m.questionKey, v: m.option } : undefined)}>
                      {m.option ? `${t(m.categoryName)}: ${t(m.option)}` : t(m.categoryName)}
                    </button>
                  </li>
                ))}
                <li className="px-3 py-3 text-sm text-muted-foreground">
                  {matches.length === 0 ? t("No match. Choose a service below.") : t("None of these? Choose a service below.")}
                </li>
              </ul>
            ) : null}
          </div>
          <p className="text-sm font-semibold text-muted-foreground">{t("or tap a service")}</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {categories.map((c) => {
              const Icon = ICONS[c.icon ?? ""] ?? Hammer;
              return (
                <button key={c.id} type="button" onClick={() => chooseCategory(c.id)}
                  className="flex min-h-28 flex-col items-center justify-center gap-2 rounded-2xl border-2 bg-card p-3 text-center font-semibold hover:border-primary hover:bg-accent/40">
                  <Icon className="size-8" aria-hidden />
                  <span className="text-sm">{t(c.name)}</span>
                </button>
              );
            })}
          </div>
          {(() => {
            const other = categories.find((c) => c.name === "House repairs");
            const key = other?.questions?.[0]?.key;
            return other && key ? (
              <button type="button" className="mx-auto block text-sm font-semibold underline" onClick={() => chooseCategory(other.id, { key, v: "Something else" })}>
                {t("Something else? Tell us")}
              </button>
            ) : null;
          })()}
        </div>
      ) : null}

      {step === 2 && category ? (
        <div className="space-y-5">
          {picked ? (
            <p className="rounded-xl bg-secondary p-3 text-sm font-medium">{t("We picked this from what you typed. Change anything that is not right.")}</p>
          ) : null}
          {questions.map((q) => (
            <div key={q.key} className="space-y-2">
              <p className="font-semibold">
                {t(q.label)}
                {q.type === "multi" ? <span className="ml-1 font-normal text-muted-foreground">({t("pick any")})</span> : null}
              </p>
              {q.type === "text" ? (
                <Input value={(answers[q.key] ?? [""])[0] ?? ""} onChange={(e) => setAnswers((a) => ({ ...a, [q.key]: [e.target.value] }))} />
              ) : (
                <div className="flex flex-wrap gap-2">
                  {(q.type === "count" ? ["1", "2", "3", "4", "5 or more"] : (q.options ?? []).map((o) => o.v)).map((v) => (
                    <Chip key={v} on={(answers[q.key] ?? []).includes(v)} onClick={() => setAnswer(q, v)}>{t(v)}</Chip>
                  ))}
                </div>
              )}
            </div>
          ))}
          {tips.map((tip) => (<p key={tip} className="rounded-xl bg-accent p-3 text-sm font-medium">{t(tip)}</p>))}
        </div>
      ) : null}

      {step === 3 && category ? (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">{t("Clear photos help us quote faster. Hold the phone steady and keep the light on. Photos are optional.")}</p>
          {prompts.length === 0 ? <p>{t("No photos needed for this service.")}</p> : null}
          {prompts.map((p, i) => {
            const files = photos[i] ?? [];
            return (
              <div key={p.label} className={`rounded-2xl border-2 p-4 ${files.length ? "border-primary bg-accent/30" : "border-dashed bg-card"}`}>
                <p className="font-semibold">{t(p.label)}</p>
                <p className="text-sm text-muted-foreground">{t(p.hint)}</p>
                {files.length ? (
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {files.map((f, k) => (
                      <li key={`${f.name}-${k}`} className="relative size-16 overflow-hidden rounded-lg border bg-muted">
                        {f.type.startsWith("image/") ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={previewMap.get(f)} alt={f.name} className="size-16 object-cover" />
                        ) : (
                          <span className="flex size-16 items-center justify-center text-xs font-semibold">PDF</span>
                        )}
                        <button type="button" aria-label={t("Remove")} className="absolute right-0.5 top-0.5 flex size-5 items-center justify-center rounded-full bg-black/70 text-xs font-bold text-white"
                          onClick={() => setPhotos((ph) => ({ ...ph, [i]: files.filter((_, j) => j !== k) }))}>
                          &times;
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  <label className="inline-flex min-h-11 cursor-pointer items-center rounded-md border-2 border-primary bg-card px-4 text-sm font-semibold hover:bg-secondary">
                    {t("Take photo")}
                    <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => { addFiles(i, e.target.files); e.target.value = ""; }} />
                  </label>
                  <label className="inline-flex min-h-11 cursor-pointer items-center rounded-md border-2 bg-card px-4 text-sm font-semibold hover:bg-secondary">
                    {t("Choose file")}
                    <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" multiple className="sr-only" onChange={(e) => { addFiles(i, e.target.files); e.target.value = ""; }} />
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {step === 4 ? (
        <div className="space-y-5">
          <div className="space-y-3">
            <p className="font-semibold">{adding ? t("Where is the job?") : t("Which property?")}</p>
            {!adding ? (
              <>
                <div className="flex flex-wrap gap-2">
                  {properties.map((p) => (<Chip key={p.id} on={propertyId === p.id} onClick={() => setPropertyId(p.id)}>{p.label}</Chip>))}
                  <button type="button" className="inline-flex min-h-11 items-center rounded-full border-2 border-dashed px-4 text-sm font-semibold" onClick={() => setAdding(true)}>+ {t("Add another")}</button>
                </div>
                <p className="text-sm text-muted-foreground">{properties.find((p) => p.id === propertyId)?.address}</p>
              </>
            ) : (
              <div className="space-y-3">
                <label className="block text-sm font-semibold">{t("Address")}<Input value={addr.line1} onChange={(e) => setAddr({ ...addr, line1: e.target.value })} autoComplete="address-line1" placeholder={t("e.g. 12 Jalan SS2/4")} /></label>
                <div className="grid grid-cols-3 gap-3">
                  <label className="block text-sm font-semibold">{t("Postcode")}<Input value={addr.postcode} onChange={(e) => setAddr({ ...addr, postcode: e.target.value })} inputMode="numeric" maxLength={5} autoComplete="postal-code" /></label>
                  <label className="col-span-2 block text-sm font-semibold">{t("Town")}<Input value={addr.city} onChange={(e) => setAddr({ ...addr, city: e.target.value })} autoComplete="address-level2" /></label>
                </div>
                <label className="block text-sm font-semibold">{t("State")}
                  <select value={addr.state} onChange={(e) => setAddr({ ...addr, state: e.target.value })} className="min-h-11 w-full rounded-md border-2 border-input bg-card px-3 text-base">
                    <option value="">{t("Choose a state")}</option>
                    {MY_STATES.map((st) => (<option key={st} value={st}>{stateLabel(st)}</option>))}
                  </select>
                </label>
                <label className="block text-sm font-semibold">{t("Name this place")} <span className="font-normal text-muted-foreground">({t("optional")})</span><Input value={addr.label} onChange={(e) => setAddr({ ...addr, label: e.target.value })} placeholder={t("e.g. Home")} /></label>
                <p className="text-sm text-muted-foreground">{t("We save it, so next time you just tap it.")}</p>
                {properties.length > 0 ? (<button type="button" className="text-sm font-semibold underline" onClick={() => setAdding(false)}>{t("Use a saved address instead")}</button>) : null}
              </div>
            )}
          </div>
          <div className="space-y-2">
            <p className="font-semibold">{t("When is good for you?")}</p>
            <div className="flex flex-wrap gap-2">
              <Chip on={when === "this_week"} onClick={() => setWhen("this_week")}>{t("This week")}</Chip>
              <Chip on={when === "next_week"} onClick={() => setWhen("next_week")}>{t("Next week")}</Chip>
              <Chip on={when === "pick"} onClick={() => setWhen("pick")}>{t("Pick a date")}</Chip>
            </div>
            {when === "pick" ? (
              <label className="block max-w-xs text-sm font-semibold">{t("Preferred date")}<Input type="date" min={todayMY()} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
            ) : null}
          </div>
          <div className="space-y-2">
            <p className="font-semibold">{t("How urgent?")}</p>
            <div className="flex flex-wrap gap-2">
              <Chip on={urgency === "normal"} onClick={() => setUrgency("normal")}>{t("Normal")}</Chip>
              <Chip on={urgency === "urgent"} onClick={() => setUrgency("urgent")}>{t("Urgent: today or tomorrow")}</Chip>
            </div>
          </div>
          <div className="space-y-2">
            <p className="font-semibold">{t("Who should we contact on site?")} <span className="font-normal text-muted-foreground">({t("optional")})</span></p>
            <div className="flex flex-wrap gap-2">
              <Chip on={who === "me"} onClick={() => setWho("me")}>{t("Myself")}</Chip>
              <Chip on={who === "other"} onClick={() => setWho("other")}>{t("Somebody else")}</Chip>
            </div>
            {who === "other" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Input placeholder={t("Their name")} value={contactName} onChange={(e) => setContactName(e.target.value)} autoComplete="off" />
                <Input placeholder={t("Their phone")} type="tel" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} autoComplete="off" />
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {step === 5 && category ? (
        <div className="space-y-5">
          <div className="space-y-2">
            <label htmlFor="note" className="block font-semibold">{t("Anything else you want to tell us?")} <span className="font-normal text-muted-foreground">({t("optional")})</span></label>
            <textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} rows={4} maxLength={2000}
              placeholder={t("Describe the problem or project in your own words: what happened, since when, what you would like done.")}
              className="w-full rounded-md border-2 border-input bg-card p-3 text-base" />
          </div>
          <div className="space-y-3 rounded-2xl border bg-card p-4 text-sm">
            <div className="flex items-start justify-between gap-3"><p className="font-bold">{t(category.name)}</p><button type="button" className="underline" onClick={() => go(2)}>{t("Edit")}</button></div>
            <ul className="space-y-0.5">{lines.map((l) => (<li key={l.key}><span className="text-muted-foreground">{t(l.label)}</span> <span className="font-semibold">{t(l.value)}</span></li>))}</ul>
            <div className="flex items-start justify-between gap-3 border-t pt-3"><p className="font-bold">{t("Photos")}</p><button type="button" className="underline" onClick={() => go(3)}>{t("Edit")}</button></div>
            {previews.length ? <AttachmentGallery items={previews} small /> : <p>{t("None added")}</p>}
            <div className="flex items-start justify-between gap-3 border-t pt-3"><p className="font-bold">{t("Where and when")}</p><button type="button" className="underline" onClick={() => go(4)}>{t("Edit")}</button></div>
            <p>{addressText()}<br />{when === "this_week" ? t("This week") : when === "next_week" ? t("Next week") : from ? t("On {date}", { date: from }) : t("A date to be chosen")}, {urgency === "urgent" ? t("urgent") : t("normal")}</p>
          </div>
          <div className="space-y-2">
            <label htmlFor="promo" className="block font-semibold">{t("Have a promo code?")} <span className="font-normal text-muted-foreground">({t("optional")})</span></label>
            <div className="flex gap-2">
              <Input id="promo" value={promo} maxLength={24} autoCapitalize="characters" autoComplete="off"
                onChange={(e) => { setPromo(e.target.value.toUpperCase()); setPromoInfo(null); }} />
              <button type="button" disabled={promoBusy || promo.trim().length < 3} onClick={() => void applyPromo()}
                className="min-h-11 shrink-0 rounded-md border-2 border-primary bg-card px-4 font-semibold disabled:opacity-50">{t("Apply")}</button>
            </div>
            {promoInfo?.ok ? (
              <p className="text-sm font-semibold text-success" aria-live="polite">{t("Code accepted: {offer}. We will apply it to your quotation.", { offer: offerLabel(promoInfo.discountType ?? "fixed", promoInfo.discountValue ?? 0, t) })}</p>
            ) : promoInfo ? (
              <p className="text-sm font-medium text-destructive" role="alert">{t("This code is not valid.")}</p>
            ) : null}
          </div>
          <p className="text-sm text-muted-foreground">{t("We will send you a quotation. You only pay after you approve it. Site inspections are free.")}</p>
        </div>
      ) : null}

      {error ? <p role="alert" className="rounded-md bg-secondary p-3 text-sm font-medium text-destructive">{error}</p> : null}

      {step > 1 ? (
        <div className="sticky bottom-20 z-10 flex gap-3 rounded-2xl border bg-card p-3 shadow-sm lg:bottom-4">
          <Button type="button" variant="outline" disabled={busy} onClick={() => go(step - 1)}>{t("Back")}</Button>
          {step < TOTAL ? (
            <Button type="button" variant="accent" className="flex-1" disabled={busy || (step === 2 && !firstQuestionDone())}
              onClick={() => (step === 4 ? continueFrom4() : go(step === 3 && prompts.length === 0 ? 4 : step + 1))}>
              {t("Continue")}
            </Button>
          ) : (
            <Button type="button" variant="accent" className="flex-1" disabled={busy} onClick={() => void save("submit")}>
              {busy ? t("Sending…") : t("Send request")}
            </Button>
          )}
        </div>
      ) : null}
    </div>
  );
}
