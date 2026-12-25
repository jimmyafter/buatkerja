"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { CopyButton } from "@/components/ui/copy-button";
import { StatusBadge } from "@/components/ui/status-badge";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { addCoupon, sendCampaign, setCampaignStatus, setCouponStatus, type Campaign } from "@/lib/campaigns";

export function CampaignStatusButtons({ campaign }: { campaign: Campaign }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function go(status: "active" | "paused" | "ended") {
    if (status === "ended" && !window.confirm("End this campaign for good? Its coupons stop working and it cannot be restarted.")) return;
    setBusy(true);
    const res = await setCampaignStatus(createBrowserSupabase(), campaign.id, status);
    setBusy(false);
    if (!res.ok) return setMsg(res.message);
    setMsg(null);
    router.refresh();
  }
  if (campaign.status === "ended") return <p className="text-muted-foreground">This campaign has ended.</p>;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-3">
        {campaign.status === "active" ? (
          <Button variant="outline" disabled={busy} onClick={() => void go("paused")}>
            Pause
          </Button>
        ) : (
          <Button variant="accent" disabled={busy} onClick={() => void go("active")}>
            Resume
          </Button>
        )}
        <Button variant="destructive" disabled={busy} onClick={() => void go("ended")}>
          End campaign
        </Button>
      </div>
      {msg ? <p role="alert" className="font-medium text-destructive">{msg}</p> : null}
    </div>
  );
}

export function CouponsPanel({ campaign }: { campaign: Campaign }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [uses, setUses] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const shared = campaign.coupons.filter((c) => !c.personal);
  const personal = campaign.coupons.filter((c) => c.personal);

  async function add() {
    setBusy(true);
    const res = await addCoupon(createBrowserSupabase(), campaign.id, code.trim(), uses.trim() === "" ? null : Number(uses));
    setBusy(false);
    if (!res.ok) return setMsg(res.message);
    setMsg(null);
    setCode("");
    setUses("");
    router.refresh();
  }
  async function toggle(id: string, to: "active" | "disabled") {
    const res = await setCouponStatus(createBrowserSupabase(), id, to);
    if (!res.ok) return setMsg(res.message);
    setMsg(null);
    router.refresh();
  }

  return (
    <Card className="space-y-4">
      <h2 className="font-semibold">Coupon codes</h2>
      {shared.length === 0 ? <p className="text-muted-foreground">No codes yet. Add one below.</p> : null}
      <ul className="space-y-2">
        {shared.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3">
            <div className="flex items-center gap-2">
              <span className="font-mono text-lg font-bold">{c.code}</span>
              <StatusBadge tone={c.status === "active" ? "success" : "neutral"}>{c.status === "active" ? "On" : "Switched off"}</StatusBadge>
              {c.maxUses ? <span className="text-sm text-muted-foreground">max {c.maxUses} uses</span> : null}
            </div>
            <div className="flex items-center gap-2">
              <CopyButton value={c.code} />
              <Button variant="outline" onClick={() => void toggle(c.id, c.status === "active" ? "disabled" : "active")}>
                {c.status === "active" ? "Switch off" : "Switch on"}
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
        <Field id="ncode" label="New code" hint="Leave empty to make one.">
          <Input id="ncode" value={code} maxLength={24} autoCapitalize="characters" onChange={(e) => setCode(e.target.value.toUpperCase())} />
        </Field>
        <Field id="nuses" label="Max uses (optional)">
          <Input id="nuses" inputMode="numeric" value={uses} onChange={(e) => setUses(e.target.value)} />
        </Field>
        <Button variant="accent" disabled={busy} onClick={() => void add()}>
          Add code
        </Button>
      </div>
      {msg ? <p role="alert" className="font-medium text-destructive">{msg}</p> : null}
      {personal.length > 0 ? (
        <p className="text-sm text-muted-foreground">
          {personal.length} personal reward code{personal.length === 1 ? "" : "s"} given to customers
          {` (${personal.filter((c) => c.status === "active").length} still on).`}
        </p>
      ) : null}
    </Card>
  );
}

export function SendToCustomers({ campaign }: { campaign: Campaign }) {
  const router = useRouter();
  const [audience, setAudience] = useState<"all" | "paid">("all");
  const [count, setCount] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (campaign.status !== "active") return null;

  async function preview(a: "all" | "paid") {
    setAudience(a);
    setCount(null);
    setDone(null);
    setBusy(true);
    const res = await sendCampaign(createBrowserSupabase(), campaign.id, a, true);
    setBusy(false);
    if (!res.ok) return setMsg(res.message);
    setMsg(null);
    setCount(res.data);
  }
  async function send() {
    if (count === null || count === 0) return;
    if (!window.confirm(`Send this to ${count} customer${count === 1 ? "" : "s"}? Each gets a personal code and a notification, and an email if they have emails on. This cannot be undone.`)) return;
    setBusy(true);
    const res = await sendCampaign(createBrowserSupabase(), campaign.id, audience, false);
    setBusy(false);
    if (!res.ok) return setMsg(res.message);
    setMsg(null);
    setCount(null);
    setDone(`Sent to ${res.data} customer${res.data === 1 ? "" : "s"}.`);
    router.refresh();
  }
  const choice = (on: boolean) =>
    `min-h-11 rounded-xl px-4 font-semibold ${on ? "bg-foreground text-background" : "border-2 border-input bg-card"}`;
  return (
    <Card className="space-y-3">
      <h2 className="font-semibold">Send to customers</h2>
      <p className="text-sm text-muted-foreground">
        Each customer gets their own one-time code, valid for {campaign.rewardValidDays} days{campaign.endsOn ? " (or until the campaign ends)" : ""}. Customers who already have a code from this campaign are skipped, so sending twice never doubles up.
      </p>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Who gets it">
        <button type="button" role="radio" aria-checked={audience === "all"} className={choice(audience === "all")} onClick={() => void preview("all")}>
          All customers
        </button>
        <button type="button" role="radio" aria-checked={audience === "paid"} className={choice(audience === "paid")} onClick={() => void preview("paid")}>
          Only customers who have paid
        </button>
      </div>
      <p className="text-sm text-muted-foreground">
        {audience === "all" ? "Everyone with an account, even if they never had a paid job." : "Only customers with at least one fully paid invoice."}
      </p>
      {count !== null ? (
        <p className="rounded-lg bg-secondary p-3 font-medium" aria-live="polite">
          {count === 0 ? "Nobody to send to: everyone in this group already has a code." : `${count} customer${count === 1 ? "" : "s"} will get a code.`}
        </p>
      ) : null}
      {done ? <p className="font-semibold" aria-live="polite">{done}</p> : null}
      {msg ? <p role="alert" className="font-medium text-destructive">{msg}</p> : null}
      <Button variant="accent" disabled={busy || count === null || count === 0} onClick={() => void send()}>
        {count === null ? "Choose who, to see how many" : `Send to ${count} customer${count === 1 ? "" : "s"}`}
      </Button>
    </Card>
  );
}
