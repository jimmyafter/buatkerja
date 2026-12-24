import { createClient } from "npm:@supabase/supabase-js@2";

const APP_URL = "https://app.buatkerja.my";
const SUPPORT_PHONE = "011-3347 0484";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// ---- Bahasa Malaysia for customer emails (same rules as apps/web/src/lib/i18n/notice.ts) ----
const MONTHS: Record<string, string> = { Mar: "Mac", May: "Mei", Aug: "Ogo", Oct: "Okt", Dec: "Dis" };
const dates = (s: string) => s.replace(/\b(Mar|May|Aug|Oct|Dec)\b/g, (m) => MONTHS[m] ?? m);
const TITLES: Record<string, string> = {
  "Your quotation is ready": "Sebut harga anda sudah sedia",
  "Your booking is confirmed": "Tempahan anda disahkan",
  "Additional work needs your approval": "Kerja tambahan memerlukan kelulusan anda",
  "Your invoice is ready": "Invois anda sudah sedia",
  "Deposit invoice": "Invois deposit",
  "Your job is complete": "Kerja anda telah siap",
  "Our technician is on the way": "Juruteknik kami dalam perjalanan",
  "Site inspection scheduled": "Lawatan tapak dijadualkan",
  "Payment received": "Bayaran diterima",
  "Invoice due soon": "Invois hampir tamat tempoh",
  "Invoice overdue": "Invois lewat bayar",
  "We need more information": "Kami perlukan maklumat lanjut",
  "A reward for you": "Ganjaran untuk anda",
  "A thank-you reward": "Ganjaran terima kasih",
  "Test email from BuatKerja": "E-mel ujian daripada BuatKerja",
};
const BODIES: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^Please review and approve it before (.+)$/, (m) => `Sila semak dan luluskannya sebelum ${dates(m[1])}`],
  [/^Extra work has been found\. Please review the price before we proceed\.$/, () => "Kerja tambahan telah ditemui. Sila semak harga sebelum kami teruskan."],
  [/^Invoice (.+) has been issued\.$/, (m) => `Invois ${m[1]} telah dikeluarkan.`],
  [/^Invoice (.+) is a deposit of RM (.+) for your booking\.$/, (m) => `Invois ${m[1]} ialah deposit sebanyak RM ${m[2]} untuk tempahan anda.`],
  [/^The work has been checked by our (supervisor|team)\. We would love your feedback\.$/, (m) => `Kerja itu telah disemak oleh ${m[1] === "team" ? "pasukan" : "penyelia"} kami. Kami amat menghargai maklum balas anda.`],
  [/^(.+) - please make sure someone can give access\.$/, (m) => `${m[1]} - sila pastikan ada orang yang boleh memberi akses.`],
  [/^(.+) \(free of charge\)$/, (m) => `${dates(m[1])} (percuma)`],
  [/^We received RM (.+) for invoice (.*)\. Thank you\.$/, (m) => `Kami telah menerima RM ${m[1]} untuk invois ${m[2]}. Terima kasih.`],
  [/^Invoice (.+) \(RM (.+)\) is due on (.+)\.$/, (m) => `Invois ${m[1]} (RM ${m[2]}) perlu dibayar pada ${dates(m[3])}.`],
  [/^Invoice (.+) \(RM (.+)\) was due on (.+)\. Please pay when you can\.$/, (m) => `Invois ${m[1]} (RM ${m[2]}) sepatutnya dibayar pada ${dates(m[3])}. Sila bayar secepat mungkin.`],
  [/^(.+) - use code (\S+) on your next quotation\. Valid until (.+)\.$/, (m) => `${m[1]} - guna kod ${m[2]} pada sebut harga anda yang seterusnya. Sah sehingga ${dates(m[3]!)}.`],
  [/^If you can read this, email notifications are working\.$/, () => "Jika anda boleh membaca ini, pemberitahuan e-mel berfungsi."],
  [/^\d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}$/, (m) => dates(m[0])],
];
function translate(lang: string, title: string, body: string) {
  if (lang !== "ms") return { title, body };
  let b = body;
  for (const [re, fn] of BODIES) {
    const m = re.exec(body);
    if (m) { b = fn(m); break; }
  }
  return { title: TITLES[title] ?? title, body: b };
}

function link(role: string, type: string | null, id: string | null): string {
  const base = role === "customer" ? "/portal" : "/admin";
  if (!type || !id) return `${APP_URL}${base}`;
  const map: Record<string, string> = {
    service_request: "requests",
    invoice: "invoices",
    change_order: "change-orders",
    job: role === "customer" ? "bookings" : "jobs",
  };
  const seg = map[type];
  if (!seg) return `${APP_URL}${base}`;
  if (role === "customer" && type === "job") return `${APP_URL}/portal/bookings`;
  return `${APP_URL}${base}/${seg}/${id}`;
}

function html(name: string, title: string, body: string, url: string, customer: boolean, lang: string): string {
  const ms = lang === "ms";
  const hi = name ? `${ms ? "Hai" : "Hi"} ${esc(name)},` : ms ? "Hai," : "Hi,";
  return `<!doctype html><html lang="${ms ? "ms" : "en"}"><body style="margin:0;background:#ECEFF2;font-family:Arial,Helvetica,sans-serif;color:#111">
<div style="max-width:520px;margin:0 auto;padding:24px 16px">
<div style="background:#FFD301;border-radius:12px 12px 0 0;padding:16px 20px;font-weight:800;font-size:18px">BuatKerja</div>
<div style="background:#fff;border-radius:0 0 12px 12px;padding:24px 20px;line-height:1.5">
<p style="margin:0 0 12px">${hi}</p>
<h1 style="font-size:20px;margin:0 0 12px">${esc(title)}</h1>
<p style="margin:0 0 20px">${esc(body)}</p>
<a href="${esc(url)}" style="display:inline-block;background:#FFD301;color:#111;text-decoration:none;font-weight:800;padding:12px 20px;border-radius:10px">${ms ? "Buka dalam BuatKerja" : "Open in BuatKerja"}</a>
${customer ? `<p style="margin:24px 0 0;font-size:13px;color:#4F565E">${ms ? "Perlukan bantuan? Telefon atau WhatsApp" : "Need help? Call or WhatsApp"} ${SUPPORT_PHONE}.</p>` : ""}
</div>
<p style="font-size:12px;color:#4F565E;text-align:center;margin-top:12px">${ms ? "Anda boleh matikan e-mel ini dalam tetapan Pemberitahuan di dalam aplikasi." : "You can switch these emails off in Notifications settings in the app."}</p>
</div></body></html>`;
}

Deno.serve(async (req: Request) => {
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const secret = req.headers.get("x-cron-secret") ?? "";
  const { data: ok } = await admin.rpc("check_cron_secret", { p_secret: secret });
  if (ok !== true) return new Response("forbidden", { status: 403 });

  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return Response.json({ sent: 0, note: "RESEND_API_KEY not set yet" });
  const from = Deno.env.get("MAIL_FROM") ?? "BuatKerja <notifications@buatkerja.my>";

  const { data: rows, error } = await admin.rpc("claim_email_batch", { p_limit: 20 });
  if (error) return Response.json({ error: error.message }, { status: 500 });

  // Each customer's chosen language, kept on their profile.
  const langs = new Map<string, string>();
  const emails = [...new Set((rows ?? []).map((r: { email: string }) => r.email))];
  if (emails.length) {
    const { data: ps } = await admin.from("profiles").select("email, language").in("email", emails);
    for (const p of ps ?? []) if (p.language) langs.set(String(p.email).toLowerCase(), p.language);
  }

  let sent = 0;
  let failed = 0;
  for (const r of rows ?? []) {
    try {
      const customer = r.role === "customer";
      const lang = customer ? (langs.get(String(r.email).toLowerCase()) ?? "en") : "en";
      const tr = translate(lang, r.title, r.body);
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from,
          to: [r.email],
          subject: tr.title,
          html: html(r.full_name, tr.title, tr.body, link(r.role, r.entity_type, r.entity_id), customer, lang),
        }),
      });
      if (res.ok) {
        await admin.rpc("mark_email_result", { p_id: r.id, p_ok: true });
        sent++;
      } else {
        const t = await res.text();
        await admin.rpc("mark_email_result", { p_id: r.id, p_ok: false, p_error: `${res.status} ${t}` });
        failed++;
      }
    } catch (e) {
      await admin.rpc("mark_email_result", { p_id: r.id, p_ok: false, p_error: String(e) });
      failed++;
    }
  }
  return Response.json({ sent, failed });
});
