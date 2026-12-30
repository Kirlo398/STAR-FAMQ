import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Crown,
  DollarSign,
  ExternalLink,
  Gift,
  Lock,
  LogIn,
  LogOut,
  Plus,
  Shield,
  Sparkles,
  Trash2,
  Tv,
  Users,
} from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import {
  createPromoCode,
  deletePromoCode,
  ensureSuperAdminSeedData,
  resolveAdminRoleForEmail,
  subscribePromoCodes,
} from '../services/firestoreService';
import { BOOTSTRAPPED_SUPER_ADMIN_EMAIL, PromoCodeRecord } from '../types';
import { BLUEPRINT_LIMITS } from '../utils/validation';
import { AnimatedChainsBackdrop } from './AnimatedChainsBackdrop';
import { ChromeCornerSigils, ChromeStarDivider, MediaImage } from './ChromeOrnaments';
import { PublicHeader } from './PublicHeader';
import {
  ChromeCrosshairRing,
  MobileNewYearCardFrostCorners,
  MobileNewYearFestiveGarlandDivider,
  MobileNewYearHeroAccents,
  TopNefarCrown,
} from './WinterDecor';

interface PromoStarPageProps {
  animationsDisabled?: boolean;
  onToggleAnimations?: () => void;
  snowEnabled: boolean;
  onToggleSnow: () => void;
  onNavigatePublic: (hash?: string) => void;
  onNavigateMedia: () => void;
  onNavigateDrift?: () => void;
  onNavigateAim?: () => void;
  onOpenAdmin: () => void;
}

const DISCORD_URL = 'https://discord.gg/856dAdPJ';
const PROMO_CODE = 'STAR';

export function PromoStarPage({
  animationsDisabled = false,
  onToggleAnimations,
  snowEnabled,
  onToggleSnow,
  onNavigatePublic,
  onNavigateMedia,
  onNavigateDrift,
  onNavigateAim,
  onOpenAdmin,
}: PromoStarPageProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [promoCodes, setPromoCodes] = useState<PromoCodeRecord[]>([]);
  const [promosLoading, setPromosLoading] = useState(true);

  // Admin auth state directly on Promocodes tab
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [roleChecking, setRoleChecking] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Admin add-media-promo form
  const [newOwnerName, setNewOwnerName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newBonusText, setNewBonusText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [savingPromo, setSavingPromo] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    const unsubPromos = subscribePromoCodes((items) => {
      setPromoCodes(items);
      setPromosLoading(false);
    });
    return () => unsubPromos();
  }, []);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError(null);

      if (!nextUser || !nextUser.email) {
        setIsAdmin(false);
        setRoleChecking(false);
        return;
      }

      setRoleChecking(true);
      try {
        if (nextUser.email.trim().toLowerCase() === BOOTSTRAPPED_SUPER_ADMIN_EMAIL) {
          await ensureSuperAdminSeedData(
            nextUser.email,
            nextUser.displayName || 'Kirlo_Star'
          );
        }
        const roleRes = await resolveAdminRoleForEmail(nextUser.email);
        setIsAdmin(roleRes.isAuthorized);
      } catch {
        setIsAdmin(nextUser.email.trim().toLowerCase() === BOOTSTRAPPED_SUPER_ADMIN_EMAIL);
      } finally {
        setRoleChecking(false);
      }
    });

    return () => unsubAuth();
  }, []);

  const handleCopyCode = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Clipboard may fail in restricted frames
    }
    setCopiedId(key);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === key ? null : prev));
    }, 2200);
  };

  const handleAdminSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Не вдалося увійти через Google. Дозвольте спливаючі вікна.');
      }
    }
  };

  const handleAdminSignOut = async () => {
    await signOut(auth);
  };

  const handleAddMediaPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;

    setFormError(null);
    const cleanCode = newCode.trim();
    const cleanOwner = newOwnerName.trim();
    const cleanBonus = newBonusText.trim();

    if (
      cleanCode.length < BLUEPRINT_LIMITS.promoCode.min ||
      cleanCode.length > BLUEPRINT_LIMITS.promoCode.max
    ) {
      setFormError(
        `Вкажіть промокод (${BLUEPRINT_LIMITS.promoCode.min}–${BLUEPRINT_LIMITS.promoCode.max} символів).`
      );
      return;
    }

    if (
      cleanOwner.length < BLUEPRINT_LIMITS.streamerName.min ||
      cleanOwner.length > BLUEPRINT_LIMITS.streamerName.max
    ) {
      setFormError(
        `Вкажіть нікнейм медіа / стрімера (${BLUEPRINT_LIMITS.streamerName.min}–${BLUEPRINT_LIMITS.streamerName.max} символів).`
      );
      return;
    }

    if (cleanBonus.length > BLUEPRINT_LIMITS.promoBonusText.max) {
      setFormError(`Опис бонусу може містити до ${BLUEPRINT_LIMITS.promoBonusText.max} символів.`);
      return;
    }

    setSavingPromo(true);
    try {
      await createPromoCode({
        authorUid: user.uid,
        code: cleanCode,
        ownerName: cleanOwner,
        bonusText: cleanBonus,
        source: 'admin',
      });
      setNewCode('');
      setNewOwnerName('');
      setNewBonusText('');
    } catch {
      setFormError('Не вдалося додати промокод. Перевірте права адміністратора.');
    } finally {
      setSavingPromo(false);
    }
  };

  const handleDeletePromo = async (promoId: string) => {
    setDeletingId(promoId);
    try {
      await deletePromoCode(promoId);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="relative min-h-[100dvh] text-zinc-100 flex flex-col">
      <AnimatedChainsBackdrop animationsDisabled={animationsDisabled} />

      <div className="relative z-10 flex flex-col flex-1">
        <PublicHeader
          activePage="promo"
          discordUrl={DISCORD_URL}
          snowEnabled={snowEnabled}
          onToggleSnow={onToggleSnow}
          animationsEnabled={!animationsDisabled}
          onToggleAnimations={onToggleAnimations}
          onNavigatePublic={onNavigatePublic}
          onNavigateMedia={onNavigateMedia}
          onNavigatePromo={() =>
            window.scrollTo({ top: 0, behavior: animationsDisabled ? 'auto' : 'smooth' })
          }
          onNavigateDrift={onNavigateDrift}
          onNavigateAim={onNavigateAim}
          onOpenAdmin={onOpenAdmin}
        />

        <main className="flex-1 mx-auto w-full max-w-[1160px] px-3.5 sm:px-6 lg:px-8 py-6 sm:py-12 space-y-10 sm:space-y-14">
          {/* Gothic Hero */}
          <section className="relative text-center space-y-5">
            <MobileNewYearHeroAccents animationsDisabled={animationsDisabled} />
            <div
              className={`pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 w-[min(92vw,640px)] h-[280px] rounded-full blur-2xl ${
                animationsDisabled ? '' : 'animate-neon-breathe'
              }`}
              style={{
                background:
                  'radial-gradient(ellipse at center, rgba(125,211,252,0.22) 0%, rgba(129,140,248,0.12) 48%, transparent 76%)',
              }}
              aria-hidden="true"
            />

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="relative flex flex-col items-center space-y-4"
            >
              <TopNefarCrown
                compact
                animationsDisabled={animationsDisabled}
                className="-mb-1 opacity-85"
              />
              <div className="w-24 sm:w-28 star-logo-neon select-none">
                <MediaImage
                  src="/assets/aistudio/c69f4c97-184b-42b4-8fe4-72f9de9b39c9_3b4cea28.png"
                  alt="Емблема STAR famQ"
                  className="w-full h-auto block object-contain"
                  fallbackTitle="STAR"
                />
              </div>

              <div className="inline-flex items-center gap-2 font-mono-tabular text-[11px] uppercase tracking-[0.26em] text-[#7dd3fc]">
                <Crown className="w-3.5 h-3.5 text-[#7dd3fc]" />
                <span>Промокоди та бонуси STAR famQ</span>
              </div>

              <h1
                className="font-display font-extrabold tracking-[-0.02em] chrome-text text-balance"
                style={{ fontSize: 'clamp(2.2rem, 6.8vw, 4.1rem)', lineHeight: 1.04 }}
              >
                Промокоди
              </h1>

              <p className="max-w-2xl text-sm sm:text-lg text-[#a6b2cc] leading-relaxed px-2 text-balance">
                Використовуй промокод <span className="text-white font-semibold">STAR</span> або
                промокоди наших медіа-учасників та заробляй —{' '}
                <span className="ice-accent-text font-semibold">
                  якщо приводиш друга, даємо 2500$
                </span>
                .
              </p>
            </motion.div>
          </section>

          <ChromeStarDivider />
          <MobileNewYearFestiveGarlandDivider
            idPrefix="mob-ny-promo"
            animationsDisabled={animationsDisabled}
          />

          {/* Main Flagship Showcase Cards: Promo Code STAR + 2500$ Friend Reward */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-7">
            {/* Promo Code STAR Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.08 }}
              className="relative overflow-hidden chrome-surface border border-[#bad4ff]/18 frost-card-edge p-6 sm:p-9 flex flex-col justify-between gap-6"
            >
              <ChromeCornerSigils />
              <MobileNewYearCardFrostCorners animationsDisabled={animationsDisabled} />
              <div
                className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rounded-full bg-[#7dd3fc]/14 blur-3xl"
                aria-hidden="true"
              />

              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-[#a6b2cc]">
                    <Gift className="w-4 h-4 text-[#7dd3fc]" />
                    Офіційний промокод
                  </span>
                  <span className="text-[11px] font-mono-tabular uppercase tracking-wider px-2.5 py-1 rounded-lg border border-[#7dd3fc]/30 bg-[#7dd3fc]/10 text-[#e0f2fe]">
                    Активний
                  </span>
                </div>

                <div className="rounded-2xl border border-[#7dd3fc]/25 bg-[#040712]/80 px-5 py-7 text-center space-y-2 relative overflow-hidden">
                  <p className="font-mono-tabular text-[11px] uppercase tracking-[0.26em] text-[#7dd3fc]/90">
                    Головний промокод
                  </p>
                  <div
                    className="font-display font-extrabold tracking-[0.16em] chrome-text select-all"
                    style={{ fontSize: 'clamp(2.6rem, 7vw, 4.2rem)', lineHeight: 1 }}
                  >
                    STAR
                  </div>
                </div>

                <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
                  Вводь промокод <span className="text-white font-semibold">STAR</span> при вході на
                  сервер, щоб отримати стартові бонуси від нашої сім’ї.
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleCopyCode('main-star', PROMO_CODE)}
                className="glow-button w-full inline-flex items-center justify-center gap-2.5 px-6 py-3.5 min-h-[48px] rounded-xl text-sm sm:text-base font-bold transition-all active:scale-[0.98] cursor-pointer"
              >
                {copiedId === 'main-star' ? (
                  <>
                    <Check className="w-4 h-4" />
                    Промокод STAR скопійовано
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Скопіювати промокод STAR
                  </>
                )}
              </button>
            </motion.div>

            {/* Bring a Friend -> 2500$ Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.16 }}
              className="relative overflow-hidden chrome-surface border border-[#bad4ff]/18 frost-card-edge p-6 sm:p-9 flex flex-col justify-between gap-6"
            >
              <ChromeCornerSigils />
              <MobileNewYearCardFrostCorners animationsDisabled={animationsDisabled} />
              <div
                className="pointer-events-none absolute -left-12 -bottom-12 w-56 h-56 rounded-full bg-[#818cf8]/16 blur-3xl"
                aria-hidden="true"
              />

              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-[#a6b2cc]">
                    <Users className="w-4 h-4 text-[#a5b4fc]" />
                    Реферальна програма
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono-tabular uppercase tracking-wider px-2.5 py-1 rounded-lg border border-[#a5b4fc]/35 bg-[#818cf8]/12 text-[#e0e7ff]">
                    <DollarSign className="w-3.5 h-3.5" />
                    2500$
                  </span>
                </div>

                <div className="rounded-2xl border border-[#818cf8]/28 bg-[#040712]/80 px-5 py-7 text-center space-y-2">
                  <p className="font-mono-tabular text-[11px] uppercase tracking-[0.22em] text-[#a5b4fc]/90">
                    Якщо приводиш друга — даємо
                  </p>
                  <div
                    className="font-display font-extrabold tracking-[0.06em] chrome-text tabular-nums"
                    style={{ fontSize: 'clamp(2.6rem, 7vw, 4.2rem)', lineHeight: 1 }}
                  >
                    2500$
                  </div>
                </div>

                <ul className="space-y-2.5 text-sm text-zinc-300">
                  <li className="flex items-start gap-2.5">
                    <Sparkles className="w-4 h-4 text-white shrink-0 mt-0.5" />
                    <span>
                      Поклич друга в <span className="text-white font-semibold">STAR famQ</span> та
                      передай йому промокод <span className="text-white font-semibold">STAR</span>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Sparkles className="w-4 h-4 text-white shrink-0 mt-0.5" />
                    <span>
                      Друг подає заявку на сайті й вказує, що прийшов саме від тебе.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Sparkles className="w-4 h-4 text-white shrink-0 mt-0.5" />
                    <span>
                      Після прийняття друга до сім’ї ми видаємо тобі{' '}
                      <span className="text-white font-semibold">2500$</span> у грі!
                    </span>
                  </li>
                </ul>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onNavigatePublic('#apply');
                  }}
                  className="chrome-button flex-1 inline-flex items-center justify-center gap-2 px-5 py-3.5 min-h-[48px] text-sm font-bold transition-all active:scale-[0.98] cursor-pointer"
                >
                  Подати заявку
                  <ArrowRight className="w-4 h-4" />
                </button>

                <a
                  href={DISCORD_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="chrome-outline-button flex-1 inline-flex items-center justify-center gap-2 px-5 py-3.5 min-h-[48px] text-sm font-medium transition-all active:scale-[0.98]"
                >
                  Discord сім’ї
                  <ExternalLink className="w-4 h-4 opacity-80" />
                </a>
              </div>
            </motion.div>
          </section>

          <ChromeStarDivider />

          {/* Media Creators Promo Codes Section + Inline Admin Controls */}
          <section className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-zinc-400">
                  Контент-мейкери та стрімери
                </p>
                <h2 className="font-gothic text-3xl sm:text-4xl font-bold chrome-text">
                  Промокоди медіа-учасників
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {user ? (
                  <>
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/50 px-3 py-1.5 text-xs text-zinc-200">
                      <Shield className="w-3.5 h-3.5 text-zinc-300" />
                      {roleChecking
                        ? 'Перевірка...'
                        : isAdmin
                          ? 'Адміністратор'
                          : 'Без адмін-прав'}
                    </span>
                    <button
                      type="button"
                      onClick={handleAdminSignOut}
                      className="chrome-outline-button inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium min-h-[36px] cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Вийти
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={handleAdminSignIn}
                    className="chrome-outline-button inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium min-h-[38px] cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    Додати медіа-промокод (Адмін)
                  </button>
                )}
              </div>
            </div>

            {authError && (
              <div className="rounded-xl border border-white/20 bg-zinc-900/90 p-3 text-xs text-zinc-200">
                {authError}
              </div>
            )}

            {/* Admin Inline Form for adding Media Promo Codes */}
            {user && isAdmin && (
              <div className="chrome-surface border border-white/16 p-5 sm:p-7 space-y-4">
                <div className="border-b border-white/10 pb-3">
                  <h3 className="font-gothic text-2xl font-bold chrome-text">
                    Додати медіа-промокод
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Промокод миттєво з’явиться у вітрині для всіх гравців.
                  </p>
                </div>

                <form onSubmit={handleAddMediaPromo} className="space-y-4">
                  {formError && (
                    <div className="flex items-start gap-2 rounded-xl border border-white/25 bg-zinc-900/90 p-3 text-xs text-zinc-100">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{formError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    <div>
                      <label htmlFor="adminPromoOwner" className="block text-xs font-medium text-zinc-300 mb-1.5">
                        Нікнейм медіа / стрімера *
                      </label>
                      <input
                        id="adminPromoOwner"
                        type="text"
                        value={newOwnerName}
                        maxLength={BLUEPRINT_LIMITS.streamerName.max}
                        onChange={(e) => setNewOwnerName(e.target.value)}
                        placeholder="Наприклад: Kirlo_Star"
                        className="w-full rounded-xl bg-black/50 border border-white/12 focus:border-white/50 focus:outline-none px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm text-white placeholder:text-zinc-500"
                      />
                    </div>

                    <div>
                      <label htmlFor="adminPromoCode" className="block text-xs font-medium text-zinc-300 mb-1.5">
                        Промокод *
                      </label>
                      <input
                        id="adminPromoCode"
                        type="text"
                        value={newCode}
                        maxLength={BLUEPRINT_LIMITS.promoCode.max}
                        onChange={(e) => setNewCode(e.target.value)}
                        placeholder="Наприклад: KIRLO"
                        className="w-full rounded-xl bg-black/50 border border-white/12 focus:border-white/50 focus:outline-none px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm text-white placeholder:text-zinc-500"
                      />
                    </div>

                    <div>
                      <label htmlFor="adminPromoBonus" className="block text-xs font-medium text-zinc-300 mb-1.5">
                        Бонус / Опис (необов’язково)
                      </label>
                      <input
                        id="adminPromoBonus"
                        type="text"
                        value={newBonusText}
                        maxLength={BLUEPRINT_LIMITS.promoBonusText.max}
                        onChange={(e) => setNewBonusText(e.target.value)}
                        placeholder="Наприклад: 2500$ за друга"
                        className="w-full rounded-xl bg-black/50 border border-white/12 focus:border-white/50 focus:outline-none px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm text-white placeholder:text-zinc-500"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingPromo}
                      className="glow-button w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 min-h-[44px] rounded-xl text-xs sm:text-sm font-bold disabled:opacity-50 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      {savingPromo ? 'Додавання...' : 'Додати медіа-промокод'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Promo Codes Grid */}
            {promosLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-44 rounded-3xl border border-white/10 bg-white/[0.03] animate-pulse"
                  />
                ))}
              </div>
            ) : promoCodes.length === 0 ? (
              <div className="soft-glass rounded-3xl border border-white/12 p-8 sm:p-10 text-center space-y-2.5">
                <Gift className="w-9 h-9 text-zinc-400 mx-auto" />
                <h3 className="font-gothic text-2xl font-bold chrome-text">
                  Медіа-промокодів поки немає
                </h3>
                <p className="text-sm text-zinc-400 max-w-md mx-auto leading-relaxed">
                  Стрімери можуть додати свій промокод у вкладці «Медіа», а адміністратори —
                  безпосередньо тут.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {promoCodes.map((promo, idx) => {
                  const canDelete = Boolean(user && (isAdmin || promo.authorUid === user.uid));
                  return (
                    <motion.article
                      key={promo.id}
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, delay: Math.min(idx * 0.05, 0.25) }}
                      className="chrome-surface border border-white/14 p-5 sm:p-6 flex flex-col justify-between gap-4 hover:border-white/30 transition-colors"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-zinc-200 truncate">
                            {promo.ownerName}
                          </span>
                          <span className="text-[10px] font-mono-tabular uppercase tracking-wider px-2 py-0.5 rounded-md border border-white/15 bg-black/50 text-zinc-300 shrink-0">
                            {promo.source === 'admin' ? 'Медіа · Адмін' : 'Стрімер'}
                          </span>
                        </div>

                        <div className="rounded-xl border border-white/15 bg-black/55 px-4 py-4 text-center">
                          <p className="text-[10px] uppercase tracking-[0.2em] text-zinc-400 mb-1">
                            Промокод стрімера
                          </p>
                          <div className="font-gothic text-3xl sm:text-4xl font-bold tracking-[0.14em] chrome-text break-all">
                            {promo.code}
                          </div>
                        </div>

                        {promo.bonusText && (
                          <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed break-words">
                            {promo.bonusText}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleCopyCode(promo.id, promo.code)}
                          className="glow-button flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold min-h-[40px] cursor-pointer"
                        >
                          {copiedId === promo.id ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Скопійовано
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              Скопіювати
                            </>
                          )}
                        </button>

                        {canDelete &&
                          (confirmDeleteId === promo.id ? (
                            <button
                              type="button"
                              disabled={deletingId === promo.id}
                              onClick={() => handleDeletePromo(promo.id)}
                              className="chrome-button px-3 py-2 text-xs font-bold min-h-[40px] cursor-pointer"
                            >
                              {deletingId === promo.id ? '...' : 'Видалити'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteId(promo.id);
                              }}
                              aria-label={`Видалити промокод ${promo.code}`}
                              title="Видалити промокод"
                              className="chrome-outline-button w-[40px] h-[40px] inline-flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          ))}
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Back / Media Strip */}
          <section className="relative overflow-hidden soft-glass frost-card-edge rounded-3xl border border-white/15 p-5 sm:p-7 flex flex-col sm:flex-row items-center justify-between gap-4">
            <ChromeCornerSigils />
            <div className="flex items-center gap-3.5 text-center sm:text-left">
              <ChromeCrosshairRing className="hidden sm:block w-14 h-auto shrink-0 opacity-90 pointer-events-none" />
              <div className="space-y-1">
                <p className="font-gothic text-2xl font-bold chrome-text">
                  Промокоди STAR famQ · +2500$ за кожного друга
                </p>
                <p className="text-xs sm:text-sm text-zinc-400">
                  Залишилися питання щодо бонусу? Запитай у нашому Discord-сервері.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  onNavigatePublic('#top');
                }}
                className="chrome-outline-button inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium min-h-[42px] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                На головну
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigateMedia();
                }}
                className="chrome-outline-button inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium min-h-[42px] cursor-pointer"
              >
                <Tv className="w-4 h-4" />
                Медіа STAR famQ
              </button>
            </div>
          </section>
        </main>

        <footer className="relative overflow-hidden border-t border-white/12 bg-[#050506]/90 backdrop-blur-md py-8 pb-[max(2rem,env(safe-area-inset-bottom))] mt-8">
          <div className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-zinc-400 text-center sm:text-left">
            <div className="flex items-center gap-3">
              <span className="font-gothic text-xl font-bold chrome-text">STAR famQ</span>
              <span aria-hidden="true">·</span>
              <span>Промокоди</span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-5">
              <button
                type="button"
                onClick={() => {
                  onNavigatePublic('#top');
                }}
                className="py-1.5 hover:text-white transition-colors cursor-pointer"
              >
                Головна
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigateMedia();
                }}
                className="py-1.5 hover:text-white transition-colors cursor-pointer"
              >
                Медіа STAR famQ
              </button>
              <a
                href={DISCORD_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="py-1.5 hover:text-white transition-colors"
              >
                Discord сім’ї
              </a>
              <button
                type="button"
                onClick={() => {
                  onOpenAdmin();
                }}
                aria-label="Вхід в адмін-панель"
                title="Адмін-панель"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[38px] rounded-lg border border-white/10 bg-white/[0.03] text-xs text-zinc-300 hover:text-white hover:border-white/25 transition-colors cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Адмін</span>
              </button>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
