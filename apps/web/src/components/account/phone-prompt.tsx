"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { createBrowserSupabase } from "@/lib/supabase/browser";

const PHONE = /^\+?[0-9 -]{8,16}$/;

/** Asks a signed-in customer for their mobile number once, so the company can call or WhatsApp them. */
export function PhonePrompt() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    const phone = value.trim();
    if (!PHONE.test(phone)) {
      setMsg("Enter a valid phone number, e.g. 012-345 6789");
      return;
    }
    setBusy(true);
    const db = createBrowserSupabase();
    const { data: u } = await db.auth.getUser();
    const { error } = await db
      .from("profiles")
      .update({ phone })
      .eq("id", u.user?.id ?? "");
    setBusy(false);
    if (error) {
      setMsg("We could not save it. Please try again.");
      return;
    }
    setMsg(null);
    router.refresh();
  }

  return (
    <Card className="mb-6 border-transparent bg-highlight">
      <form onSubmit={save} className="space-y-2">
        <label htmlFor="my-phone" className="block text-lg font-bold">
          What is your mobile number?
        </label>
        <p className="text-sm">So our team and workers can call or WhatsApp you about your jobs.</p>
        <div className="flex flex-wrap gap-3">
          <input
            id="my-phone"
            type="tel"
            autoComplete="tel"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="012-345 6789"
            className="min-h-11 min-w-0 flex-1 rounded-md border-2 border-input bg-card px-3 text-base"
          />
          <Button type="submit" variant="default" disabled={busy}>
            Save number
          </Button>
        </div>
        {msg ? (
          <p role="alert" className="font-medium text-destructive">
            {msg}
          </p>
        ) : null}
      </form>
    </Card>
  );
}
