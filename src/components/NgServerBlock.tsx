import { motion } from 'motion/react';
import { ExternalLink, MessageCircle } from 'lucide-react';

interface NgServerBlockProps {
  animationsDisabled?: boolean;
}

const NG_DISCORD_URL = 'https://discord.gg/nFWq7eJD8';

export function NgServerBlock({ animationsDisabled = false }: NgServerBlockProps) {
  return (
    <motion.section
      id="server-ng"
      initial={animationsDisabled ? false : { opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
      className="relative overflow-hidden rounded-[2rem] mono-glass frost-card-edge px-6 py-16 sm:px-12 sm:py-24"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 mono-grid-bg opacity-65"
      />

      {/* М’яка світлова хвиля */}
      {!animationsDisabled && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-y-8 w-1/3 bg-gradient-to-r from-transparent via-[#7dd3fc]/[0.08] to-transparent light-wave-sweep"
        />
      )}

      {/* Архітектурні орбітальні кільця */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
      >
        <div
          className={`w-[340px] sm:w-[460px] h-[340px] sm:h-[460px] rounded-full border border-[#7dd3fc]/14 ${
            animationsDisabled ? '' : 'animate-orbit-slow'
          }`}
        />
        <div
          className={`absolute w-[240px] sm:w-[320px] h-[240px] sm:h-[320px] rounded-full border border-[#818cf8]/18 border-dashed ${
            animationsDisabled ? '' : 'animate-orbit-reverse'
          }`}
        />
        <div
          className="absolute w-[420px] h-[240px] rounded-full blur-[90px]"
          style={{
            background:
              'radial-gradient(ellipse, rgba(125, 211, 252, 0.18) 0%, rgba(129, 140, 248, 0.1) 52%, transparent 78%)',
          }}
        />
      </div>

      <div className="relative flex flex-col items-center text-center space-y-5">
        <p className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.28em] text-[#7dd3fc]/90">
          Актуальний сервер
        </p>

        <h2 className="font-display text-[clamp(4.5rem,13vw,8.5rem)] font-extrabold tracking-[0.12em] chrome-text leading-none select-none">
          NG
        </h2>

        <p className="text-sm sm:text-base text-[#a6b2cc] max-w-lg leading-relaxed text-balance">
          Офіційний Discord сервера NG — новини, правила сервера, івенти та прямий зв’язок із
          гравцями.
        </p>

        <div className="pt-3 w-full sm:w-auto">
          <a
            href={NG_DISCORD_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mono-cta w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-4 min-h-[52px] rounded-xl text-sm font-semibold whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Discord сервера NG</span>
            <ExternalLink className="w-4 h-4 opacity-70" />
          </a>
        </div>
      </div>
    </motion.section>
  );
}
