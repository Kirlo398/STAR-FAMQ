import { useState } from 'react';
import { Shield } from 'lucide-react';

export function ChromeStarDivider({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-3 sm:gap-4 ${className}`} aria-hidden="true">
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#7dd3fc]/25 to-[#bad4ff]/70" />
      <svg width="20" height="14" viewBox="0 0 24 14" fill="none" className="text-[#a5c8ff]/80 shrink-0">
        <path
          d="M2 7H16M19 2L22 7L19 12"
          stroke="currentColor"
          strokeWidth="1.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none" className="shrink-0 drop-shadow-[0_0_12px_rgba(125,211,252,0.45)]">
        <path
          d="M14 0.5L16.4 11.6L27.5 14L16.4 16.4L14 27.5L11.6 16.4L0.5 14L11.6 11.6L14 0.5Z"
          fill="url(#chromeStarGrad)"
        />
        <path
          d="M6 6L22 22M22 6L6 22"
          stroke="rgba(186,230,253,0.55)"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
        <defs>
          <linearGradient id="chromeStarGrad" x1="1" y1="1" x2="27" y2="27" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FFFFFF" />
            <stop offset="0.5" stopColor="#7DD3FC" />
            <stop offset="1" stopColor="#818CF8" />
          </linearGradient>
        </defs>
      </svg>
      <svg width="20" height="14" viewBox="0 0 24 14" fill="none" className="text-[#a5c8ff]/80 shrink-0">
        <path
          d="M22 7H8M5 2L2 7L5 12"
          stroke="currentColor"
          strokeWidth="1.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="h-px flex-1 bg-gradient-to-l from-transparent via-[#7dd3fc]/25 to-[#bad4ff]/70" />
    </div>
  );
}

export function ChromeCornerSigils() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]" aria-hidden="true">
      <span className="absolute top-3 left-3 w-4 h-4 border-t border-l border-[#7dd3fc]/40 rounded-tl-sm" />
      <span className="absolute top-3 right-3 w-4 h-4 border-t border-r border-[#818cf8]/40 rounded-tr-sm" />
      <span className="absolute bottom-3 left-3 w-4 h-4 border-b border-l border-[#818cf8]/32 rounded-bl-sm" />
      <span className="absolute bottom-3 right-3 w-4 h-4 border-b border-r border-[#7dd3fc]/32 rounded-br-sm" />
    </div>
  );
}

export function ChainPatternBorder() {
  return (
    <div className="w-full overflow-hidden py-1 opacity-55" aria-hidden="true">
      <svg className="w-full h-4" preserveAspectRatio="none" viewBox="0 0 1200 20" fill="none">
        <defs>
          <pattern id="chainLink" x="0" y="0" width="44" height="20" patternUnits="userSpaceOnUse">
            <rect
              x="2"
              y="5"
              width="24"
              height="10"
              rx="5"
              stroke="url(#chainChrome)"
              strokeWidth="1.5"
            />
            <rect
              x="20"
              y="7"
              width="22"
              height="6"
              rx="3"
              stroke="#71717A"
              strokeWidth="1.2"
            />
          </pattern>
          <linearGradient id="chainChrome" x1="0" y1="0" x2="44" y2="20" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FAFAFA" />
            <stop offset="0.5" stopColor="#71717A" />
            <stop offset="1" stopColor="#E4E4E7" />
          </linearGradient>
        </defs>
        <rect width="1200" height="20" fill="url(#chainLink)" />
      </svg>
    </div>
  );
}

interface MediaImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function MediaImage({
  src,
  alt,
  className = '',
  fallbackTitle = 'STAR famQ',
}: MediaImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-zinc-900 via-[#08080a] to-zinc-950 border border-zinc-800 p-6 text-center ${className}`}
      >
        <Shield className="w-8 h-8 text-zinc-400 mb-2" />
        <span className="font-gothic text-lg font-bold tracking-wider chrome-text">
          {fallbackTitle}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="eager"
      draggable={false}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
