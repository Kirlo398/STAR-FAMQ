interface GarlandBulbSpec {
  x: number;
  y: number;
  wireY: number;
  r: number;
  halo: number;
  alt?: boolean;
  star?: boolean;
}

const HORIZONTAL_GARLAND_BULBS: GarlandBulbSpec[] = [
  { x: 42, y: 34, wireY: 24, r: 2.6, halo: 13 },
  { x: 108, y: 46, wireY: 36, r: 3.1, halo: 16, alt: true, star: true },
  { x: 176, y: 36, wireY: 26, r: 2.4, halo: 12 },
  { x: 244, y: 27, wireY: 18, r: 2.9, halo: 15, alt: true },
  { x: 314, y: 40, wireY: 31, r: 3.2, halo: 17, star: true },
  { x: 384, y: 46, wireY: 36, r: 2.5, halo: 13, alt: true },
  { x: 454, y: 34, wireY: 24, r: 2.9, halo: 15 },
  { x: 522, y: 26, wireY: 17, r: 2.4, halo: 12, alt: true },
  { x: 590, y: 41, wireY: 32, r: 3.2, halo: 17, star: true },
  { x: 660, y: 46, wireY: 36, r: 2.6, halo: 13, alt: true },
  { x: 730, y: 32, wireY: 23, r: 2.8, halo: 14 },
  { x: 798, y: 27, wireY: 18, r: 3.1, halo: 16, alt: true, star: true },
  { x: 866, y: 42, wireY: 33, r: 2.5, halo: 13 },
  { x: 928, y: 35, wireY: 26, r: 2.8, halo: 15, alt: true },
];

const VERTICAL_GARLAND_BULBS: {
  x: number;
  y: number;
  r: number;
  halo: number;
  alt?: boolean;
  star?: boolean;
}[] = [
  { x: 22, y: 54, r: 2.5, halo: 13 },
  { x: 34, y: 126, r: 3.1, halo: 16, alt: true, star: true },
  { x: 18, y: 204, r: 2.4, halo: 12 },
  { x: 36, y: 282, r: 3.0, halo: 15, alt: true },
  { x: 20, y: 364, r: 3.2, halo: 17, star: true },
  { x: 35, y: 446, r: 2.6, halo: 13, alt: true },
  { x: 21, y: 526, r: 2.9, halo: 15 },
  { x: 34, y: 604, r: 3.1, halo: 16, alt: true, star: true },
  { x: 22, y: 684, r: 2.5, halo: 13 },
];

function WhiteGlowingGarlandStrip({
  idPrefix,
  className = '',
  animationsDisabled = false,
}: {
  idPrefix: string;
  className?: string;
  animationsDisabled?: boolean;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 960 76"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <radialGradient id={`${idPrefix}-halo`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="30%" stopColor="#FFFFFF" stopOpacity="0.45" />
          <stop offset="68%" stopColor="#E4E4E7" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${idPrefix}-wire`} x1="0" y1="0" x2="960" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.18" />
          <stop offset="50%" stopColor="#E4E4E7" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.18" />
        </linearGradient>
      </defs>

      {/* Main draped silver-white cord */}
      <path
        d="M-10 14 Q110 52 240 18 Q380 54 520 17 Q660 54 800 18 Q890 42 970 16"
        stroke={`url(#${idPrefix}-wire)`}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Secondary delicate twine */}
      <path
        d="M-10 18 Q110 46 240 22 Q380 48 520 21 Q660 48 800 22 Q890 38 970 20"
        stroke="rgba(255,255,255,0.14)"
        strokeWidth="0.9"
        strokeLinecap="round"
      />

      {HORIZONTAL_GARLAND_BULBS.map((b, idx) => (
        <g
          key={`${idPrefix}-${idx}`}
          className={animationsDisabled ? '' : b.alt ? 'winter-twinkle-alt' : 'winter-twinkle'}
        >
          {/* Drop lead & socket */}
          <line
            x1={b.x}
            y1={b.wireY}
            x2={b.x}
            y2={b.y - b.r - 1.5}
            stroke="rgba(255,255,255,0.42)"
            strokeWidth="1"
          />
          <rect
            x={b.x - 1.8}
            y={b.y - b.r - 2.6}
            width="3.6"
            height="2.4"
            rx="0.8"
            fill="#D4D4D8"
            fillOpacity="0.8"
          />
          {/* White luminous halo */}
          <circle cx={b.x} cy={b.y} r={b.halo} fill={`url(#${idPrefix}-halo)`} />
          {/* Pure white glowing bulb core */}
          {b.star ? (
            <path
              d={`M${b.x} ${b.y - b.r * 1.85} L${b.x + b.r * 0.55} ${b.y - b.r * 0.55} L${b.x + b.r * 1.85} ${b.y} L${b.x + b.r * 0.55} ${b.y + b.r * 0.55} L${b.x} ${b.y + b.r * 1.85} L${b.x - b.r * 0.55} ${b.y + b.r * 0.55} L${b.x - b.r * 1.85} ${b.y} L${b.x - b.r * 0.55} ${b.y - b.r * 0.55} Z`}
              fill="#FFFFFF"
            />
          ) : (
            <circle cx={b.x} cy={b.y} r={b.r} fill="#FFFFFF" />
          )}
        </g>
      ))}
    </svg>
  );
}

function VerticalWhiteGarland({
  idPrefix,
  className = '',
  animationsDisabled = false,
}: {
  idPrefix: string;
  className?: string;
  animationsDisabled?: boolean;
}) {
  return (
    <svg className={className} viewBox="0 0 64 740" fill="none" preserveAspectRatio="xMidYMin meet">
      <defs>
        <radialGradient id={`${idPrefix}-vhalo`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="32%" stopColor="#FFFFFF" stopOpacity="0.42" />
          <stop offset="70%" stopColor="#E4E4E7" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
      </defs>

      <path
        d="M28 0 Q14 90 32 180 Q44 270 26 360 Q14 450 32 540 Q42 630 24 730"
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="1.35"
        strokeLinecap="round"
      />

      {VERTICAL_GARLAND_BULBS.map((b, idx) => (
        <g
          key={`${idPrefix}-v-${idx}`}
          className={animationsDisabled ? '' : b.alt ? 'winter-twinkle-alt' : 'winter-twinkle'}
        >
          <circle cx={b.x} cy={b.y} r={b.halo} fill={`url(#${idPrefix}-vhalo)`} />
          {b.star ? (
            <path
              d={`M${b.x} ${b.y - b.r * 1.8} L${b.x + b.r * 0.52} ${b.y - b.r * 0.52} L${b.x + b.r * 1.8} ${b.y} L${b.x + b.r * 0.52} ${b.y + b.r * 0.52} L${b.x} ${b.y + b.r * 1.8} L${b.x - b.r * 0.52} ${b.y + b.r * 0.52} L${b.x - b.r * 1.8} ${b.y} L${b.x - b.r * 0.52} ${b.y - b.r * 0.52} Z`}
              fill="#FFFFFF"
            />
          ) : (
            <circle cx={b.x} cy={b.y} r={b.r} fill="#FFFFFF" />
          )}
        </g>
      ))}
    </svg>
  );
}

export function AnimatedChainsBackdrop({
  animationsDisabled = false,
}: {
  animationsDisabled?: boolean;
}) {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Subtle Modern Alt Micro-Dot Architectural Grid */}
      <div
        className="absolute inset-0 opacity-[0.14]"
        style={{
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.45) 0.75px, transparent 0.75px)',
          backgroundSize: '32px 32px',
          maskImage:
            'radial-gradient(ellipse 80% 70% at 50% 42%, black 25%, transparent 90%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 80% 70% at 50% 42%, black 25%, transparent 90%)',
        }}
      />

      {/* Fine Cyber-Editorial Hairline Cross-Axis */}
      <div className="hidden lg:block absolute inset-y-0 left-12 w-px bg-gradient-to-b from-transparent via-white/[0.06] to-transparent" />
      <div className="hidden lg:block absolute inset-y-0 right-12 w-px bg-gradient-to-b from-transparent via-white/[0.06] to-transparent" />

      {/* Ambient Glacial Sapphire & Indigo Mist */}
      <div
        className={`absolute -top-32 left-1/2 -translate-x-1/2 w-[520px] sm:w-[920px] h-[300px] sm:h-[440px] rounded-full ${
          animationsDisabled ? '' : 'animate-neon-breathe'
        }`}
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(125,211,252,0.12) 0%, rgba(129,140,248,0.04) 52%, transparent 76%)',
        }}
      />
      <div
        className={`absolute bottom-[-140px] left-[-100px] w-[360px] sm:w-[560px] h-[360px] sm:h-[560px] rounded-full ${
          animationsDisabled ? '' : 'animate-neon-breathe-delayed'
        }`}
        style={{
          background:
            'radial-gradient(circle at center, rgba(129,140,248,0.11) 0%, rgba(96,165,250,0.03) 50%, transparent 75%)',
        }}
      />
      <div
        className={`absolute top-[42%] right-[-120px] w-[320px] sm:w-[500px] h-[320px] sm:h-[500px] rounded-full ${
          animationsDisabled ? '' : 'animate-neon-breathe'
        }`}
        style={{
          background:
            'radial-gradient(circle at center, rgba(125,211,252,0.09) 0%, rgba(129,140,248,0.025) 50%, transparent 75%)',
        }}
      />

      {/* Left & Right Vertical White Garlands (Desktop/Tablet, below top hero/header) */}
      <div className="hidden md:block absolute top-[26%] left-2 lg:left-5 w-14 opacity-50">
        <VerticalWhiteGarland
          idPrefix="garland-vl"
          animationsDisabled={animationsDisabled}
          className="w-full h-[600px] drop-shadow-[0_0_10px_rgba(255,255,255,0.38)]"
        />
      </div>
      <div className="hidden md:block absolute top-[28%] right-2 lg:right-5 w-14 opacity-50">
        <VerticalWhiteGarland
          idPrefix="garland-vr"
          animationsDisabled={animationsDisabled}
          className="w-full h-[600px] drop-shadow-[0_0_10px_rgba(255,255,255,0.38)]"
        />
      </div>

      {/* MOBILE-ONLY (md:hidden): Delicate Vertical White Fairy-Light Garlands along screen edges */}
      <div className="md:hidden absolute top-[17%] -left-2 w-8 opacity-65">
        <VerticalWhiteGarland
          idPrefix="garland-mvl"
          animationsDisabled={animationsDisabled}
          className="w-full h-[460px] drop-shadow-[0_0_9px_rgba(255,255,255,0.45)]"
        />
      </div>
      <div className="md:hidden absolute top-[19%] -right-2 w-8 opacity-65">
        <VerticalWhiteGarland
          idPrefix="garland-mvr"
          animationsDisabled={animationsDisabled}
          className="w-full h-[460px] drop-shadow-[0_0_9px_rgba(255,255,255,0.45)]"
        />
      </div>

      {/* Bottom Draped Glowing White Garlands */}
      <div className="absolute bottom-6 sm:bottom-8 -left-12 sm:-left-16 w-[380px] sm:w-[980px] -rotate-[7deg] opacity-75 sm:opacity-65">
        <WhiteGlowingGarlandStrip
          idPrefix="garland-bl"
          animationsDisabled={animationsDisabled}
          className="w-full h-12 sm:h-16 drop-shadow-[0_0_12px_rgba(255,255,255,0.45)]"
        />
      </div>
      <div className="absolute bottom-5 sm:bottom-7 -right-16 sm:-right-20 w-[440px] sm:w-[980px] rotate-[8deg] opacity-55 sm:opacity-65">
        <WhiteGlowingGarlandStrip
          idPrefix="garland-br"
          animationsDisabled={animationsDisabled}
          className="w-full h-12 sm:h-16 drop-shadow-[0_0_12px_rgba(255,255,255,0.45)]"
        />
      </div>
    </div>
  );
}
