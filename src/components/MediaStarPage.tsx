import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Gift,
  Link2,
  Lock,
  LogOut,
  Plus,
  Radio,
  Shield,
  Sparkles,
  Trash2,
  Tv,
  Video,
} from 'lucide-react';
import { auth } from '../firebase';
import {
  createMediaStream,
  createPromoCode,
  deleteMediaStream,
  deletePromoCode,
  ensureSuperAdminSeedData,
  fetchTrackedStreamersStatus,
  resolveMediaAccessForEmail,
  subscribeMediaStreams,
  subscribePromoCodes,
  subscribeTrackedStreamers,
} from '../services/firestoreService';
import {
  BOOTSTRAPPED_SUPER_ADMIN_EMAIL,
  MediaStreamRecord,
  PromoCodeRecord,
  STREAM_PLATFORMS,
  StreamPlatform,
  TrackedPlatform,
  TrackedStreamerRecord,
  TrackedStreamerRuntimeStatus,
} from '../types';
import {
  BLUEPRINT_LIMITS,
  detectStreamPlatform,
  formatUkDateTime,
  getTrackedChannelUrl,
  isValidHttpsStreamUrl,
} from '../utils/validation';
import { AnimatedChainsBackdrop } from './AnimatedChainsBackdrop';
import { ChromeCornerSigils, ChromeStarDivider, MediaImage } from './ChromeOrnaments';
import { PublicHeader } from './PublicHeader';
import {
  ChromeSoundwaveSigil,
  MobileNewYearFestiveGarlandDivider,
  MobileNewYearHeroAccents,
  TopNefarCrown,
} from './WinterDecor';

interface MediaStarPageProps {
  animationsDisabled?: boolean;
  onToggleAnimations?: () => void;
  snowEnabled: boolean;
  onToggleSnow: () => void;
  onNavigatePublic: (hash?: string) => void;
  onNavigatePromo: () => void;
  onNavigateDrift?: () => void;
  onNavigateAim?: () => void;
  onOpenAdmin: () => void;
}

const DISCORD_URL = 'https://discord.gg/856dAdPJ';

export function MediaStarPage({
  animationsDisabled = false,
  onToggleAnimations,
  snowEnabled,
  onToggleSnow,
  onNavigatePublic,
  onNavigatePromo,
  onNavigateDrift,
  onNavigateAim,
  onOpenAdmin,
}: MediaStarPageProps) {
  const [user, setUser] = useState<User | null>(null);
  const [roleChecking, setRoleChecking] = useState(false);
  const [canPost, setCanPost] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const [trackedStreamers, setTrackedStreamers] = useState<TrackedStreamerRecord[]>([]);
  const [trackedLoading, setTrackedLoading] = useState(true);
  const [trackedStatuses, setTrackedStatuses] = useState<TrackedStreamerRuntimeStatus[]>([]);
  const [streams, setStreams] = useState<MediaStreamRecord[]>([]);
  const [streamsLoading, setStreamsLoading] = useState(true);
  const [platformFilter, setPlatformFilter] = useState<'ALL' | StreamPlatform>('ALL');
  const [allPromoCodes, setAllPromoCodes] = useState<PromoCodeRecord[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Personal streamer promo code form state
  const [newPromoCode, setNewPromoCode] = useState('');
  const [newPromoOwner, setNewPromoOwner] = useState('');
  const [newPromoBonus, setNewPromoBonus] = useState('');
  const [promoFormError, setPromoFormError] = useState<string | null>(null);
  const [savingPromo, setSavingPromo] = useState(false);
  const [confirmDeletePromoId, setConfirmDeletePromoId] = useState<string | null>(null);
  const [deletingPromoId, setDeletingPromoId] = useState<string | null>(null);

  // Form state
  const [streamerName, setStreamerName] = useState('');
  const [platform, setPlatform] = useState<StreamPlatform>('Twitch');
  const [platformManual, setPlatformManual] = useState(false);
  const [title, setTitle] = useState('');
  const [streamUrl, setStreamUrl] = useState('');
  const [contentType, setContentType] = useState<'stream' | 'video'>('stream');
  const [contentTypeManual, setContentTypeManual] = useState(false);
  const [description, setDescription] = useState('');
  const [streamPromoCode, setStreamPromoCode] = useState('');
  const [streamPromoManual, setStreamPromoManual] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [publishedSuccess, setPublishedSuccess] = useState<'discord' | 'site' | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    const unsubTracked = subscribeTrackedStreamers((items) => {
      setTrackedStreamers(items);
      setTrackedLoading(false);
    });
    const unsubStreams = subscribeMediaStreams((items) => {
      setStreams(items);
      setStreamsLoading(false);
    });
    const unsubPromos = subscribePromoCodes((items) => {
      setAllPromoCodes(items);
    });

    let active = true;
    const loadStatuses = async () => {
      const snap = await fetchTrackedStreamersStatus();
      if (active && snap) {
        setTrackedStatuses(snap.statuses);
      }
    };
    void loadStatuses();
    const timer = setInterval(() => {
      void loadStatuses();
    }, 60_000);

    return () => {
      active = false;
      clearInterval(timer);
      unsubTracked();
      unsubStreams();
      unsubPromos();
    };
  }, []);

  const trackedStatusMap = useMemo(() => {
    const map = new Map<string, TrackedStreamerRuntimeStatus>();
    for (const s of trackedStatuses) {
      map.set(s.id, s);
    }
    return map;
  }, [trackedStatuses]);

  const sortedTrackedStreamers = useMemo(() => {
    return trackedStreamers
      .filter((s) => s.active)
      .slice()
      .sort((a, b) => {
        const aLive = trackedStatusMap.get(a.id)?.status === 'live' ? 1 : 0;
        const bLive = trackedStatusMap.get(b.id)?.status === 'live' ? 1 : 0;
        return bLive - aLive;
      });
  }, [trackedStreamers, trackedStatusMap]);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);

      if (!nextUser || !nextUser.email) {
        setCanPost(false);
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
        const access = await resolveMediaAccessForEmail(nextUser.email);
        setCanPost(access.canPost);
        setIsAdmin(access.isAdmin);
        if (access.canPost) {
          const defaultStreamer = access.mediaMember?.displayName || nextUser.displayName || '';
          setStreamerName((prev) => (prev.trim() ? prev : defaultStreamer));
          setNewPromoOwner((prev) => (prev.trim() ? prev : defaultStreamer));
        }
      } catch {
        const isFounder =
          nextUser.email.trim().toLowerCase() === BOOTSTRAPPED_SUPER_ADMIN_EMAIL;
        setCanPost(isFounder);
        setIsAdmin(isFounder);
      } finally {
        setRoleChecking(false);
      }
    });

    return () => unsubAuth();
  }, []);

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleStreamUrlChange = (val: string) => {
    setStreamUrl(val);
    setFormError(null);
    setPublishedSuccess(null);
    const trimmed = val.trim();
    if (!platformManual && trimmed.startsWith('https://')) {
      setPlatform(detectStreamPlatform(val));
    }
    if (!contentTypeManual && trimmed.startsWith('https://')) {
      const lower = trimmed.toLowerCase();
      const looksLikeVideo =
        lower.includes('/watch') ||
        lower.includes('youtu.be/') ||
        lower.includes('/shorts/') ||
        lower.includes('/video/') ||
        lower.includes('/videos/') ||
        lower.includes('/clip') ||
        lower.includes('tiktok.com');
      setContentType(looksLikeVideo ? 'video' : 'stream');
    }
  };

  const handlePublishStream = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !canPost) return;

    setFormError(null);
    setPublishedSuccess(null);

    const cleanName = streamerName.trim();
    const cleanTitle = title.trim();
    const cleanUrl = streamUrl.trim();
    const cleanDesc = description.trim();

    if (
      cleanName.length < BLUEPRINT_LIMITS.streamerName.min ||
      cleanName.length > BLUEPRINT_LIMITS.streamerName.max
    ) {
      setFormError(
        `Вкажіть нікнейм стрімера (${BLUEPRINT_LIMITS.streamerName.min}–${BLUEPRINT_LIMITS.streamerName.max} символів).`
      );
      return;
    }

    if (
      cleanTitle.length < BLUEPRINT_LIMITS.streamTitle.min ||
      cleanTitle.length > BLUEPRINT_LIMITS.streamTitle.max
    ) {
      setFormError(
        `Вкажіть назву трансляції або відео (${BLUEPRINT_LIMITS.streamTitle.min}–${BLUEPRINT_LIMITS.streamTitle.max} символів).`
      );
      return;
    }

    if (!isValidHttpsStreamUrl(cleanUrl)) {
      setFormError(
        'Посилання має починатися з https:// і вести на коректний сайт (Twitch, YouTube, Kick, TikTok тощо).'
      );
      return;
    }

    if (cleanDesc.length > BLUEPRINT_LIMITS.streamDescription.max) {
      setFormError(`Опис може містити максимум ${BLUEPRINT_LIMITS.streamDescription.max} символів.`);
      return;
    }

    setSubmitting(true);
    try {
      const result = await createMediaStream({
        authorUid: user.uid,
        streamerName: cleanName,
        platform,
        title: cleanTitle,
        streamUrl: cleanUrl,
        description: cleanDesc,
        promoCode: streamPromoCode.trim(),
        contentType,
      });
      setTitle('');
      setStreamUrl('');
      setDescription('');
      setPlatformManual(false);
      setContentTypeManual(false);
      setPublishedSuccess(result.discordDelivered ? 'discord' : 'site');
    } catch {
      setFormError('Не вдалося опублікувати матеріал. Перевірте роль Медіа або з’єднання.');
    } finally {
      setSubmitting(false);
    }
  };

  const myPromoCodes = useMemo(() => {
    if (!user) return [];
    return allPromoCodes.filter((p) => p.authorUid === user.uid);
  }, [allPromoCodes, user]);

  useEffect(() => {
    if (!streamPromoManual && myPromoCodes.length > 0 && !streamPromoCode.trim()) {
      setStreamPromoCode(myPromoCodes[0].code);
    }
  }, [myPromoCodes, streamPromoCode, streamPromoManual]);

  const handleCopyCode = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Clipboard may fail in restricted contexts
    }
    setCopiedId(key);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === key ? null : prev));
    }, 2000);
  };

  const handleCreateOwnPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !canPost) return;

    setPromoFormError(null);
    const cleanCode = newPromoCode.trim();
    const cleanOwner = (newPromoOwner || streamerName).trim();
    const cleanBonus = newPromoBonus.trim();

    if (
      cleanCode.length < BLUEPRINT_LIMITS.promoCode.min ||
      cleanCode.length > BLUEPRINT_LIMITS.promoCode.max
    ) {
      setPromoFormError(
        `Вкажіть промокод (${BLUEPRINT_LIMITS.promoCode.min}–${BLUEPRINT_LIMITS.promoCode.max} символів).`
      );
      return;
    }

    if (
      cleanOwner.length < BLUEPRINT_LIMITS.streamerName.min ||
      cleanOwner.length > BLUEPRINT_LIMITS.streamerName.max
    ) {
      setPromoFormError(
        `Вкажіть нікнейм стрімера (${BLUEPRINT_LIMITS.streamerName.min}–${BLUEPRINT_LIMITS.streamerName.max} символів).`
      );
      return;
    }

    if (cleanBonus.length > BLUEPRINT_LIMITS.promoBonusText.max) {
      setPromoFormError(`Опис бонусу — максимум ${BLUEPRINT_LIMITS.promoBonusText.max} символів.`);
      return;
    }

    setSavingPromo(true);
    try {
      await createPromoCode({
        authorUid: user.uid,
        code: cleanCode,
        ownerName: cleanOwner,
        bonusText: cleanBonus,
        source: 'media',
      });
      setStreamPromoCode(cleanCode);
      setStreamPromoManual(false);
      setNewPromoCode('');
      setNewPromoBonus('');
    } catch {
      setPromoFormError('Не вдалося зберегти промокод. Перевірте права Медіа.');
    } finally {
      setSavingPromo(false);
    }
  };

  const handleDeleteOwnPromo = async (promoId: string) => {
    setDeletingPromoId(promoId);
    try {
      await deletePromoCode(promoId);
      setConfirmDeletePromoId(null);
    } finally {
      setDeletingPromoId(null);
    }
  };

  const handleDelete = async (streamId: string) => {
    setDeletingId(streamId);
    try {
      await deleteMediaStream(streamId);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const visibleStreams = useMemo(() => {
    if (platformFilter === 'ALL') return streams;
    return streams.filter((item) => item.platform === platformFilter);
  }, [streams, platformFilter]);

  return (
    <div className="relative min-h-[100dvh] text-zinc-100 flex flex-col">
      <AnimatedChainsBackdrop animationsDisabled={animationsDisabled} />

      <div className="relative z-10 flex flex-col flex-1">
        <PublicHeader
          activePage="media"
          discordUrl={DISCORD_URL}
          snowEnabled={snowEnabled}
          onToggleSnow={onToggleSnow}
          animationsEnabled={!animationsDisabled}
          onToggleAnimations={onToggleAnimations}
          onNavigatePublic={onNavigatePublic}
          onNavigateMedia={() =>
            window.scrollTo({ top: 0, behavior: animationsDisabled ? 'auto' : 'smooth' })
          }
          onNavigatePromo={onNavigatePromo}
          onNavigateDrift={onNavigateDrift}
          onNavigateAim={onNavigateAim}
          onOpenAdmin={onOpenAdmin}
        />

        <main className="flex-1 mx-auto w-full max-w-[1220px] px-3.5 sm:px-6 lg:px-8 py-6 sm:py-12 space-y-10 sm:space-y-14">
          {/* Gothic Hero Banner */}
          <section className="relative text-center space-y-5">
            <MobileNewYearHeroAccents animationsDisabled={animationsDisabled} />
            <div
              className={`pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 w-[min(92vw,640px)] h-[280px] rounded-full blur-2xl ${
                animationsDisabled ? '' : 'animate-neon-breathe'
              }`}
              style={{
                background:
                  'radial-gradient(ellipse at center, rgba(125,211,252,0.2) 0%, rgba(129,140,248,0.1) 48%, transparent 76%)',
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
                <Radio className={`w-3.5 h-3.5 text-[#7dd3fc] ${animationsDisabled ? '' : 'animate-pulse'}`} />
                <span>Офіційні трансляції сім’ї</span>
              </div>

              <h1
                className="font-display font-extrabold tracking-[-0.02em] chrome-text text-balance"
                style={{ fontSize: 'clamp(2.15rem, 6.2vw, 4rem)', lineHeight: 1.05 }}
              >
                Медіа STAR famQ
              </h1>

              <p className="max-w-2xl text-sm sm:text-base text-[#a6b2cc] leading-relaxed px-2 text-balance">
                Стрімери, хайлайти та прямі ефіри учасників STAR famQ. Усі підключені канали
                відстежуються автоматично — анонси ефірів одразу летять у Discord сім’ї.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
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
                <a
                  href={DISCORD_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="chrome-outline-button inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium min-h-[42px]"
                >
                  Discord сім’ї
                  <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                </a>
              </div>
            </motion.div>
          </section>

          <ChromeStarDivider />
          <MobileNewYearFestiveGarlandDivider
            idPrefix="mob-ny-media"
            animationsDisabled={animationsDisabled}
          />

          {/* Tracked Family Streamers Grid */}
          <section className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-zinc-400">
                  Авто-відстеження каналів
                </p>
                <h2 className="font-gothic text-3xl sm:text-4xl font-bold chrome-text">
                  Стрімери STAR famQ
                </h2>
              </div>
              <p className="text-xs text-zinc-400">
                {sortedTrackedStreamers.some(
                  (s) => trackedStatusMap.get(s.id)?.status === 'live'
                )
                  ? `Зараз в ефірі: ${sortedTrackedStreamers.filter((s) => trackedStatusMap.get(s.id)?.status === 'live').length}`
                  : `Відстежується каналів: ${sortedTrackedStreamers.length}`}
              </p>
            </div>

            {trackedLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-36 rounded-3xl border border-white/10 bg-white/[0.03] animate-pulse"
                  />
                ))}
              </div>
            ) : sortedTrackedStreamers.length === 0 ? (
              <div className="soft-glass rounded-3xl border border-white/12 p-6 sm:p-8 text-center space-y-2">
                <Radio className="w-8 h-8 text-zinc-400 mx-auto" />
                <p className="text-sm text-zinc-300">
                  Список стрімерів наразі порожній — адміністратори додають канали за нікнеймом в
                  адмін-панелі.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {sortedTrackedStreamers.map((streamer) => {
                  const runtime = trackedStatusMap.get(streamer.id);
                  const isLive = runtime?.status === 'live';
                  const targetUrl =
                    isLive && runtime?.streamUrl
                      ? runtime.streamUrl
                      : getTrackedChannelUrl(streamer.platform, streamer.handle);
                  const platformTone: Record<TrackedPlatform, string> = {
                    Twitch: 'border-purple-500/40 bg-purple-500/10 text-purple-200',
                    YouTube: 'border-red-500/40 bg-red-500/10 text-red-200',
                    Kick: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200',
                    TikTok: 'border-pink-500/40 bg-pink-500/10 text-pink-200',
                  };
                  return (
                    <article
                      key={streamer.id}
                      className={`chrome-surface border p-5 flex flex-col justify-between gap-4 transition-colors ${
                        isLive
                          ? 'border-red-500/50 hover:border-red-400/80'
                          : 'border-white/14 hover:border-white/30'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-lg border text-[11px] font-semibold uppercase tracking-wider ${platformTone[streamer.platform]}`}
                          >
                            {streamer.platform}
                          </span>
                          {isLive ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border border-red-500/60 bg-red-500/20 text-[11px] font-bold uppercase tracking-wider text-red-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
                              LIVE
                            </span>
                          ) : (
                            <span className="text-[11px] text-zinc-400">Офлайн</span>
                          )}
                        </div>

                        <div>
                          <h3 className="font-gothic text-2xl font-bold text-white break-words">
                            {streamer.displayName}
                          </h3>
                          <p className="text-xs font-mono-tabular text-zinc-400">
                            @{streamer.handle}
                          </p>
                          {isLive && runtime?.title && (
                            <p className="mt-2 text-xs text-zinc-200 line-clamp-2 break-words">
                              {runtime.title}
                            </p>
                          )}
                        </div>

                        {streamer.promoCode && (
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyCode(`tracked-${streamer.id}`, streamer.promoCode)
                            }
                            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-black/50 hover:border-white/35 px-3 py-1.5 text-xs text-zinc-200 transition-colors cursor-pointer"
                          >
                            <Gift className="w-3.5 h-3.5 text-zinc-300" />
                            <span>
                              Промокод: <strong className="text-white">{streamer.promoCode}</strong>
                            </span>
                            {copiedId === `tracked-${streamer.id}` ? (
                              <Check className="w-3.5 h-3.5 text-white" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-zinc-400" />
                            )}
                          </button>
                        )}
                      </div>

                      <a
                        href={targetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`${
                          isLive ? 'glow-button' : 'chrome-outline-button'
                        } w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold min-h-[42px] transition-all`}
                      >
                        {isLive ? 'Дивитися ефір' : 'Перейти на канал'}
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Manual Stream Submission Panel (visible only for already signed-in admins/authorized creators) */}
          {user && !roleChecking && canPost && (
            <section className="relative overflow-hidden chrome-surface border border-white/15 frost-card-edge p-5 sm:p-8 space-y-6">
              <ChromeCornerSigils />
              <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-white/10 pb-4">
                <div className="flex items-center gap-3">
                  <ChromeSoundwaveSigil
                    className="hidden sm:block w-12 h-auto opacity-90 shrink-0"
                  />
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.18em] text-zinc-400">
                      Публікація вручну
                    </p>
                    <h2 className="mt-1 font-gothic text-2xl sm:text-3xl font-bold chrome-text">
                      Додати стрім або відео
                    </h2>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/50 px-3 py-1.5 text-xs text-zinc-200">
                    <Shield className="w-3.5 h-3.5 text-zinc-300" />
                    {isAdmin ? 'Адміністратор' : 'Доступ надано'}
                  </span>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="chrome-outline-button inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium min-h-[36px] cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Вийти
                  </button>
                </div>
              </div>

              <div className="space-y-6">
                {/* Personal Streamer Promo Code Manager */}
                <div className="rounded-2xl border border-white/14 bg-white/[0.03] p-4 sm:p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                      <h3 className="inline-flex items-center gap-2 text-sm font-bold text-white">
                        <Gift className="w-4 h-4 text-zinc-200" />
                        Мій промокод стрімера
                      </h3>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        Додай свій промокод — він автоматично підставиться в анонс Discord як
                        «Промокод стрімера» та з’явиться у вкладці «Промокоди».
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleCreateOwnPromo} className="space-y-3">
                    {promoFormError && (
                      <div className="flex items-start gap-2 rounded-xl border border-white/25 bg-zinc-900/90 p-3 text-xs text-zinc-100">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{promoFormError}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <input
                        type="text"
                        value={newPromoCode}
                        maxLength={BLUEPRINT_LIMITS.promoCode.max}
                        onChange={(e) => setNewPromoCode(e.target.value)}
                        placeholder="Твій промокод (напр. KIRLO)"
                        className="rounded-xl bg-black/50 border border-white/12 focus:border-white/50 focus:outline-none px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm text-white placeholder:text-zinc-500"
                      />
                      <input
                        type="text"
                        value={newPromoOwner}
                        maxLength={BLUEPRINT_LIMITS.streamerName.max}
                        onChange={(e) => setNewPromoOwner(e.target.value)}
                        placeholder="Нікнейм стрімера"
                        className="rounded-xl bg-black/50 border border-white/12 focus:border-white/50 focus:outline-none px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm text-white placeholder:text-zinc-500"
                      />
                      <input
                        type="text"
                        value={newPromoBonus}
                        maxLength={BLUEPRINT_LIMITS.promoBonusText.max}
                        onChange={(e) => setNewPromoBonus(e.target.value)}
                        placeholder="Бонус (необов’язково, напр. 2500$)"
                        className="rounded-xl bg-black/50 border border-white/12 focus:border-white/50 focus:outline-none px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm text-white placeholder:text-zinc-500"
                      />
                      <button
                        type="submit"
                        disabled={savingPromo}
                        className="chrome-button inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-bold min-h-[44px] disabled:opacity-50 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        {savingPromo ? 'Збереження...' : 'Додати промокод'}
                      </button>
                    </div>
                  </form>

                  {myPromoCodes.length > 0 && (
                    <div className="flex flex-wrap gap-2.5 pt-1">
                      {myPromoCodes.map((promo) => (
                        <div
                          key={promo.id}
                          className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-black/55 px-3 py-2 text-xs"
                        >
                          <span className="font-gothic text-base font-bold chrome-text tracking-wider">
                            {promo.code}
                          </span>
                          <span className="text-zinc-400">· {promo.ownerName}</span>
                          {promo.bonusText && (
                            <span className="hidden sm:inline text-zinc-500">
                              ({promo.bonusText})
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCopyCode(`my-${promo.id}`, promo.code)}
                            title="Скопіювати"
                            className="p-1 text-zinc-400 hover:text-white transition-colors cursor-pointer"
                          >
                            {copiedId === `my-${promo.id}` ? (
                              <Check className="w-3.5 h-3.5 text-white" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          {confirmDeletePromoId === promo.id ? (
                            <button
                              type="button"
                              disabled={deletingPromoId === promo.id}
                              onClick={() => handleDeleteOwnPromo(promo.id)}
                              className="px-2 py-0.5 rounded-lg bg-white text-black text-[11px] font-bold cursor-pointer"
                            >
                              {deletingPromoId === promo.id ? '...' : 'Видалити'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePromoId(promo.id)}
                              title="Видалити промокод"
                              className="p-1 text-zinc-500 hover:text-white transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <form onSubmit={handlePublishStream} className="space-y-4">
                  {formError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-2xl border border-white/25 bg-zinc-900/90 p-3.5 text-sm text-zinc-100"
                    >
                      <AlertCircle className="w-4 h-4 text-zinc-200 shrink-0 mt-0.5" />
                      <span>{formError}</span>
                    </div>
                  )}

                  {publishedSuccess && (
                    <div className="flex items-center gap-2.5 rounded-2xl border border-white/25 bg-white/[0.08] p-3.5 text-sm text-white">
                      <CheckCircle2 className="w-4 h-4 text-white shrink-0" />
                      <span>
                        {publishedSuccess === 'discord'
                          ? 'Опубліковано на сайті та надіслано анонс із @everyone в Discord!'
                          : 'Стрім або відео успішно додано до вітрини Медіа STAR famQ!'}
                      </span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-zinc-400 mr-1">Формат публікації:</span>
                    <button
                      type="button"
                      onClick={() => {
                        setContentType('stream');
                        setContentTypeManual(true);
                      }}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold min-h-[36px] transition-all cursor-pointer ${
                        contentType === 'stream'
                          ? 'chrome-button'
                          : 'chrome-outline-button text-zinc-300'
                      }`}
                    >
                      Прямий ефір (Стрім)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setContentType('video');
                        setContentTypeManual(true);
                      }}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold min-h-[36px] transition-all cursor-pointer ${
                        contentType === 'video'
                          ? 'chrome-button'
                          : 'chrome-outline-button text-zinc-300'
                      }`}
                    >
                      Відео / Хайлайт
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label htmlFor="streamerName" className="block text-xs font-medium text-zinc-300 mb-1.5">
                        Нікнейм стрімера *
                      </label>
                      <input
                        id="streamerName"
                        type="text"
                        value={streamerName}
                        maxLength={BLUEPRINT_LIMITS.streamerName.max}
                        onChange={(e) => setStreamerName(e.target.value)}
                        placeholder="Наприклад: Kirlo_Star"
                        className="w-full rounded-xl bg-black/50 border border-white/12 focus:border-white/50 focus:outline-none px-4 py-3 min-h-[46px] text-base sm:text-sm text-white placeholder:text-zinc-500"
                      />
                    </div>

                    <div>
                      <label htmlFor="streamPlatform" className="block text-xs font-medium text-zinc-300 mb-1.5">
                        Платформа *
                      </label>
                      <select
                        id="streamPlatform"
                        value={platform}
                        onChange={(e) => {
                          setPlatformManual(true);
                          setPlatform(e.target.value as StreamPlatform);
                        }}
                        className="w-full rounded-xl bg-black/50 border border-white/12 focus:border-white/50 focus:outline-none px-4 py-3 min-h-[46px] text-base sm:text-sm text-white"
                      >
                        {STREAM_PLATFORMS.map((p) => (
                          <option key={p} value={p} className="bg-[#09090b] text-white">
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="streamTitle" className="block text-xs font-medium text-zinc-300 mb-1.5">
                        Назва стріму *
                      </label>
                      <input
                        id="streamTitle"
                        type="text"
                        value={title}
                        maxLength={BLUEPRINT_LIMITS.streamTitle.max}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Нічні катання / Капт NG"
                        className="w-full rounded-xl bg-black/50 border border-white/12 focus:border-white/50 focus:outline-none px-4 py-3 min-h-[46px] text-base sm:text-sm text-white placeholder:text-zinc-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="md:col-span-2">
                      <label htmlFor="streamUrl" className="block text-xs font-medium text-zinc-300 mb-1.5">
                        Посилання на стрім (https://...) *
                      </label>
                      <div className="relative">
                        <Link2 className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="streamUrl"
                          type="url"
                          value={streamUrl}
                          maxLength={BLUEPRINT_LIMITS.streamUrl.max}
                          onChange={(e) => handleStreamUrlChange(e.target.value)}
                          placeholder="https://www.twitch.tv/your_channel"
                          className="w-full rounded-xl bg-black/50 border border-white/12 focus:border-white/50 focus:outline-none pl-10 pr-4 py-3 min-h-[46px] text-base sm:text-sm text-white placeholder:text-zinc-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="streamPromoCode" className="block text-xs font-medium text-zinc-300 mb-1.5">
                        Промокод стрімера (для Discord)
                      </label>
                      <div className="relative">
                        <Gift className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="streamPromoCode"
                          type="text"
                          value={streamPromoCode}
                          maxLength={BLUEPRINT_LIMITS.promoCode.max}
                          onChange={(e) => {
                            setStreamPromoManual(true);
                            setStreamPromoCode(e.target.value);
                          }}
                          placeholder="Наприклад: KIRLO"
                          className="w-full rounded-xl bg-black/50 border border-white/12 focus:border-white/50 focus:outline-none pl-10 pr-4 py-3 min-h-[46px] text-base sm:text-sm text-white placeholder:text-zinc-500"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label htmlFor="streamDesc" className="block text-xs font-medium text-zinc-300">
                        Короткий опис (необов’язково)
                      </label>
                      <span className="text-[11px] font-mono-tabular text-zinc-500">
                        {description.length}/{BLUEPRINT_LIMITS.streamDescription.max}
                      </span>
                    </div>
                    <textarea
                      id="streamDesc"
                      rows={2}
                      value={description}
                      maxLength={BLUEPRINT_LIMITS.streamDescription.max}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Що зараз відбувається на ефірі або на якому сервері граєш..."
                      className="w-full rounded-xl bg-black/50 border border-white/12 focus:border-white/50 focus:outline-none px-4 py-3 text-base sm:text-sm text-white placeholder:text-zinc-500 resize-y"
                    />
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="glow-button w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 min-h-[48px] rounded-xl text-sm font-bold transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      {submitting ? 'Публікація...' : 'Опублікувати стрім'}
                    </button>
                  </div>
                </form>
              </div>
            </section>
          )}

          {/* Streams Showcase */}
          <section className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-zinc-400">
                  Прямі трансляції
                </p>
                <h2 className="font-gothic text-3xl sm:text-4xl font-bold chrome-text">
                  Активні стріми
                </h2>
              </div>

              <div className="flex flex-wrap gap-2">
                {(['ALL', ...STREAM_PLATFORMS] as const).map((plat) => {
                  const active = platformFilter === plat;
                  return (
                    <button
                      key={plat}
                      type="button"
                      onClick={() => {
                        setPlatformFilter(plat);
                      }}
                      className={`px-3.5 py-2 rounded-xl text-xs font-medium min-h-[38px] transition-all cursor-pointer ${
                        active
                          ? 'chrome-button font-bold'
                          : 'chrome-outline-button text-zinc-300'
                      }`}
                    >
                      {plat === 'ALL' ? `Усі (${streams.length})` : plat}
                    </button>
                  );
                })}
              </div>
            </div>

            {streamsLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-52 rounded-3xl border border-white/10 bg-white/[0.03] animate-pulse"
                  />
                ))}
              </div>
            ) : visibleStreams.length === 0 ? (
              <div className="soft-glass rounded-3xl border border-white/12 p-8 sm:p-12 text-center space-y-3">
                <Tv className="w-10 h-10 text-zinc-400 mx-auto" />
                <h3 className="font-gothic text-2xl font-bold chrome-text">
                  Наразі активних стрімів немає
                </h3>
                <p className="text-sm text-zinc-400 max-w-md mx-auto leading-relaxed">
                  Коли адміністратори додадуть стрім або відео вручну, картка одразу з’явиться тут.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {visibleStreams.map((stream, idx) => {
                  const canDelete = Boolean(user && (isAdmin || stream.authorUid === user.uid));
                  const isHttps = stream.streamUrl.startsWith('https://');
                  return (
                    <motion.article
                      key={stream.id}
                      initial={{ opacity: 0, y: 18 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, delay: Math.min(idx * 0.05, 0.25) }}
                      className="chrome-surface border border-white/14 p-5 sm:p-6 flex flex-col justify-between gap-5 hover:border-white/30 transition-colors"
                    >
                      <div className="space-y-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-white/15 bg-black/50 text-[11px] font-semibold tracking-wider uppercase text-zinc-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                            {stream.platform}
                          </span>
                          <span className="text-[11px] font-mono-tabular text-zinc-400">
                            {formatUkDateTime(stream.createdAt)}
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          <h3 className="font-gothic text-2xl font-bold text-white leading-snug break-words">
                            {stream.title}
                          </h3>
                          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                            <Video className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                            <span>{stream.streamerName}</span>
                          </p>
                        </div>

                        {stream.description && (
                          <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed break-words">
                            {stream.description}
                          </p>
                        )}

                        {stream.promoCode && (
                          <button
                            type="button"
                            onClick={() => handleCopyCode(`stream-${stream.id}`, stream.promoCode || '')}
                            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-black/50 hover:border-white/35 px-3 py-1.5 text-xs text-zinc-200 transition-colors cursor-pointer"
                          >
                            <Gift className="w-3.5 h-3.5 text-zinc-300" />
                            <span>
                              Промокод: <strong className="text-white">{stream.promoCode}</strong>
                            </span>
                            {copiedId === `stream-${stream.id}` ? (
                              <Check className="w-3.5 h-3.5 text-white" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-zinc-400" />
                            )}
                          </button>
                        )}
                      </div>

                      <div className="pt-2 border-t border-white/10 flex items-center gap-2">
                        {isHttps ? (
                          <a
                            href={stream.streamUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="glow-button flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold min-h-[42px] transition-all active:scale-[0.98]"
                          >
                            Дивитися стрім
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        ) : (
                          <span className="flex-1 text-xs text-zinc-500">Некоректне посилання</span>
                        )}

                        {canDelete && (
                          confirmDeleteId === stream.id ? (
                            <button
                              type="button"
                              disabled={deletingId === stream.id}
                              onClick={() => handleDelete(stream.id)}
                              className="chrome-button px-3 py-2 text-xs font-bold min-h-[42px] cursor-pointer"
                            >
                              {deletingId === stream.id ? '...' : 'Видалити'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteId(stream.id);
                              }}
                              aria-label="Видалити стрім"
                              title="Видалити стрім"
                              className="chrome-outline-button w-[42px] h-[42px] inline-flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )
                        )}
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            )}
          </section>
        </main>

        <footer className="relative overflow-hidden border-t border-white/12 bg-[#050506]/90 backdrop-blur-md py-8 pb-[max(2rem,env(safe-area-inset-bottom))] mt-8">
          <div className="mx-auto max-w-[1220px] px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-zinc-400 text-center sm:text-left">
            <div className="flex items-center gap-3">
              <span className="font-gothic text-xl font-bold chrome-text">STAR famQ</span>
              <span aria-hidden="true">·</span>
              <span>Медіа спільнота</span>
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
                  onNavigatePromo();
                }}
                className="py-1.5 font-gothic text-base font-bold chrome-text hover:opacity-85 transition-opacity cursor-pointer"
              >
                Промокоди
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
