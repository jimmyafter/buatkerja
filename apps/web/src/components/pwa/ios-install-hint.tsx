"use client";
import { useState, useSyncExternalStore } from "react";
import { Share, X } from "lucide-react";
import { useT } from "@/lib/i18n/context";

const KEY = "bk_ios_hint_dismissed";

const subscribe = () => () => {};

function check(): boolean {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  const safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  let dismissed = false;
  try { dismissed = localStorage.getItem(KEY) === "1"; } catch { /* private mode */ }
  return ios && safari && !standalone && !dismissed;
}

/** iPhone Safari has no "Install app" pop-up. Show a small, dismissible hint on how to add the app to the Home Screen. */
export function IosInstallHint() {
  const { t } = useT();
  const [closed, setClosed] = useState(false);
  const eligible = useSyncExternalStore(subscribe, check, () => false);
  const show = eligible && !closed;
  if (!show) return null;
  return (
    <div role="note" className="mb-4 flex items-start gap-3 rounded-xl bg-highlight px-3 py-2.5 text-sm">
      <Share className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p className="flex-1 font-medium">{t("Add BuatKerja to your Home Screen: tap Share, then “Add to Home Screen”.")}</p>
      <button type="button" aria-label={t("Close")} className="shrink-0 p-1"
        onClick={() => { try { localStorage.setItem(KEY, "1"); } catch { /* ignore */ } setClosed(true); }}>
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
