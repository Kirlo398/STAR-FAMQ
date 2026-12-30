import { useId, type CSSProperties } from 'react';

interface SnowFlakeSpec {
  id: number;
  left: string;
  size: number;
  duration: string;
  delay: string;
  drift: string;
  opacity: number;
  mobileVisible: boolean;
  mobileOnly?: boolean;
  isStar?: boolean;
  isCrystal?: boolean;
}

const SNOWFLAKES: SnowFlakeSpec[] = [
  { id: 1, left: '4%', size: 4, duration: '15s', delay: '-2s', drift: '18px', opacity: 0.48, mobileVisible: true },
  { id: 2, left: '11%', size: 6, duration: '19s', delay: '-11s', drift: '-16px', opacity: 0.45, mobileVisible: true, isStar: true },
  { id: 3, left: '18%', size: 3, duration: '13s', delay: '-6s', drift: '14px', opacity: 0.45, mobileVisible: true },
  { id: 4, left: '25%', size: 5, duration: '17s', delay: '-14s', drift: '-20px', opacity: 0.34, mobileVisible: false },
  { id: 5, left: '33%', size: 4, duration: '14s', delay: '-4s', drift: '22px', opacity: 0.48, mobileVisible: true },
  { id: 6, left: '41%', size: 7, duration: '21s', delay: '-9s', drift: '-14px', opacity: 0.46, mobileVisible: true, isStar: true },
  { id: 7, left: '48%', size: 3, duration: '12.5s', delay: '-1s', drift: '12px', opacity: 0.44, mobileVisible: true },
  { id: 8, left: '56%', size: 5, duration: '18s', delay: '-13s', drift: '-18px', opacity: 0.36, mobileVisible: false },
  { id: 9, left: '63%', size: 4, duration: '15.5s', delay: '-7s', drift: '16px', opacity: 0.5, mobileVisible: true },
  { id: 10, left: '70%', size: 6, duration: '20s', delay: '-15s', drift: '-22px', opacity: 0.44, mobileVisible: true, isStar: true },
  { id: 11, left: '77%', size: 3, duration: '13.5s', delay: '-3s', drift: '15px', opacity: 0.45, mobileVisible: true },
  { id: 12, left: '84%', size: 5, duration: '16.5s', delay: '-10s', drift: '-15px', opacity: 0.38, mobileVisible: false },
  { id: 13, left: '91%', size: 4, duration: '14.5s', delay: '-5s', drift: '19px', opacity: 0.48, mobileVisible: true },
  { id: 14, left: '96%', size: 6, duration: '18.5s', delay: '-12s', drift: '-14px', opacity: 0.36, mobileVisible: false, isStar: true },
  // Extra crystal snowflakes visible strictly on mobile phones
  { id: 15, left: '8%', size: 8, duration: '16s', delay: '-3s', drift: '16px', opacity: 0.56, mobileVisible: true, mobileOnly: true, isCrystal: true },
  { id: 16, left: '28%', size: 7, duration: '14.5s', delay: '-9s', drift: '-14px', opacity: 0.5, mobileVisible: true, mobileOnly: true, isCrystal: true },
  { id: 17, left: '67%', size: 8, duration: '17s', delay: '-6s', drift: '15px', opacity: 0.55, mobileVisible: true, mobileOnly: true, isCrystal: true },
  { id: 18, left: '87%', size: 7, duration: '15s', delay: '-11s', drift: '-16px', opacity: 0.52, mobileVisible: true, mobileOnly: true, isCrystal: true },
];

export function WinterSnowfallOverlay({ enabled }: { enabled: boolean }) {
  if (!enabled) return null;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-[6] overflow-hidden select-none"
      aria-hidden="true"
    >
      {SNOWFLAKES.map((flake) => {
        const style = {
          left: flake.left,
          '--snow-duration': flake.duration,
          '--snow-delay': flake.delay,
          '--snow-drift': flake.drift,
          '--snow-opacity': String(flake.opacity),
        } as CSSProperties;

        return (
          <span
            key={flake.id}
            style={style}
            className={`winter-flake absolute -top-6 ${
              flake.mobileOnly
                ? 'block md:hidden'
                : flake.mobileVisible
                  ? 'block'
                  : 'hidden sm:block'
            }`}
          >
            {flake.isCrystal ? (
              <svg
                width={flake.size * 2}
                height={flake.size * 2}
                viewBox="0 0 24 24"
                fill="none"
                className="text-white/90 drop-shadow-[0_0_7px_rgba(255,255,255,0.75)]"
              >
                <path
                  d="M12 2V22M3.34 7L20.66 17M20.66 7L3.34 17M9.5 4.5L12 7L14.5 4.5M9.5 19.5L12 17L14.5 19.5M4.5 10L7.5 10.5L6.2 7.5M19.5 14L16.5 13.5L17.8 16.5M19.5 10L16.5 10.5L17.8 7.5M4.5 14L7.5 13.5L6.2 16.5"
                  stroke="currentColor"
                  strokeWidth="1.35"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            ) : flake.isStar ? (
              <svg
                width={flake.size * 2}
                height={flake.size * 2}
                viewBox="0 0 16 16"
                fill="none"
                className="text-white drop-shadow-[0_0_6px_rgba(255,255,255,0.65)]"
              >
                <path
                  d="M8 0.5L9.1 6.9L15.5 8L9.1 9.1L8 15.5L6.9 9.1L0.5 8L6.9 6.9L8 0.5Z"
                  fill="currentColor"
                />
              </svg>
            ) : (
              <span
                className="block rounded-full bg-gradient-to-br from-white to-zinc-300/80 shadow-[0_0_8px_rgba(255,255,255,0.5)]"
                style={{ width: flake.size, height: flake.size }}
              />
            )}
          </span>
        );
      })}
    </div>
  );
}

/**
 * Sleek Top-of-Hero Alt/Nefar Chrome Crown & Cyber-Sigil Horizon Crest.
 */
export function TopNefarCrown({
  animationsDisabled = false,
  compact = false,
  className = '',
}: {
  animationsDisabled?: boolean;
  compact?: boolean;
  className?: string;
}) {
  const twinkleA = animationsDisabled ? '' : 'winter-twinkle';
  const twinkleB = animationsDisabled ? '' : 'winter-twinkle-alt';

  return (
    <div
      className={`pointer-events-none mx-auto w-full ${
        compact ? 'max-w-[420px]' : 'max-w-[640px]'
      } select-none ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 640 76" fill="none" className="w-full h-auto drop-shadow-[0_0_14px_rgba(255,255,255,0.25)]">
        <defs>
          <linearGradient id="topCrownChrome" x1="40" y1="38" x2="600" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="22%" stopColor="#A1A1AA" stopOpacity="0.45" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="78%" stopColor="#A1A1AA" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="topCrownBlade" x1="250" y1="10" x2="390" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="55%" stopColor="#D4D4D8" />
            <stop offset="100%" stopColor="#52525B" />
          </linearGradient>
        </defs>

        {/* Sweeping liquid-chrome horizon arc */}
        <path
          d="M36 46 Q320 6 604 46"
          stroke="url(#topCrownChrome)"
          strokeWidth="1.15"
          strokeLinecap="round"
        />
        <path
          d="M110 52 Q320 18 530 52"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth="0.85"
          strokeDasharray="4 6"
          strokeLinecap="round"
        />

        {/* Symmetrical cyber-sigil chrome wings */}
        <path
          d="M212 31 C246 25 272 19 294 28 C272 28 248 33 212 31 Z"
          fill="url(#topCrownBlade)"
          fillOpacity="0.82"
        />
        <path
          d="M428 31 C394 25 368 19 346 28 C368 28 392 33 428 31 Z"
          fill="url(#topCrownBlade)"
          fillOpacity="0.82"
        />

        {/* Vertical razor needle */}
        <line x1="320" y1="4" x2="320" y2="66" stroke="url(#topCrownChrome)" strokeWidth="1" />

        {/* Center Diamond Gothic Chrome Star */}
        <path
          d="M320 12 L323.2 25.8 L337 29 L323.2 32.2 L320 46 L316.8 32.2 L303 29 L316.8 25.8 Z"
          fill="#FFFFFF"
        />
        <circle cx="320" cy="29" r="2.2" fill="#050506" stroke="#FFFFFF" strokeWidth="0.9" />

        {/* Flanking tactical crosshairs & micro diamond glints */}
        <g className={twinkleA}>
          <path d="M164 33 L165.4 37.6 L170 39 L165.4 40.4 L164 45 L162.6 40.4 L158 39 L162.6 37.6 Z" fill="#FFFFFF" fillOpacity="0.85" />
          <path d="M476 33 L477.4 37.6 L482 39 L477.4 40.4 L476 45 L474.6 40.4 L470 39 L474.6 37.6 Z" fill="#FFFFFF" fillOpacity="0.85" />
        </g>

        <g className={twinkleB}>
          <path d="M96 42 V48 M93 45 H99" stroke="rgba(255,255,255,0.6)" strokeWidth="1.1" />
          <path d="M544 42 V48 M541 45 H547" stroke="rgba(255,255,255,0.6)" strokeWidth="1.1" />
          <circle cx="248" cy="27" r="1.4" fill="#FFFFFF" fillOpacity="0.8" />
          <circle cx="392" cy="27" r="1.4" fill="#FFFFFF" fillOpacity="0.8" />
        </g>
      </svg>
    </div>
  );
}

/**
 * Alt/Nefar Hero Cybersigilism Aura & Chrome Crosshair Orbit behind the STAR emblem.
 */
export function HeroChromeSigilAura() {
  return (
    <div
      className="pointer-events-none absolute inset-x-0 -top-2 sm:top-0 flex justify-center overflow-hidden select-none"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 720 340"
        fill="none"
        className="w-[min(98vw,720px)] h-auto opacity-55"
      >
        <defs>
          <linearGradient id="heroSigilChrome" x1="120" y1="20" x2="600" y2="320" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.05" />
            <stop offset="35%" stopColor="#E4E4E7" stopOpacity="0.45" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.7" />
            <stop offset="65%" stopColor="#A1A1AA" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.05" />
          </linearGradient>
        </defs>

        {/* Orbital thin razor rings */}
        <ellipse
          cx="360"
          cy="168"
          rx="270"
          ry="92"
          transform="rotate(-9 360 168)"
          stroke="url(#heroSigilChrome)"
          strokeWidth="1"
          strokeDasharray="6 6"
        />
        <ellipse
          cx="360"
          cy="168"
          rx="240"
          ry="74"
          transform="rotate(8 360 168)"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="0.9"
        />

        {/* Cybersigilism sharp left & right chrome wing spikes */}
        <path
          d="M92 162 C132 146 154 128 186 108 C164 134 148 148 118 164 C146 174 166 188 184 214 C150 194 128 178 92 162 Z"
          fill="url(#heroSigilChrome)"
          fillOpacity="0.45"
        />
        <path
          d="M628 162 C588 146 566 128 534 108 C556 134 572 148 602 164 C574 174 554 188 536 214 C570 194 592 178 628 162 Z"
          fill="url(#heroSigilChrome)"
          fillOpacity="0.45"
        />

        {/* Crosshair coordinate ticks */}
        <path d="M58 168 H108 M612 168 H662" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
        <path d="M138 66 V78 M132 72 H144" stroke="rgba(255,255,255,0.45)" strokeWidth="1.2" />
        <path d="M582 66 V78 M576 72 H588" stroke="rgba(255,255,255,0.45)" strokeWidth="1.2" />
        <path d="M122 258 L124 265 L131 267 L124 269 L122 276 L120 269 L113 267 L120 265 Z" fill="#FFFFFF" fillOpacity="0.7" />
        <path d="M598 258 L600 265 L607 267 L600 269 L598 276 L596 269 L589 267 L596 265 Z" fill="#FFFFFF" fillOpacity="0.7" />
      </svg>
    </div>
  );
}

/**
 * Alt/Nefar Cybersigilism Razor Wing Star Emblem (replaces cartoon characters on NG block).
 */
export function NefarTribalStar({
  className = '',
  flipped = false,
}: {
  className?: string;
  flipped?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      className={className}
      style={flipped ? { transform: 'scaleX(-1)' } : undefined}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="nefarWingChrome" x1="10" y1="10" x2="110" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="50%" stopColor="#A1A1AA" />
          <stop offset="100%" stopColor="#3F3F46" />
        </linearGradient>
      </defs>

      {/* Sharp Gothic Tribal Crescent & Spikes */}
      <path
        d="M16 60 C34 44 48 24 62 8 C54 30 46 46 34 58 C56 54 80 42 106 24 C86 48 64 62 38 66 C64 72 86 86 102 108 C74 90 52 78 30 74 C44 88 54 100 62 114 C46 98 32 78 16 60 Z"
        fill="url(#nefarWingChrome)"
        fillOpacity="0.88"
      />
      {/* Precision 4-Point Chrome Star Core */}
      <path
        d="M68 42 L72 56 L86 60 L72 64 L68 78 L64 64 L50 60 L64 56 Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

/**
 * Sharp Chrome Orbital Crosshair Sigil (replaces cartoon fox on forms / promo cards).
 */
export function ChromeCrosshairRing({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 96" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sigilRingGrad" x1="8" y1="8" x2="88" y2="88" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#A1A1AA" />
          <stop offset="100%" stopColor="#52525B" />
        </linearGradient>
      </defs>

      <circle cx="48" cy="48" r="34" stroke="url(#sigilRingGrad)" strokeWidth="1.2" strokeDasharray="4 4" />
      <ellipse cx="48" cy="48" rx="41" ry="15" transform="rotate(-24 48 48)" stroke="rgba(255,255,255,0.45)" strokeWidth="1.1" />
      <ellipse cx="48" cy="48" rx="41" ry="15" transform="rotate(24 48 48)" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />

      {/* Center razor star */}
      <path
        d="M48 20 L52.5 43.5 L76 48 L52.5 52.5 L48 76 L43.5 52.5 L20 48 L43.5 43.5 Z"
        fill="url(#sigilRingGrad)"
      />
      <circle cx="48" cy="48" r="3.5" fill="#050506" stroke="#FFFFFF" strokeWidth="1.2" />
    </svg>
  );
}

/**
 * Alt Chrome Media Crest (replaces cartoon penguin on Media page).
 */
export function ChromeSoundwaveSigil({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 72 72" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="mediaSigilGrad" x1="6" y1="6" x2="66" y2="66" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#71717A" />
        </linearGradient>
      </defs>

      <rect
        x="14"
        y="14"
        width="44"
        height="44"
        rx="12"
        transform="rotate(45 36 36)"
        stroke="url(#mediaSigilGrad)"
        strokeWidth="1.25"
      />
      <path
        d="M36 14 L39 33 L58 36 L39 39 L36 58 L33 39 L14 36 L33 33 Z"
        fill="url(#mediaSigilGrad)"
      />
      <circle cx="36" cy="36" r="4.5" fill="#050506" stroke="#FFFFFF" strokeWidth="1.4" />
    </svg>
  );
}

/**
 * MOBILE-ONLY (md:hidden) Chrome New Year Hero Framing:
 * Hanging silver mirror baubles, frosted pine needles, 6-point crystal snowflakes & fairy lights.
 */
export function MobileNewYearHeroAccents({
  animationsDisabled = false,
}: {
  animationsDisabled?: boolean;
}) {
  const twinkleA = animationsDisabled ? '' : 'winter-twinkle';
  const twinkleB = animationsDisabled ? '' : 'winter-twinkle-alt';

  return (
    <div
      className="md:hidden pointer-events-none absolute inset-x-0 top-0 h-[310px] overflow-hidden select-none z-0"
      aria-hidden="true"
    >
      {/* Left Side Silver Pine Sprig + Hanging Chrome Mirror Bauble + Crystal Snowflake */}
      <svg
        viewBox="0 0 120 260"
        fill="none"
        className="absolute -left-2 top-3 w-[88px] h-auto opacity-90 drop-shadow-[0_0_12px_rgba(255,255,255,0.28)]"
      >
        <defs>
          <radialGradient id="mobBaubleL" cx="35%" cy="30%" r="65%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="45%" stopColor="#D4D4D8" />
            <stop offset="82%" stopColor="#52525B" />
            <stop offset="100%" stopColor="#18181B" />
          </radialGradient>
          <radialGradient id="mobFairyGlowL" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="40%" stopColor="#E4E4E7" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Silver frosted pine branch arc */}
        <path d="M2 18 Q36 30 68 18" stroke="#A1A1AA" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M12 20 L4 8 M20 22 L15 7 M28 24 L25 9 M38 24 L37 9 M48 23 L50 9 M16 22 L8 34 M26 24 L21 37 M38 24 L36 38 M50 22 L52 35" stroke="#E4E4E7" strokeWidth="1.05" strokeOpacity="0.72" strokeLinecap="round" />

        {/* Hanging thread & Chrome Mirror Bauble */}
        <line x1="28" y1="24" x2="28" y2="76" stroke="rgba(255,255,255,0.55)" strokeWidth="1" />
        <rect x="24" y="75" width="8" height="4.5" rx="1.2" fill="#E4E4E7" />
        <circle cx="28" cy="95" r="16" fill="url(#mobBaubleL)" stroke="rgba(255,255,255,0.55)" strokeWidth="1" />
        {/* Star highlight on bauble */}
        <path d="M23 86 L24.2 89.5 L27.5 90.5 L24.2 91.5 L23 95 L21.8 91.5 L18.5 90.5 L21.8 89.5 Z" fill="#FFFFFF" />

        {/* Smaller hanging chrome icicle drop */}
        <line x1="56" y1="21" x2="56" y2="54" stroke="rgba(255,255,255,0.42)" strokeWidth="0.9" />
        <path d="M56 54 L61 66 L56 84 L51 66 Z" fill="#F4F4F5" fillOpacity="0.88" stroke="#FFFFFF" strokeWidth="0.7" />

        {/* Crisp 6-point crystal snowflake */}
        <g transform="translate(22 162)" className={twinkleA}>
          <path
            d="M0 -14 V14 M-12.1 -7 L12.1 7 M12.1 -7 L-12.1 7 M-3 -10.5 L0 -7.5 L3 -10.5 M-3 10.5 L0 7.5 L3 10.5 M-10.5 -3 L-6.8 -4 L-7.8 -7.8 M10.5 3 L6.8 4 L7.8 7.8 M10.5 -3 L6.8 -4 L7.8 -7.8 M-10.5 3 L-6.8 4 L-7.8 7.8"
            stroke="#FFFFFF"
            strokeWidth="1.25"
            strokeLinecap="round"
            strokeOpacity="0.88"
          />
        </g>

        {/* Glowing white fairy-light glints */}
        <g className={twinkleB}>
          <circle cx="42" cy="134" r="10" fill="url(#mobFairyGlowL)" />
          <circle cx="42" cy="134" r="2.2" fill="#FFFFFF" />
          <circle cx="14" cy="212" r="9" fill="url(#mobFairyGlowL)" />
          <circle cx="14" cy="212" r="2" fill="#FFFFFF" />
        </g>
      </svg>

      {/* Right Side Silver Pine Sprig + Hanging Chrome Star Ornament + Crystal Snowflake */}
      <svg
        viewBox="0 0 120 260"
        fill="none"
        className="absolute -right-2 top-3 w-[88px] h-auto opacity-90 drop-shadow-[0_0_12px_rgba(255,255,255,0.28)]"
      >
        <defs>
          <radialGradient id="mobBaubleR" cx="65%" cy="30%" r="65%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="45%" stopColor="#D4D4D8" />
            <stop offset="82%" stopColor="#52525B" />
            <stop offset="100%" stopColor="#18181B" />
          </radialGradient>
          <radialGradient id="mobFairyGlowR" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="40%" stopColor="#E4E4E7" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Silver frosted pine branch arc */}
        <path d="M118 18 Q84 30 52 18" stroke="#A1A1AA" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M108 20 L116 8 M100 22 L105 7 M92 24 L95 9 M82 24 L83 9 M72 23 L70 9 M104 22 L112 34 M94 24 L99 37 M82 24 L84 38 M70 22 L68 35" stroke="#E4E4E7" strokeWidth="1.05" strokeOpacity="0.72" strokeLinecap="round" />

        {/* Hanging thread & Chrome Mirror Bauble */}
        <line x1="92" y1="24" x2="92" y2="82" stroke="rgba(255,255,255,0.55)" strokeWidth="1" />
        <rect x="88" y="81" width="8" height="4.5" rx="1.2" fill="#E4E4E7" />
        <circle cx="92" cy="100" r="15" fill="url(#mobBaubleR)" stroke="rgba(255,255,255,0.55)" strokeWidth="1" />
        <path d="M87 91 L88.2 94.5 L91.5 95.5 L88.2 96.5 L87 100 L85.8 96.5 L82.5 95.5 L85.8 94.5 Z" fill="#FFFFFF" />

        {/* Hanging chrome 4-point New Year Star ornament */}
        <line x1="64" y1="21" x2="64" y2="52" stroke="rgba(255,255,255,0.45)" strokeWidth="0.9" />
        <path d="M64 52 L67 62 L77 65 L67 68 L64 78 L61 68 L51 65 L61 62 Z" fill="#FFFFFF" fillOpacity="0.92" />

        {/* Crisp 6-point crystal snowflake */}
        <g transform="translate(96 172)" className={twinkleB}>
          <path
            d="M0 -13 V13 M-11.2 -6.5 L11.2 6.5 M11.2 -6.5 L-11.2 6.5 M-2.8 -9.5 L0 -6.8 L2.8 -9.5 M-2.8 9.5 L0 6.8 L2.8 9.5 M-9.5 -2.8 L-6.2 -3.7 L-7.2 -7.2 M9.5 2.8 L6.2 3.7 L7.2 7.2 M9.5 -2.8 L6.2 -3.7 L7.2 -7.2 M-9.5 2.8 L-6.2 3.7 L-7.2 7.2"
            stroke="#FFFFFF"
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeOpacity="0.88"
          />
        </g>

        {/* Glowing white fairy-light glints */}
        <g className={twinkleA}>
          <circle cx="76" cy="142" r="10" fill="url(#mobFairyGlowR)" />
          <circle cx="76" cy="142" r="2.2" fill="#FFFFFF" />
          <circle cx="104" cy="218" r="9" fill="url(#mobFairyGlowR)" />
          <circle cx="104" cy="218" r="2" fill="#FFFFFF" />
        </g>
      </svg>
    </div>
  );
}

/**
 * MOBILE-ONLY (md:hidden) Draped Silver Pine, Chrome Baubles & White Fairy-Light Garland Divider
 * placed cleanly between sections on mobile phones.
 */
export function MobileNewYearFestiveGarlandDivider({
  idPrefix = 'mob-ny-garland',
  animationsDisabled = false,
  className = '',
}: {
  idPrefix?: string;
  animationsDisabled?: boolean;
  className?: string;
}) {
  const twinkleA = animationsDisabled ? '' : 'winter-twinkle';
  const twinkleB = animationsDisabled ? '' : 'winter-twinkle-alt';

  return (
    <div
      className={`md:hidden pointer-events-none w-full overflow-hidden select-none -my-2 ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 420 74"
        fill="none"
        className="w-full h-auto drop-shadow-[0_0_12px_rgba(255,255,255,0.28)]"
      >
        <defs>
          <radialGradient id={`${idPrefix}-halo`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="35%" stopColor="#E4E4E7" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${idPrefix}-bauble`} cx="35%" cy="30%" r="68%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="50%" stopColor="#D4D4D8" />
            <stop offset="88%" stopColor="#52525B" />
            <stop offset="100%" stopColor="#18181B" />
          </radialGradient>
          <linearGradient id={`${idPrefix}-cord`} x1="0" y1="0" x2="420" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.12" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.12" />
          </linearGradient>
        </defs>

        {/* Draped double silver garland curve */}
        <path
          d="M6 12 Q105 40 210 14 Q315 40 414 12"
          stroke={`url(#${idPrefix}-cord)`}
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <path
          d="M6 16 Q105 33 210 18 Q315 33 414 16"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="0.9"
          strokeDasharray="3 4"
        />

        {/* Delicate frosted pine needles along the curve */}
        <path
          d="M42 22 L38 11 M58 25 L56 14 M76 28 L75 16 M94 29 L95 17 M114 28 L116 17 M134 25 L137 14 M154 22 L158 11 M266 22 L262 11 M286 25 L283 14 M306 28 L304 17 M326 29 L325 17 M344 28 L345 16 M362 25 L364 14 M378 22 L382 11"
          stroke="rgba(228,228,231,0.52)"
          strokeWidth="1"
          strokeLinecap="round"
        />

        {/* Center Hanging Chrome New Year Star & Baubles */}
        <line x1="105" y1="29" x2="105" y2="44" stroke="rgba(255,255,255,0.5)" strokeWidth="0.9" />
        <circle cx="105" cy="52" r="8" fill={`url(#${idPrefix}-bauble)`} stroke="rgba(255,255,255,0.5)" strokeWidth="0.8" />
        <circle cx="102.5" cy="49.5" r="1.8" fill="#FFFFFF" fillOpacity="0.9" />

        <line x1="210" y1="16" x2="210" y2="35" stroke="rgba(255,255,255,0.65)" strokeWidth="1" />
        <path
          d="M210 34 L213.6 46.4 L226 50 L213.6 53.6 L210 66 L206.4 53.6 L194 50 L206.4 46.4 Z"
          fill="#FFFFFF"
        />

        <line x1="315" y1="29" x2="315" y2="44" stroke="rgba(255,255,255,0.5)" strokeWidth="0.9" />
        <circle cx="315" cy="52" r="8" fill={`url(#${idPrefix}-bauble)`} stroke="rgba(255,255,255,0.5)" strokeWidth="0.8" />
        <circle cx="312.5" cy="49.5" r="1.8" fill="#FFFFFF" fillOpacity="0.9" />

        {/* Hanging crystal icicles */}
        <path d="M158 21 L161.5 30 L158 41 L154.5 30 Z" fill="#E4E4E7" fillOpacity="0.78" />
        <path d="M262 21 L265.5 30 L262 41 L258.5 30 Z" fill="#E4E4E7" fillOpacity="0.78" />

        {/* Glowing white fairy lights */}
        <g className={twinkleA}>
          <circle cx="38" cy="24" r="10" fill={`url(#${idPrefix}-halo)`} />
          <circle cx="38" cy="24" r="2.2" fill="#FFFFFF" />
          <circle cx="142" cy="27" r="11" fill={`url(#${idPrefix}-halo)`} />
          <circle cx="142" cy="27" r="2.3" fill="#FFFFFF" />
          <circle cx="278" cy="27" r="11" fill={`url(#${idPrefix}-halo)`} />
          <circle cx="278" cy="27" r="2.3" fill="#FFFFFF" />
          <circle cx="382" cy="24" r="10" fill={`url(#${idPrefix}-halo)`} />
          <circle cx="382" cy="24" r="2.2" fill="#FFFFFF" />
        </g>

        <g className={twinkleB}>
          <circle cx="72" cy="29" r="9.5" fill={`url(#${idPrefix}-halo)`} />
          <circle cx="72" cy="29" r="2" fill="#FFFFFF" />
          <circle cx="176" cy="20" r="10" fill={`url(#${idPrefix}-halo)`} />
          <circle cx="176" cy="20" r="2.1" fill="#FFFFFF" />
          <circle cx="244" cy="20" r="10" fill={`url(#${idPrefix}-halo)`} />
          <circle cx="244" cy="20" r="2.1" fill="#FFFFFF" />
          <circle cx="348" cy="29" r="9.5" fill={`url(#${idPrefix}-halo)`} />
          <circle cx="348" cy="29" r="2" fill="#FFFFFF" />
        </g>
      </svg>
    </div>
  );
}

/**
 * MOBILE-ONLY (md:hidden) Frosted Crystal Icicles & Snowflake Corner Ornaments for Cards.
 */
export function MobileNewYearCardFrostCorners({
  animationsDisabled = false,
}: {
  animationsDisabled?: boolean;
}) {
  const twinkle = animationsDisabled ? '' : 'winter-twinkle';
  const icicleGradId = useId();

  return (
    <div
      className="md:hidden pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] select-none"
      aria-hidden="true"
    >
      {/* Top frosted crystal icicles strip */}
      <svg
        viewBox="0 0 360 22"
        fill="none"
        preserveAspectRatio="none"
        className="absolute top-0 inset-x-0 w-full h-5 opacity-60"
      >
        <path
          d="M0 0 H360 L352 6 L346 1 L334 11 L326 2 L310 7 L300 1 L282 14 L274 2 L252 6 L240 1 L220 9 L210 2 L180 15 L170 2 L144 8 L134 1 L110 12 L100 2 L76 6 L64 1 L42 13 L32 2 L14 7 L6 1 Z"
          fill={`url(#${icicleGradId})`}
        />
        <defs>
          <linearGradient id={icicleGradId} x1="0" y1="0" x2="0" y2="16" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#E4E4E7" stopOpacity="0.04" />
          </linearGradient>
        </defs>
      </svg>

      {/* Bottom-left & top-left mini crystal snowflakes */}
      <svg
        viewBox="0 0 32 32"
        fill="none"
        className={`absolute bottom-2.5 left-2.5 w-6 h-6 text-white/55 ${twinkle}`}
      >
        <path
          d="M16 3V29M4.7 9.5L27.3 22.5M27.3 9.5L4.7 22.5M12.5 6L16 9L19.5 6M12.5 26L16 23L19.5 26"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
      </svg>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className={`absolute top-3 left-3 w-5 h-5 text-white/50 ${twinkle}`}
      >
        <path
          d="M12 2L13.8 10.2L22 12L13.8 13.8L12 22L10.2 13.8L2 12L10.2 10.2L12 2Z"
          fill="currentColor"
        />
      </svg>
    </div>
  );
}
