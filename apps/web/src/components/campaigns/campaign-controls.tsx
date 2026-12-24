"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { CopyButton } from "@/components/ui/copy-button";
import { StatusBadge } from "@/components/ui/status-badge";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { addCoupon, setCampaignStatus, setCouponStatus, type Campaign } from "@/lib/campaigns";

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
