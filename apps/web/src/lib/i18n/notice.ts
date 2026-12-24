/**
 * Notification texts are written in English by the database. This turns the customer-facing ones into Bahasa Malaysia
 * for the notifications screen. The email sender (Edge Function `send-notifications`) carries the same rules.
 * Anything it does not recognise (for example a note typed by the office) is shown as written.
 */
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
  [/^Please review and approve it before (.+)$/, (m) => `Sila semak dan luluskannya sebelum ${dates(m[1]!)}`],
  [/^Extra work has been found\. Please review the price before we proceed\.$/, () => "Kerja tambahan telah ditemui. Sila semak harga sebelum kami teruskan."],
  [/^Invoice (.+) has been issued\.$/, (m) => `Invois ${m[1]} telah dikeluarkan.`],
  [/^Invoice (.+) is a deposit of RM (.+) for your booking\.$/, (m) => `Invois ${m[1]} ialah deposit sebanyak RM ${m[2]} untuk tempahan anda.`],
  [/^The work has been checked by our (supervisor|team)\. We would love your feedback\.$/, (m) => `Kerja itu telah disemak oleh ${m[1] === "team" ? "pasukan" : "penyelia"} kami. Kami amat menghargai maklum balas anda.`],
  [/^(.+) - please make sure someone can give access\.$/, (m) => `${m[1]} - sila pastikan ada orang yang boleh memberi akses.`],
  [/^(.+) \(free of charge\)$/, (m) => `${dates(m[1]!)} (percuma)`],
  [/^We received RM (.+) for invoice (.*)\. Thank you\.$/, (m) => `Kami telah menerima RM ${m[1]} untuk invois ${m[2]}. Terima kasih.`],
  [/^Invoice (.+) \(RM (.+)\) is due on (.+)\.$/, (m) => `Invois ${m[1]} (RM ${m[2]}) perlu dibayar pada ${dates(m[3]!)}.`],
  [/^Invoice (.+) \(RM (.+)\) was due on (.+)\. Please pay when you can\.$/, (m) => `Invois ${m[1]} (RM ${m[2]}) sepatutnya dibayar pada ${dates(m[3]!)}. Sila bayar secepat mungkin.`],
  [/^(.+) - use code (\S+) on your next quotation\. Valid until (.+)\.$/, (m) => `${m[1]} - guna kod ${m[2]} pada sebut harga anda yang seterusnya. Sah sehingga ${dates(m[3]!)}.`],
  [/^If you can read this, email notifications are working\.$/, () => "Jika anda boleh membaca ini, pemberitahuan e-mel berfungsi."],
  [/^\d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}$/, (m) => dates(m[0])],
];

export function translateNotice(lang: "en" | "ms", title: string, body: string): { title: string; body: string } {
  if (lang !== "ms") return { title, body };
  let b = body;
  for (const [re, fn] of BODIES) {
    const m = re.exec(body);
    if (m) { b = fn(m); break; }
  }
  return { title: TITLES[title] ?? title, body: b };
}
