/** A Malaysian phone number as digits with the country code, for wa.me and tel: links. "012-345 6789" becomes "60123456789". */
export function phoneDigits(raw: string): string {
  let d = raw.replace(/[^0-9]/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("0")) d = `60${d.slice(1)}`;
  return d;
}
export const telHref = (raw: string) => `tel:+${phoneDigits(raw)}`;
export const whatsappHref = (raw: string) =>
  `https://wa.me/${phoneDigits(raw)}`;

/** The company's help line, shown to customers. */
export const SUPPORT_PHONE = "011-3347 0484";
