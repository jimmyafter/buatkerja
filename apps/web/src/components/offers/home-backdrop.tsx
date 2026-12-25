/**
 * A quiet geometric pattern in the brand's yellow and amber tones that sits behind the top of the customer Home and fades out.
 * Decoration only: hidden from screen readers and never catches taps. Phones only; the laptop layout stays plain.
 */
export function HomeBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[290px] lg:hidden">
      <div className="h-full opacity-25 [mask-image:linear-gradient(black_45%,transparent_100%)]">
        <svg viewBox="0 0 320 320" preserveAspectRatio="xMidYMin slice" className="block h-full w-full">
          <rect width="320" height="320" className="fill-highlight" />
          <rect x="0" y="0" width="64" height="32.0" className="fill-warning/25"/>
          <path d="M0,32.0 H64 V33.6 Q64,64.0 33.6,64.0 H30.4 Q0,64.0 0,33.6 Z" className="fill-warning/40"/>
          <path d="M64,0 L96.0,0 A32.0,32.0 0 0 1 64,32.0 Z" className="fill-accent/70"/>
          <path d="M128.0,0 L96.0,0 A32.0,32.0 0 0 0 128.0,32.0 Z" className="fill-warning/40"/>
          <path d="M64,64.0 L64,32.0 A32.0,32.0 0 0 1 96.0,64.0 Z" className="fill-warning/25"/>
          <path d="M128.0,64.0 L128.0,32.0 A32.0,32.0 0 0 0 96.0,64.0 Z" className="fill-accent"/>
          <path d="M128,0 H144.0 A16.0,16.0 0 0 1 160.0,16.0 V32.0 H128 Z" className="fill-accent"/>
          <path d="M192.0,0 H176.0 A16.0,16.0 0 0 0 160.0,16.0 V32.0 H192.0 Z" className="fill-warning/40"/>
          <path d="M128,64.0 H144.0 A16.0,16.0 0 0 0 160.0,48.0 V32.0 H128 Z" className="fill-accent/70"/>
          <path d="M192.0,64.0 H176.0 A16.0,16.0 0 0 1 160.0,48.0 V32.0 H192.0 Z" className="fill-accent/35"/>
          <polygon points="192,0 256,0 192,64" className="fill-accent/70"/>
          <polygon points="192,0 256,0 256,64" className="fill-warning/40"/>
          <polygon points="224.0,32.0 256,64 192,64" className="fill-accent"/>
          <circle cx="272" cy="16" r="16" className="fill-accent/70"/>
          <rect x="288" y="0" width="32" height="32" className="fill-warning/40"/>
          <rect x="256" y="32" width="32" height="32" className="fill-accent"/>
          <circle cx="304" cy="48" r="16" className="fill-accent/70"/>
          <rect x="0" y="64" width="32.0" height="32.0" className="fill-accent"/>
          <rect x="32.0" y="64" width="32.0" height="32.0" className="fill-warning/40"/>
          <rect x="0" y="96.0" width="32.0" height="32.0" className="fill-warning/40"/>
          <rect x="32.0" y="96.0" width="32.0" height="32.0" className="fill-warning/25"/>
          <path d="M64,64 H128 A32.0,32.0 0 0 1 64,64 Z" className="fill-warning/40"/>
          <path d="M64,128 H128 A32.0,32.0 0 0 0 64,128 Z" className="fill-accent"/>
          <polygon points="128,64 128,128 192,128" className="fill-warning/40"/>
          <polygon points="128,64 192,64 192,128" className="fill-warning/12"/>
          <path d="M192,64 L224.0,64 A32.0,32.0 0 0 1 192,96.0 Z" className="fill-accent"/>
          <path d="M256.0,64 L224.0,64 A32.0,32.0 0 0 0 256.0,96.0 Z" className="fill-accent/35"/>
          <path d="M192,128.0 L192,96.0 A32.0,32.0 0 0 1 224.0,128.0 Z" className="fill-accent/70"/>
          <path d="M256.0,128.0 L256.0,96.0 A32.0,32.0 0 0 0 224.0,128.0 Z" className="fill-warning/25"/>
          <polygon points="256,64 320,64 256,128" className="fill-warning/40"/>
          <polygon points="256,64 320,64 320,128" className="fill-warning/25"/>
          <polygon points="288.0,64.0 320.0,96.0 288.0,128.0 256.0,96.0" className="fill-accent"/>
          <rect x="0" y="128" width="64" height="64" className="fill-warning/40"/>
          <polygon points="32.0,130.0 62.0,160.0 32.0,190.0 2.0,160.0" className="fill-accent/35"/>
          <rect x="16" y="144" width="32" height="32" className="fill-accent"/>
          <polygon points="64,128 128,128 64,192" className="fill-warning/40"/>
          <polygon points="128,128 128,192 64,192" className="fill-warning/25"/>
          <rect x="128" y="128" width="64" height="64" className="fill-accent"/>
          <polygon points="160.0,130.0 190.0,160.0 160.0,190.0 130.0,160.0" className="fill-warning/40"/>
          <polygon points="192,128 192,192 128,192" className="fill-warning/25"/>
          <path d="M192,128 H256 A32,32 0 0 1 192,128 Z" className="fill-warning/40"/>
          <path d="M192,192 H256 A32,32 0 0 0 192,192 Z" className="fill-accent"/>
          <rect x="256" y="128" width="32.0" height="32.0" className="fill-accent/35"/>
          <rect x="288.0" y="128" width="32.0" height="32.0" className="fill-accent/70"/>
          <rect x="256" y="160.0" width="32.0" height="32.0" className="fill-warning/40"/>
          <rect x="288.0" y="160.0" width="32.0" height="32.0" className="fill-warning/25"/>
          <path d="M0,192 H16.0 A16.0,16.0 0 0 1 32.0,208.0 V224.0 H0 Z" className="fill-accent"/>
          <path d="M64.0,192 H48.0 A16.0,16.0 0 0 0 32.0,208.0 V224.0 H64.0 Z" className="fill-warning/40"/>
          <path d="M0,256.0 H16.0 A16.0,16.0 0 0 0 32.0,240.0 V224.0 H0 Z" className="fill-accent/70"/>
          <path d="M64.0,256.0 H48.0 A16.0,16.0 0 0 1 32.0,240.0 V224.0 H64.0 Z" className="fill-accent/35"/>
          <polygon points="64,192 128,192 64,256" className="fill-warning/40"/>
          <polygon points="128,192 128,256 64,256" className="fill-warning/25"/>
          <polygon points="96.0,232.0 128,256 64,256" className="fill-accent/70"/>
          <path d="M128,192 H192 V193.6 Q192,224.0 161.6,224.0 H158.4 Q128,224.0 128,193.6 Z" className="fill-warning/40"/>
          <path d="M128,256.0 H192 V254.4 Q192,224.0 161.6,224.0 H158.4 Q128,224.0 128,254.4 Z" className="fill-warning/12"/>
          <polygon points="192,192 192,256 256,256" className="fill-accent/35"/>
          <polygon points="192,192 256,192 256,256" className="fill-warning/25"/>
          <path d="M256,192 L288.0,192 A32.0,32.0 0 0 1 256,224.0 Z" className="fill-accent/70"/>
          <path d="M320.0,192 L288.0,192 A32.0,32.0 0 0 0 320.0,224.0 Z" className="fill-accent"/>
          <path d="M256,256.0 L256,224.0 A32.0,32.0 0 0 1 288.0,256.0 Z" className="fill-warning/25"/>
          <path d="M320.0,256.0 L320.0,224.0 A32.0,32.0 0 0 0 288.0,256.0 Z" className="fill-accent"/>
          <circle cx="16" cy="272" r="16" className="fill-warning/25"/>
          <rect x="32" y="256" width="32" height="32" className="fill-accent/70"/>
          <rect x="0" y="288" width="32" height="32" className="fill-accent"/>
          <circle cx="48" cy="304" r="16" className="fill-warning/12"/>
          <rect x="64" y="256" width="32.0" height="32.0" className="fill-warning/40"/>
          <rect x="96.0" y="256" width="32.0" height="32.0" className="fill-accent/35"/>
          <rect x="64" y="288.0" width="32.0" height="32.0" className="fill-accent/70"/>
          <rect x="96.0" y="288.0" width="32.0" height="32.0" className="fill-warning/25"/>
          <path d="M128,256 H192 A32,32 0 0 1 128,256 Z" className="fill-warning/40"/>
          <path d="M128,320 H192 A32,32 0 0 0 128,320 Z" className="fill-accent"/>
          <path d="M192,256 H208.0 A16.0,16.0 0 0 1 224.0,272.0 V288.0 H192 Z" className="fill-warning/40"/>
          <path d="M256.0,256 H240.0 A16.0,16.0 0 0 0 224.0,272.0 V288.0 H256.0 Z" className="fill-accent"/>
          <path d="M192,320.0 H208.0 A16.0,16.0 0 0 0 224.0,304.0 V288.0 H192 Z" className="fill-accent/70"/>
          <path d="M256.0,320.0 H240.0 A16.0,16.0 0 0 1 224.0,304.0 V288.0 H256.0 Z" className="fill-warning/25"/>
          <rect x="256" y="256" width="64" height="32.0" className="fill-accent"/>
          <path d="M256,288.0 H320 V289.6 Q320,320.0 289.6,320.0 H286.4 Q256,320.0 256,289.6 Z" className="fill-warning/25"/>
        </svg>
      </div>
      {/* the phone's own status bar is brand yellow: let it melt into the pattern */}
      <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-accent to-transparent" />
    </div>
  );
}
