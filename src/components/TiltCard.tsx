import React from 'react';

interface TiltCardProps {
  children: React.ReactNode;
  className?: string;
  liteMode?: boolean;
  maxTilt?: number;
}

/**
 * Скляна картка з плавним підйомом та статичним сапфіровим відблиском при наведенні
 * (без 3D-нахилу за курсором).
 */
export function TiltCard({
  children,
  className = '',
  liteMode = false,
}: TiltCardProps) {
  return (
    <div
      className={`relative overflow-hidden transition-all duration-300 ease-out ${
        liteMode
          ? ''
          : 'hover:-translate-y-1 hover:border-[#7dd3fc]/38 hover:shadow-[0_24px_60px_rgba(0,0,0,0.62),0_0_28px_rgba(125,211,252,0.12)]'
      } ${className}`}
    >
      {!liteMode && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#7dd3fc]/40 to-transparent opacity-60"
        />
      )}
      <div className="relative h-full">{children}</div>
    </div>
  );
}
