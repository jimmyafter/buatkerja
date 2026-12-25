/**
 * A quiet geometric pattern in the brand's yellow tones that sits behind the top of the customer Home and fades out.
 * Decoration only: hidden from screen readers and never catches taps. Phones only; the laptop layout stays plain.
 */
const S = 80;
const quarter = (x: number, y: number, corner: "tl" | "tr" | "bl" | "br") => {
  const c = { tl: [x, y], tr: [x + S, y], bl: [x, y + S], br: [x + S, y + S] }[corner] as [number, number];
  const p = {
    tl: [[x + S, y], [x, y + S], 1],
    tr: [[x, y], [x + S, y + S], 0],
    bl: [[x, y], [x + S, y + S], 1],
    br: [[x + S, y], [x, y + S], 0],
  }[corner] as [[number, number], [number, number], number];
  return `M${c[0]},${c[1]} L${p[0][0]},${p[0][1]} A${S},${S} 0 0 ${p[2]} ${p[1][0]},${p[1][1]} Z`;
};
const tri = (x: number, y: number, corner: "tl" | "tr" | "bl" | "br") => {
  const pts = {
    tl: [[x, y], [x + S, y], [x, y + S]],
    tr: [[x, y], [x + S, y], [x + S, y + S]],
    bl: [[x, y], [x, y + S], [x + S, y + S]],
    br: [[x + S, y], [x + S, y + S], [x, y + S]],
  }[corner] as [number, number][];
  return pts.map(([a, b]) => `${a},${b}`).join(" ");
};

export function HomeBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[290px] lg:hidden">
      <div className="h-full opacity-35 [mask-image:linear-gradient(black_45%,transparent_100%)]">
        <svg viewBox="0 0 320 240" preserveAspectRatio="xMidYMin slice" className="block h-full w-full">
          <rect width="320" height="240" className="fill-highlight" />
          <circle cx="40" cy="40" r="40" className="fill-highlight" />
          <rect x="80" y="0" width="40" height="80" className="fill-accent/35" />
          <rect x="120" y="0" width="40" height="80" className="fill-accent/85" />
          <path d={quarter(160, 0, "br")} className="fill-accent" />
          <path d={quarter(240, 0, "bl")} className="fill-accent/60" />
          <path d={quarter(0, 80, "tr")} className="fill-accent/60" />
          <polygon points={tri(80, 80, "tr")} className="fill-highlight" />
          <rect x="160" y="80" width="80" height="40" className="fill-accent" />
          <rect x="160" y="120" width="80" height="40" className="fill-accent/85" />
          <path d={quarter(240, 80, "tl")} className="fill-accent/35" />
          <polygon points={tri(0, 160, "bl")} className="fill-accent" />
          <rect x="80" y="160" width="80" height="80" className="fill-accent/85" />
          <path d={quarter(80, 160, "br")} className="fill-accent/35" />
          <path d={quarter(160, 160, "tl")} className="fill-accent/60" />
        </svg>
      </div>
      {/* the phone's own status bar is brand yellow: let it melt into the pattern */}
      <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-accent to-transparent" />
    </div>
  );
}
