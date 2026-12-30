import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Clock, Snowflake, Sparkles } from 'lucide-react';

export interface CountdownParts {
  targetYear: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isNewYearDay: boolean;
}

export function getNewYearCountdown(): CountdownParts {
  const now = new Date();
  const currentYear = now.getFullYear();
  const isJanFirst = now.getMonth() === 0 && now.getDate() === 1;
  const targetYear = currentYear + 1;
  const target = new Date(targetYear, 0, 1, 0, 0, 0, 0);
  const diffMs = Math.max(0, target.getTime() - now.getTime());

  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  return {
    targetYear,
    days,
    hours,
    minutes,
    seconds,
    isNewYearDay: isJanFirst,
  };
}

function DigitBox({
  value,
  label,
  accentClass,
  animationsDisabled,
}: {
  value: number;
  label: string;
  accentClass: string;
  animationsDisabled: boolean;
}) {
  const formatted = String(value).padStart(2, '0');

  return (
    <div
      className={`relative overflow-hidden rounded-xl sm:rounded-2xl border bg-[#060811]/95 px-2 py-1.5 sm:px-4 sm:py-2.5 text-center shadow-[0_10px_28px_-14px_rgba(56,189,248,0.4)] ${accentClass}`}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-white/10"
        aria-hidden="true"
      />
      <div className="relative h-6 sm:h-9 flex items-center justify-center overflow-hidden">
        {animationsDisabled ? (
          <span className="font-mono-tabular text-lg sm:text-3xl font-extrabold chrome-text tracking-wider">
            {formatted}
          </span>
        ) : (
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={formatted}
              initial={{ y: 14, opacity: 0, scale: 0.92 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: -14, opacity: 0, scale: 0.92 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="font-mono-tabular text-lg sm:text-3xl font-extrabold chrome-text tracking-wider inline-block"
            >
              {formatted}
            </motion.span>
          </AnimatePresence>
        )}
      </div>
      <p className="mt-0.5 text-[8px] sm:text-[10px] font-mono-tabular uppercase tracking-[0.16em] sm:tracking-[0.2em] text-zinc-400">
        {label}
      </p>
    </div>
  );
}

export function NewYearCountdownBanner({
  animationsDisabled = false,
}: {
  animationsDisabled?: boolean;
}) {
  const [countdown, setCountdown] = useState<CountdownParts>(() => getNewYearCountdown());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdown(getNewYearCountdown());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section
      aria-label="Відлік до Нового року"
      className="relative overflow-hidden rounded-2xl border border-sky-300/30 bg-gradient-to-r from-[#070b17] via-[#0c1124] to-[#110a22] p-2.5 sm:px-5 sm:py-4 shadow-[0_0_36px_-12px_rgba(56,189,248,0.38),inset_0_1px_0_rgba(255,255,255,0.2)]"
    >
      {/* Animated chrome sheen sweep */}
      {!animationsDisabled && (
        <div
          className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-sky-300/10 to-transparent animate-chrome-sweep"
          aria-hidden="true"
        />
      )}

      <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 sm:gap-3.5">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="w-8 h-8 sm:w-11 sm:h-11 rounded-xl border border-sky-300/40 bg-sky-400/12 flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(56,189,248,0.28)]">
            <Snowflake
              className={`w-4 h-4 sm:w-5 sm:h-5 text-sky-200 ${animationsDisabled ? '' : 'winter-twinkle'}`}
            />
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5 text-[9px] sm:text-[11px] font-mono-tabular uppercase tracking-[0.18em] text-sky-300">
              <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span className="truncate">НОВОРІЧНИЙ ТАЙМЕР {countdown.targetYear}</span>
            </div>
            <h2 className="font-gothic text-base sm:text-2xl font-bold tracking-[0.06em] chrome-text leading-tight">
              {countdown.isNewYearDay
                ? 'З НОВИМ РОКОМ, STAR FAMQ!'
                : 'ВСТИГНИ ДО НОВОГО РОКУ!'}
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5 shrink-0">
          <DigitBox
            value={countdown.days}
            label="Днів"
            accentClass="border-sky-300/35"
            animationsDisabled={animationsDisabled}
          />
          <DigitBox
            value={countdown.hours}
            label="Годин"
            accentClass="border-white/25"
            animationsDisabled={animationsDisabled}
          />
          <DigitBox
            value={countdown.minutes}
            label="Хвилин"
            accentClass="border-purple-400/35"
            animationsDisabled={animationsDisabled}
          />
          <DigitBox
            value={countdown.seconds}
            label="Секунд"
            accentClass="border-sky-300/50"
            animationsDisabled={animationsDisabled}
          />
        </div>
      </div>

      <div className="hidden sm:flex mt-2.5 pt-2 border-t border-white/10 flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular text-zinc-400">
        <span className="inline-flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-sky-300" />
          <span>Постав рекорд у 3D-дрифті до опівночі {countdown.targetYear} року</span>
        </span>
        <span className="text-sky-200/90">● LIVE</span>
      </div>
    </section>
  );
}
