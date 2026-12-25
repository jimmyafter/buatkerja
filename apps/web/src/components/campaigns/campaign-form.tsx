"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { saveCampaign, type Campaign } from "@/lib/campaigns";

const numOrNull = (s: string) => (s.trim() === "" ? null : Number(s));
const text = (n: number | null) => (n === null ? "" : String(n));

export function CampaignForm({ campaign }: { campaign?: Campaign }) {
  const router = useRouter();
  const [name, setName] = useState(campaign?.name ?? "");
  const [description, setDescription] = useState(campaign?.description ?? "");
  const [type, setType] = useState<"percent" | "fixed">(campaign?.discountType ?? "percent");
  const [value, setValue] = useState(campaign ? String(campaign.discountValue) : "");
  const [maxDiscount, setMaxDiscount] = useState(text(campaign?.maxDiscount ?? null));
  const [minSpend, setMinSpend] = useState(campaign ? String(campaign.minSpend) : "0");
  const [startsOn, setStartsOn] = useState(campaign?.startsOn ?? "");
  const [endsOn, setEndsOn] = useState(campaign?.endsOn ?? "");
  const [budget, setBudget] = useState(text(campaign?.budgetCap ?? null));
  const [maxUses, setMaxUses] = useState(text(campaign?.maxUses ?? null));
  const [perCustomer, setPerCustomer] = useState(String(campaign?.perCustomerLimit ?? 1));
  const [isPublic, setIsPublic] = useState(campaign?.isPublic ?? false);
  const [reward, setReward] = useState(campaign?.autoRule === "after_job");
  const [validDays, setValidDays] = useState(String(campaign?.rewardValidDays ?? 60));
  const [triggerMin, setTriggerMin] = useState(String(campaign?.triggerMinSpend ?? 0));
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    const v = Number(value);
    if (name.trim().length < 2) return setMsg("Give the campaign a name.");
    if (!Number.isFinite(v) || v <= 0) return setMsg("Enter the discount.");
    if (type === "percent" && v > 100) return setMsg("A percentage is 1 to 100.");
    setBusy(true);
    setMsg(null);
    const res = await saveCampaign(createBrowserSupabase(), {
      id: campaign?.id ?? null,
      name,
      description,
      discountType: type,
      discountValue: v,
      maxDiscount: type === "percent" ? numOrNull(maxDiscount) : null,
      minSpend: Number(minSpend) || 0,
      startsOn: startsOn || null,
      endsOn: endsOn || null,
      budgetCap: numOrNull(budget),
      maxUses: numOrNull(maxUses),
      perCustomerLimit: Math.max(1, Number(perCustomer) || 1),
      isPublic: reward ? false : isPublic,
      autoRule: reward ? "after_job" : null,
      rewardValidDays: Math.max(1, Number(validDays) || 60),
      triggerMinSpend: reward ? Number(triggerMin) || 0 : 0,
    });
    setBusy(false);
    if (!res.ok) return setMsg(res.message);
    if (campaign) {
      setMsg("Saved.");
      router.refresh();
    } else {
      router.push(`/admin/campaigns/${res.data}`);
      router.refresh();
    }
  }

  const choice = (on: boolean) =>
    `min-h-11 rounded-xl px-4 font-semibold ${on ? "bg-foreground text-background" : "border-2 border-input bg-card"}`;

  return (
    <Card className="space-y-4">
      <Field id="cname" label="Campaign name" hint="Customers see this name, for example Raya 10% off.">
        <Input id="cname" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field id="cdesc" label="Short description (optional)">
        <Input id="cdesc" value={description} maxLength={200} onChange={(e) => setDescription(e.target.value)} />
      </Field>

      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Discount type">
        <button type="button" role="radio" aria-checked={type === "percent"} className={choice(type === "percent")} onClick={() => setType("percent")}>
          Percentage
        </button>
        <button type="button" role="radio" aria-checked={type === "fixed"} className={choice(type === "fixed")} onClick={() => setType("fixed")}>
          Fixed amount
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="cval" label={type === "percent" ? "Percentage off (%)" : "Amount off (RM)"}>
          <Input id="cval" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} />
        </Field>
        {type === "percent" ? (
          <Field id="cmax" label="Highest discount (RM, optional)" hint="Caps a percentage, for example RM 100.">
            <Input id="cmax" inputMode="decimal" value={maxDiscount} onChange={(e) => setMaxDiscount(e.target.value)} />
          </Field>
        ) : null}
        <Field id="cmin" label="Smallest quotation (RM)" hint="0 means no minimum.">
          <Input id="cmin" inputMode="decimal" value={minSpend} onChange={(e) => setMinSpend(e.target.value)} />
        </Field>
      </div>

      <fieldset className="space-y-3 rounded-xl border p-4">
        <legend className="px-1 font-semibold">When and how much</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="cstart" label="Starts (optional)">
            <Input id="cstart" type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />
          </Field>
          <Field id="cend" label="Ends (optional)">
            <Input id="cend" type="date" value={endsOn} onChange={(e) => setEndsOn(e.target.value)} />
          </Field>
          <Field id="cbudget" label="Total budget (RM, optional)" hint="Coupons stop working when the discounts given reach this.">
            <Input id="cbudget" inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} />
          </Field>
          <Field id="cuses" label="Total uses (optional)">
            <Input id="cuses" inputMode="numeric" value={maxUses} onChange={(e) => setMaxUses(e.target.value)} />
          </Field>
          <Field id="cper" label="Uses per customer">
            <Input id="cper" inputMode="numeric" value={perCustomer} onChange={(e) => setPerCustomer(e.target.value)} />
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-3 rounded-xl border p-4">
        <legend className="px-1 font-semibold">Who sees it</legend>
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" className="size-5" checked={isPublic && !reward} disabled={reward} onChange={(e) => setIsPublic(e.target.checked)} />
          <span>List it on customers&apos; Offers page (with one of its codes)</span>
        </label>
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" className="size-5" checked={reward} onChange={(e) => setReward(e.target.checked)} />
          <span>Automatic reward: give each customer a personal code after a paid job</span>
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="cdays" label="Personal codes are valid for (days)" hint="For rewards and for codes sent to customers.">
            <Input id="cdays" inputMode="numeric" value={validDays} onChange={(e) => setValidDays(e.target.value)} />
          </Field>
          {reward ? (
            <Field id="ctrig" label="Paid invoice of at least (RM)" hint="0 rewards every paid job.">
              <Input id="ctrig" inputMode="decimal" value={triggerMin} onChange={(e) => setTriggerMin(e.target.value)} />
            </Field>
          ) : null}
        </div>
      </fieldset>

      {msg ? (
        <p role="alert" className={msg === "Saved." ? "font-medium" : "font-medium text-destructive"}>
          {msg}
        </p>
      ) : null}
      <Button variant="accent" disabled={busy} onClick={() => void save()}>
        {campaign ? "Save changes" : "Create campaign"}
      </Button>
    </Card>
  );
}
