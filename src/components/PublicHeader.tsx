import { useState } from 'react';
import {
  Crosshair,
  Crown,
  ExternalLink,
  Menu,
  Shield,
  Snowflake,
  Sparkles,
  Tv,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { STAR_LOGO_SRC } from '../config/siteConfig';

export type PublicPage = 'public' | 'media' | 'promo' | 'drift' | 'aim';

interface PublicHeaderProps {
  activePage?: PublicPage;
  discordUrl: string;
  snowEnabled?: boolean;
  onToggleSnow?: () => void;
  animationsEnabled?: boolean;
  onToggleAnimations?: () => void;
  onNavigatePublic: (hash?: string) => void;
  onNavigateMedia: () => void;
  onNavigatePromo: () => void;
  onNavigateDrift?: () => void;
  onNavigateAim?: () => void;
  onOpenAdmin?: () => void;
}

export function PublicHeader({
  activePage = 'public',
  discordUrl,
  snowEnabled = true,
  onToggleSnow,
  animationsEnabled = true,
  onToggleAnimations,
  onNavigatePublic,
  onNavigateMedia,
  onNavigatePromo,
  onNavigateDrift,
  onNavigateAim,
  onOpenAdmin,
}: PublicHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const homeSectionLinks = [
    { hash: '#top', label: 'Головна' },
    { hash: '#server-ng', label: 'Сервер NG' },
    { hash: '#apply', label: 'Заявка' },
  ];

  return (
    <header className="sticky top-0 z-40 px-3 sm:px-6 pt-3">
      <div className="mx-auto max-w-[1320px] rounded-2xl border border-[#bad4ff]/15 bg-[#060a16]/78 backdrop-blur-2xl shadow-[0_14px_40px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(255,255,255,0.12)] px-3.5 sm:px-5 h-16 flex items-center justify-between gap-2 lg:gap-4">
        {/* Brand */}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onNavigatePublic('#top');
          }}
          className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer text-left group"
        >
          <span className="relative flex items-center justify-center">
            <img
              src={STAR_LOGO_SRC}
              alt="STAR famQ"
              draggable={false}
              referrerPolicy="no-referrer"
              className="w-8 h-6 sm:w-10 sm:h-7 object-contain shrink-0 contrast-125 drop-shadow-[0_0_12px_rgba(125,211,252,0.35)] transition-transform duration-300 group-hover:scale-105"
            />
          </span>
          <span className="font-display text-sm sm:text-base font-bold tracking-[0.04em] chrome-text leading-none">
            STAR famQ
          </span>
        </button>

        {/* Desktop Navigation */}
        <nav
          aria-label="Основна навігація"
          className="hidden lg:flex items-center gap-1 text-[13px] font-medium"
        >
          {homeSectionLinks.map((item) => {
            const isHome = activePage === 'public' && item.hash === '#top';
            return (
              <button
                key={item.hash}
                type="button"
                onClick={() => onNavigatePublic(item.hash)}
                className={`relative px-3 py-2 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isHome ? 'text-white' : 'text-[#a6b2cc] hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                {isHome && (
                  <motion.span
                    layoutId="header-active-nav"
                    transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                    className="pointer-events-none absolute inset-x-2 bottom-0.5 h-[2px] rounded-full bg-gradient-to-r from-[#818cf8] via-[#7dd3fc] to-white shadow-[0_0_10px_rgba(125,211,252,0.7)]"
                  />
                )}
                <span>{item.label}</span>
              </button>
            );
          })}

          <span aria-hidden="true" className="w-px h-4 bg-[#bad4ff]/15 mx-1.5 shrink-0" />

          <button
            type="button"
            onClick={onNavigateMedia}
            className={`relative inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              activePage === 'media'
                ? 'bg-gradient-to-r from-[#f8fbff] to-[#dbeafe] text-[#050814] border-white font-semibold shadow-[0_0_20px_rgba(125,211,252,0.3)]'
                : 'border-transparent text-[#a6b2cc] hover:text-white hover:bg-[#7dd3fc]/[0.08] hover:border-[#7dd3fc]/20'
            }`}
          >
            <Tv className="w-3.5 h-3.5 shrink-0" />
            <span>Медіа</span>
          </button>

          <button
            type="button"
            onClick={onNavigatePromo}
            className={`relative inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              activePage === 'promo'
                ? 'bg-gradient-to-r from-[#f8fbff] to-[#dbeafe] text-[#050814] border-white font-semibold shadow-[0_0_20px_rgba(125,211,252,0.3)]'
                : 'border-[#bad4ff]/12 bg-white/[0.02] text-[#e2e9f8] hover:text-white hover:border-[#7dd3fc]/35 hover:bg-[#7dd3fc]/[0.08]'
            }`}
          >
            <Crown className="w-3.5 h-3.5 shrink-0" />
            <span>Промокоди</span>
          </button>

          {onNavigateDrift && (
            <button
              type="button"
              onClick={onNavigateDrift}
              className={`relative inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                activePage === 'drift'
                  ? 'bg-gradient-to-r from-[#f8fbff] to-[#dbeafe] text-[#050814] border-white font-semibold shadow-[0_0_20px_rgba(125,211,252,0.3)]'
                  : 'border-[#bad4ff]/12 bg-white/[0.02] text-[#e2e9f8] hover:text-white hover:border-[#7dd3fc]/35 hover:bg-[#7dd3fc]/[0.08]'
              }`}
            >
              <Snowflake className="w-3.5 h-3.5 shrink-0" />
              <span>Дрифт</span>
            </button>
          )}

          {onNavigateAim && (
            <button
              type="button"
              onClick={onNavigateAim}
              className={`relative inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                activePage === 'aim'
                  ? 'bg-gradient-to-r from-[#f8fbff] to-[#dbeafe] text-[#050814] border-white font-semibold shadow-[0_0_20px_rgba(125,211,252,0.3)]'
                  : 'border-[#bad4ff]/12 bg-white/[0.02] text-[#e2e9f8] hover:text-white hover:border-[#7dd3fc]/35 hover:bg-[#7dd3fc]/[0.08]'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5 shrink-0" />
              <span>Aim</span>
            </button>
          )}

          <a
            href={discordUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden xl:inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-[#a6b2cc] hover:text-[#7dd3fc] hover:bg-white/[0.04] transition-colors whitespace-nowrap shrink-0"
          >
            <span>Discord</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-75" />
          </a>
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {onToggleAnimations && (
            <button
              type="button"
              onClick={onToggleAnimations}
              aria-pressed={animationsEnabled}
              aria-label={animationsEnabled ? 'Вимкнути анімації' : 'Увімкнути анімації'}
              title={animationsEnabled ? 'Анімації увімкнено' : 'Анімації вимкнено'}
              className={`hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-xl border transition-all cursor-pointer active:scale-95 ${
                animationsEnabled
                  ? 'border-[#7dd3fc]/28 bg-[#7dd3fc]/[0.08] text-[#e0f2fe] hover:border-[#7dd3fc]/55'
                  : 'border-[#bad4ff]/12 bg-white/[0.02] text-[#6c7a99] hover:text-[#c7d4ee]'
              }`}
            >
              <Sparkles className="w-4 h-4" />
            </button>
          )}

          {onToggleSnow && (
            <button
              type="button"
              onClick={onToggleSnow}
              aria-label={snowEnabled ? 'Вимкнути сніг' : 'Увімкнути сніг'}
              title={snowEnabled ? 'Сніг увімкнено' : 'Сніг вимкнено'}
              className={`hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-xl border transition-all cursor-pointer active:scale-95 ${
                snowEnabled
                  ? 'border-[#7dd3fc]/28 bg-[#7dd3fc]/[0.08] text-[#e0f2fe] hover:border-[#7dd3fc]/55'
                  : 'border-[#bad4ff]/12 bg-white/[0.02] text-[#6c7a99] hover:text-[#c7d4ee]'
              }`}
            >
              <Snowflake className="w-4 h-4" />
            </button>
          )}

          {onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              aria-label="Вхід в адмін-панель"
              title="Адмін-панель"
              className="hidden sm:inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-xl mono-cta text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Shield className="w-3.5 h-3.5 shrink-0" />
              <span>Адмін</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Закрити меню' : 'Відкрити меню'}
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[#bad4ff]/20 bg-white/[0.04] text-white hover:border-[#7dd3fc]/45 hover:bg-[#7dd3fc]/10 transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={animationsEnabled ? { opacity: 0, y: -10, scale: 0.98 } : false}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={animationsEnabled ? { opacity: 0, y: -8, scale: 0.98 } : undefined}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="lg:hidden mx-auto max-w-[1320px] mt-2 rounded-2xl border border-[#bad4ff]/16 bg-[#060a16]/96 backdrop-blur-2xl shadow-[0_24px_56px_rgba(0,0,0,0.68)] px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-2 max-h-[calc(100dvh-5.5rem)] overflow-y-auto overscroll-contain"
          >
            {homeSectionLinks.map((item) => (
              <button
                key={item.hash}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigatePublic(item.hash);
                }}
                className="w-full text-left flex items-center px-4 py-3 rounded-xl text-sm font-medium text-[#e2e9f8] hover:text-white hover:bg-[#7dd3fc]/[0.08] min-h-[46px] cursor-pointer transition-colors"
              >
                {item.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigateMedia();
              }}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium min-h-[46px] border cursor-pointer transition-all ${
                activePage === 'media'
                  ? 'mono-cta font-semibold'
                  : 'text-[#e2e9f8] border-[#bad4ff]/12 bg-white/[0.03] hover:border-[#7dd3fc]/35'
              }`}
            >
              <span>Медіа STAR famQ</span>
              <Tv className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigatePromo();
              }}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium min-h-[46px] border cursor-pointer transition-all ${
                activePage === 'promo'
                  ? 'mono-cta font-semibold'
                  : 'text-[#e2e9f8] border-[#bad4ff]/12 bg-white/[0.03] hover:border-[#7dd3fc]/35'
              }`}
            >
              <span>Промокоди · +2500$ за друга</span>
              <Crown className="w-4 h-4" />
            </button>

            {onNavigateDrift && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigateDrift();
                }}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium min-h-[46px] border cursor-pointer transition-all ${
                  activePage === 'drift'
                    ? 'mono-cta font-semibold'
                    : 'text-[#e2e9f8] border-[#bad4ff]/12 bg-white/[0.03] hover:border-[#7dd3fc]/35'
                }`}
              >
                <span>Зимовий дрифт · Міні-гра</span>
                <Snowflake className="w-4 h-4" />
              </button>
            )}

            {onNavigateAim && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigateAim();
                }}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium min-h-[46px] border cursor-pointer transition-all ${
                  activePage === 'aim'
                    ? 'mono-cta font-semibold'
                    : 'text-[#e2e9f8] border-[#bad4ff]/12 bg-white/[0.03] hover:border-[#7dd3fc]/35'
                }`}
              >
                <span>Aim Trainer · Міні-гра</span>
                <Crosshair className="w-4 h-4" />
              </button>
            )}

            {onOpenAdmin && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAdmin();
                }}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-semibold min-h-[46px] mono-cta cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Shield className="w-4 h-4" />
                  <span>Адмін-панель</span>
                </span>
                <span className="text-[11px] font-mono-tabular uppercase tracking-wider opacity-70">
                  Вхід
                </span>
              </button>
            )}

            <a
              href={discordUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium text-[#a6b2cc] hover:text-white border border-[#bad4ff]/12 min-h-[46px]"
            >
              <span>Discord сім’ї</span>
              <ExternalLink className="w-4 h-4" />
            </a>

            {onToggleAnimations && (
              <button
                type="button"
                onClick={onToggleAnimations}
                aria-pressed={animationsEnabled}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium text-[#e2e9f8] bg-white/[0.03] border border-[#bad4ff]/12 min-h-[46px] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#7dd3fc]" />
                  <span>Анімації на сайті</span>
                </span>
                <span className="text-xs text-[#a6b2cc]">
                  {animationsEnabled ? 'Увімкнено' : 'Вимкнено'}
                </span>
              </button>
            )}

            {onToggleSnow && (
              <button
                type="button"
                onClick={onToggleSnow}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium text-[#e2e9f8] bg-white/[0.03] border border-[#bad4ff]/12 min-h-[46px] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Snowflake className="w-4 h-4 text-[#7dd3fc]" />
                  <span>Сніг на сайті</span>
                </span>
                <span className="text-xs text-[#a6b2cc]">
                  {snowEnabled ? 'Увімкнено' : 'Вимкнено'}
                </span>
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
