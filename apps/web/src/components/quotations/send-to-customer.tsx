"use client";
import { useState } from "react";
import { formatRM } from "@buatkerja/data";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getRequestsRepository } from "@/lib/repositories";
import { whatsappHref } from "@/lib/phone";

/** Staff: the customer has no sign-in yet. Make a private link, then copy it or open WhatsApp with the message ready. */
export function SendToCustomer({ requestId, name, phone, total }: { requestId: string; name: string; phone: string | null; total: number | null }) {
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function make() {
    setBusy(true);
    const res = await getRequestsRepository().createCustomerInvite(requestId);
    setBusy(false);
    if (!res.ok) return setMsg(res.error.message);
    setMsg(null); setCopied(false);
    setLink(`${window.location.origin}/q/${res.data}`);
  }
  const text = link ? `Hi ${name}, here is your quotation from buatkerja${total !== null ? ` (${formatRM(total)})` : ""}. Open it to review and approve: ${link}` : "";
  const wa = link ? (phone ? `${whatsappHref(phone)}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`) : "#";
  return (
    <Card className="mb-4 space-y-3">
      <h2 className="font-semibold">Send to the customer</h2>
      <p className="text-sm text-muted-foreground">This customer has no account yet. Make a private link and send it. They open it, sign up in one minute, and see the quotation. The link works for 14 days. Making a new link cancels the older one.</p>
      {link ? (
        <>
          <p className="break-all rounded-md bg-muted p-3 text-sm">{link}</p>
          <div className="flex flex-wrap gap-2">
            <a href={wa} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center rounded-full bg-accent px-5 font-semibold text-accent-foreground">Send on WhatsApp</a>
            <Button variant="outline" onClick={() => { void navigator.clipboard.writeText(link).then(() => setCopied(true)); }}>{copied ? "Copied" : "Copy link"}</Button>
            <Button variant="outline" disabled={busy} onClick={() => void make()}>Make a new link</Button>
          </div>
          <p className="text-xs text-muted-foreground">The link is shown only now. If you leave this page, make a new one.</p>
        </>
      ) : (
        <Button variant="accent" disabled={busy} onClick={() => void make()}>{busy ? "Making…" : "Make a link"}</Button>
      )}
      {msg ? <p role="alert" className="text-sm font-medium text-destructive">{msg}</p> : null}
    </Card>
  );
}
