import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  Crosshair,
  Crown,
  ExternalLink,
  MessageCircle,
  Mic,
  RotateCcw,
  Send,
  Shield,
  Snowflake,
  Sparkles,
  Tv,
  UserCheck,
} from 'lucide-react';
import { PublicHeader } from './PublicHeader';
import { NgServerBlock } from './NgServerBlock';
import { StarLogo3D } from './StarLogo3D';
import { TiltCard } from './TiltCard';
import { STAR_LOGO_SRC } from '../config/siteConfig';
import {
  DEFAULT_RECRUITMENT_SETTINGS,
  fetchPublicRecruitmentSettings,
  hasLocalSubmissionLock,
  submitApplication,
} from '../services/firestoreService';
import { FamilyDirection, RecruitmentSettingsRecord } from '../types';
import {
  ApplicationFormInput,
  BLUEPRINT_LIMITS,
  validateApplicationInput,
} from '../utils/validation';

interface PublicLandingProps {
  animationsDisabled?: boolean;
  onToggleAnimations?: () => void;
  liteMode?: boolean;
  onToggleLiteMode?: () => void;
  snowEnabled: boolean;
  onToggleSnow: () => void;
  onNavigatePublic: (hash?: string) => void;
  onOpenMedia: () => void;
  onOpenPromo: () => void;
  onOpenDrift?: () => void;
  onOpenAim?: () => void;
  onOpenAdmin: () => void;
}

const DISCORD_URL = 'https://discord.gg/856dAdPJ';
const DRAFT_STORAGE_KEY = 'star_famq_application_draft_v1';

const INITIAL_FORM: ApplicationFormInput = {
  nickname: '',
  realName: '',
  staticId: '',
  age: '',
  hoursInGame: '',
  discord: '',
  familyDirections: [],
  rpExperience: '',
  whyUs: '',
};

const FAMILY_DIRECTION_OPTIONS: {
  id: FamilyDirection;
  title: string;
  subtitle: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'crime',
    title: 'Крайм (Crime)',
    subtitle: 'Стрілятися, ВСки',
    hint: 'Активна бойова гра, перестрілки, ВСки та командні виїзди.',
    icon: Crosshair,
  },
  {
    id: 'farm',
    title: 'Квести (Farm)',
    subtitle: 'Виконання квестів за гроші',
    hint: 'Стабільний заробіток через сімейні та ігрові квести.',
    icon: Coins,
  },
];

const MOTIVATION_CHIPS = [
  'Шукаю дружню компанію для спільної гри в GTA 5 RP.',
  'Люблю командні івенти та приємне спілкування в Discord.',
  'Граю стабільно, маю мікрофон і бажання розвиватися разом із сім’єю.',
];

const JOIN_REQUIREMENTS = [
  {
    icon: Clock,
    title: 'Будь-які години у грі',
    detail: 'Можна подавати заявку з будь-якою кількістю годин у GTA 5 RP.',
  },
  {
    icon: UserCheck,
    title: 'Будь-який вік',
    detail: 'Головне — адекватність та бажання грати разом.',
  },
  {
    icon: Mic,
    title: 'Наявність мікрофона',
    detail: 'Для комфортного спілкування у голосових.',
  },
  {
    icon: MessageCircle,
    title: 'Наявність Discord',
    detail: 'Усі збори та спілкування проходять там.',
  },
];

function loadSavedDraft(): ApplicationFormInput {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return INITIAL_FORM;
    const parsed = JSON.parse(raw) as Partial<ApplicationFormInput> & {
      familyDirection?: string;
    };
    const dirs: FamilyDirection[] = [];
    if (Array.isArray(parsed.familyDirections)) {
      for (const item of parsed.familyDirections) {
        if ((item === 'crime' || item === 'farm') && !dirs.includes(item)) {
          dirs.push(item);
        }
      }
    } else if (parsed.familyDirection === 'crime' || parsed.familyDirection === 'farm') {
      dirs.push(parsed.familyDirection);
    }

    return {
      nickname: typeof parsed.nickname === 'string' ? parsed.nickname : '',
      realName: typeof parsed.realName === 'string' ? parsed.realName : '',
      staticId: typeof parsed.staticId === 'string' ? parsed.staticId : '',
      age: typeof parsed.age === 'string' ? parsed.age : '',
      hoursInGame: typeof parsed.hoursInGame === 'string' ? parsed.hoursInGame : '',
      discord: typeof parsed.discord === 'string' ? parsed.discord : '',
      familyDirections: dirs,
      rpExperience: typeof parsed.rpExperience === 'string' ? parsed.rpExperience : '',
      whyUs: typeof parsed.whyUs === 'string' ? parsed.whyUs : '',
    };
  } catch {
    return INITIAL_FORM;
  }
}

export function PublicLanding({
  animationsDisabled = false,
  onToggleAnimations,
  liteMode = false,
  onToggleLiteMode,
  snowEnabled,
  onToggleSnow,
  onNavigatePublic,
  onOpenMedia,
  onOpenPromo,
  onOpenDrift,
  onOpenAim,
  onOpenAdmin,
}: PublicLandingProps) {
  const [settings, setSettings] = useState<RecruitmentSettingsRecord>(DEFAULT_RECRUITMENT_SETTINGS);
  const [form, setForm] = useState<ApplicationFormInput>(() => loadSavedDraft());
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof ApplicationFormInput, string>>
  >({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copiedReceiptId, setCopiedReceiptId] = useState(false);
  const [submittedReceipt, setSubmittedReceipt] = useState<{
    applicationId: string;
    nickname: string;
    discord: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetchPublicRecruitmentSettings().then((data) => {
      if (active) setSettings(data);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      const hasAnyValue = Object.values(form).some((v) =>
        Array.isArray(v) ? v.length > 0 : String(v).trim().length > 0
      );
      if (hasAnyValue) {
        localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(form));
      } else {
        localStorage.removeItem(DRAFT_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [form]);

  const discordInvite = DISCORD_URL;
  const effectiveLite3D = liteMode || animationsDisabled;

  const updateField = <K extends keyof ApplicationFormInput>(
    field: K,
    value: ApplicationFormInput[K]
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (submitError) setSubmitError(null);
  };

  const toggleDirection = (dir: FamilyDirection) => {
    setForm((prev) => {
      const exists = prev.familyDirections.includes(dir);
      const next = exists
        ? prev.familyDirections.filter((d) => d !== dir)
        : [...prev.familyDirections, dir];
      return { ...prev, familyDirections: next };
    });
    if (fieldErrors.familyDirections) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.familyDirections;
        return next;
      });
    }
  };

  const handleResetDraft = () => {
    setForm(INITIAL_FORM);
    setFieldErrors({});
    setSubmitError(null);
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore storage error
    }
  };

  const handleCopyReceiptId = async () => {
    if (!submittedReceipt) return;
    try {
      await navigator.clipboard.writeText(submittedReceipt.applicationId);
    } catch {
      // Fallback ignored
    }
    setCopiedReceiptId(true);
    window.setTimeout(() => setCopiedReceiptId(false), 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!settings.recruitmentOpen) {
      setSubmitError('Набір тимчасово призупинено. Слідкуйте за оновленнями у нашому Discord.');
      return;
    }

    const validation = validateApplicationInput(form, 0, 0);
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      setSubmitError('Перевірте правильність заповнення виділених полів.');
      return;
    }

    if (hasLocalSubmissionLock(form.discord)) {
      setSubmitError(
        'Заявка з цим Discord вже була надіслана з вашого пристрою. Повторне подання заблоковано.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const selectedDirections: FamilyDirection[] = Array.from(
        new Set(
          form.familyDirections.filter((d): d is FamilyDirection => d === 'crime' || d === 'farm')
        )
      );
      const result = await submitApplication({
        nickname: form.nickname,
        realName: form.realName,
        staticId: form.staticId,
        age: Number(form.age),
        hoursInGame: Number(form.hoursInGame),
        discord: form.discord,
        familyDirections: selectedDirections,
        rpExperience: form.rpExperience,
        whyUs: form.whyUs,
      });

      setSubmittedReceipt({
        applicationId: result.applicationId,
        nickname: form.nickname.trim(),
        discord: form.discord.trim(),
      });
      setForm(INITIAL_FORM);
      try {
        localStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // Ignore storage error
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (msg === 'DUPLICATE_SUBMISSION') {
        setSubmitError(
          'Заявка з цим Discord уже зареєстрована в системі. Повторне надсилання неможливе.'
        );
      } else {
        setSubmitError(
          'Не вдалося зберегти заявку. Перевірте з’єднання з інтернетом та спробуйте ще раз.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const quickSystems = [
    {
      id: 'media',
      code: '01',
      title: 'Медіа STAR famQ',
      description: 'Стрімери сім’ї, прямі ефіри та авто-анонси у Discord.',
      icon: Tv,
      action: onOpenMedia,
      accent: 'from-[#7dd3fc]/20 to-transparent',
    },
    {
      id: 'promo',
      code: '02',
      title: 'Промокоди · +2500$',
      description: 'Офіційний промокод STAR та бонуси за запрошених друзів.',
      icon: Crown,
      action: onOpenPromo,
      accent: 'from-[#818cf8]/22 to-transparent',
    },
    ...(onOpenDrift
      ? [
          {
            id: 'drift',
            code: '03',
            title: 'Зимовий дрифт',
            description: '3D-гра на BMW M5 F90 з рейтингом рекордів сім’ї.',
            icon: Snowflake,
            action: onOpenDrift,
            accent: 'from-[#93c5fd]/22 to-transparent',
          },
        ]
      : []),
    ...(onOpenAim
      ? [
          {
            id: 'aim',
            code: '04',
            title: 'Aim Trainer',
            description: 'Тренування стрільби та таблиця рекордів учасників.',
            icon: Crosshair,
            action: onOpenAim,
            accent: 'from-[#a5b4fc]/22 to-transparent',
          },
        ]
      : []),
  ];

  const hasDraftContent = Object.values(form).some((v) =>
    Array.isArray(v) ? v.length > 0 : String(v).trim().length > 0
  );

  return (
    <div id="top" className="relative min-h-[100dvh] text-[#f4f7ff] flex flex-col">
      <PublicHeader
        activePage="public"
        discordUrl={discordInvite}
        snowEnabled={snowEnabled}
        onToggleSnow={onToggleSnow}
        animationsEnabled={!animationsDisabled}
        onToggleAnimations={onToggleAnimations}
        onNavigatePublic={onNavigatePublic}
        onNavigateMedia={onOpenMedia}
        onNavigatePromo={onOpenPromo}
        onNavigateDrift={onOpenDrift}
        onNavigateAim={onOpenAim}
        onOpenAdmin={onOpenAdmin}
      />

      <main className="relative z-10 flex-1 mx-auto w-full max-w-[1320px] px-4 sm:px-6 lg:px-8 pt-6 pb-16 sm:pt-10 sm:pb-24 space-y-20 sm:space-y-28">
        {/* 1. FLAGSHIP 2027 HERO with Interactive 3D Liquid-Chrome Emblem */}
        <section className="relative overflow-hidden rounded-[2rem] border border-[#bad4ff]/16 bg-gradient-to-br from-[#0b1124]/86 via-[#060914]/92 to-[#04060d]/95 px-6 py-12 sm:px-10 sm:py-16 lg:px-16 lg:py-20 shadow-[0_32px_90px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.16)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 mono-grid-bg opacity-80"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-28 -right-24 w-[460px] h-[460px] rounded-full blur-[110px]"
            style={{
              background:
                'radial-gradient(circle, rgba(125, 211, 252, 0.22) 0%, rgba(129, 140, 248, 0.12) 48%, transparent 74%)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-32 -left-24 w-[420px] h-[420px] rounded-full blur-[110px]"
            style={{
              background:
                'radial-gradient(circle, rgba(129, 140, 248, 0.16) 0%, transparent 72%)',
            }}
          />
          {!animationsDisabled && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-y-8 w-1/3 bg-gradient-to-r from-transparent via-white/[0.045] to-transparent light-wave-sweep"
            />
          )}

          <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Editorial Copy Column */}
            <div className="lg:col-span-6 space-y-6 text-center lg:text-left order-2 lg:order-1">
              <motion.p
                initial={animationsDisabled ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.28em] text-[#7dd3fc]"
              >
                STAR famQ · GTA 5 RolePlay
              </motion.p>

              <motion.h1
                initial={animationsDisabled ? false : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
                className="font-display font-extrabold tracking-[-0.03em] leading-[1.02] text-balance chrome-text text-[clamp(2.4rem,5.4vw,4.35rem)]"
              >
                Знайди своїх
              </motion.h1>

              <motion.p
                initial={animationsDisabled ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
                className="text-sm sm:text-base lg:text-[17px] text-[#a6b2cc] leading-relaxed max-w-xl mx-auto lg:mx-0 text-balance"
              >
                Дружня ігрова сім’я, де ти знайдеш багато нових знайомств, надійних союзників та
                людей, з якими цікаво грати щодня.
              </motion.p>

              <motion.div
                initial={animationsDisabled ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3.5"
              >
                <a
                  href="#apply"
                  className="mono-cta inline-flex items-center justify-center gap-2.5 px-8 py-4 min-h-[52px] rounded-xl text-sm font-semibold whitespace-nowrap"
                >
                  <span>Подати заявку</span>
                  <ArrowDown className="w-4 h-4" />
                </a>

                <a
                  href={discordInvite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mono-outline-btn inline-flex items-center justify-center gap-2.5 px-7 py-4 min-h-[52px] rounded-xl text-sm font-medium whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 text-[#7dd3fc]" />
                  <span>Discord сім’ї</span>
                  <ExternalLink className="w-4 h-4 opacity-70" />
                </a>
              </motion.div>

              {onToggleLiteMode && (
                <div className="pt-1 flex items-center justify-center lg:justify-start">
                  <button
                    type="button"
                    onClick={onToggleLiteMode}
                    className="inline-flex items-center gap-2 text-xs text-[#8d9cb8] hover:text-[#e0f2fe] transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#7dd3fc]" />
                    <span>
                      {effectiveLite3D
                        ? 'Легкий режим 3D: увімкнено'
                        : 'Легкий режим 3D (для слабких ПК/телефонів)'}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* Interactive 3D Liquid-Chrome Stage */}
            <motion.div
              initial={animationsDisabled ? false : { opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 order-1 lg:order-2"
            >
              <div className="relative mx-auto max-w-[540px] flex items-center justify-center">
                {/* Orbital ambient halo frames */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute w-[260px] sm:w-[360px] lg:w-[410px] aspect-square rounded-full border border-[#7dd3fc]/14 ${
                    animationsDisabled ? '' : 'animate-orbit-slow'
                  }`}
                />
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute w-[200px] sm:w-[290px] lg:w-[330px] aspect-square rounded-full border border-[#818cf8]/18 border-dashed ${
                    animationsDisabled ? '' : 'animate-orbit-reverse'
                  }`}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-4 rounded-full blur-3xl"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(125,211,252,0.18) 0%, rgba(129,140,248,0.1) 46%, transparent 74%)',
                  }}
                />
                <StarLogo3D
                  liteMode={effectiveLite3D}
                  className="relative w-full h-[260px] sm:h-[360px] lg:h-[420px]"
                />
              </div>
            </motion.div>
          </div>
        </section>

        {/* 2. Asymmetric Editorial Bento Grid — 3 Family Pillars */}
        <motion.section
          initial={animationsDisabled ? false : { opacity: 0, y: 26 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.12 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-5"
        >
          {/* Featured Lead Pillar */}
          <TiltCard
            liteMode={effectiveLite3D}
            className="lg:col-span-7 mono-glass rounded-[1.75rem] p-8 sm:p-10 frost-card-edge flex flex-col justify-between min-h-[260px]"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rounded-full blur-[70px] bg-[#7dd3fc]/16"
            />
            <div className="relative space-y-4">
              <p className="font-mono-tabular text-[11px] uppercase tracking-[0.24em] text-[#7dd3fc]">
                01 / Атмосфера
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-[-0.02em] leading-[1.15] text-balance">
                Своя тусовка без токсику
              </h2>
              <p className="text-sm sm:text-base text-[#a6b2cc] leading-relaxed max-w-lg">
                Вечірні посиденьки в Discord, спільні виїзди, взаємовиручка та підтримка своїх на
                кожному кроці гри.
              </p>
            </div>
            <div className="relative mt-8 pt-5 border-t border-[#bad4ff]/12 flex items-center justify-between text-xs text-[#8d9cb8]">
              <span>Дружнє ком’юніті · Щоденний онлайн</span>
              <a
                href={discordInvite}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[#e0f2fe] hover:text-[#7dd3fc] transition-colors font-medium"
              >
                <span>Зайти у Discord</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </TiltCard>

          {/* Stacked Right Pillars */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            <TiltCard
              liteMode={effectiveLite3D}
              className="flex-1 mono-glass rounded-[1.75rem] p-7 frost-card-edge"
            >
              <p className="font-mono-tabular text-[11px] uppercase tracking-[0.24em] text-[#a5b4fc]">
                02 / Напрямки
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-[-0.01em] mt-2">
                Крайм (ВСки) та Фарм
              </h2>
              <p className="text-sm text-[#a6b2cc] leading-relaxed mt-2">
                Обирай свій стиль: гарячі перестрілки з командою або стабільний заробіток на
                квестах.
              </p>
            </TiltCard>

            <TiltCard
              liteMode={effectiveLite3D}
              className="flex-1 mono-glass rounded-[1.75rem] p-7 frost-card-edge"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-mono-tabular text-[11px] uppercase tracking-[0.24em] text-[#7dd3fc]">
                    03 / Старт
                  </p>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-[-0.01em] mt-2">
                    Промокод <span className="ice-accent-text">STAR</span> · +2500$
                  </h2>
                  <p className="text-sm text-[#a6b2cc] leading-relaxed mt-2">
                    Стартові бонуси для новачків, нагорода за запрошених друзів та активні івенти на
                    NG.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenPromo}
                  aria-label="Перейти до промокодів"
                  className="shrink-0 w-10 h-10 rounded-xl border border-[#bad4ff]/16 bg-white/[0.04] hover:border-[#7dd3fc]/50 hover:bg-[#7dd3fc]/12 flex items-center justify-center text-[#e0f2fe] transition-all cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </TiltCard>
          </div>
        </motion.section>

        {/* 3. Family Systems Showcase Grid */}
        <motion.section
          initial={animationsDisabled ? false : { opacity: 0, y: 26 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.12 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-8"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#bad4ff]/12 pb-5">
            <div className="space-y-2">
              <p className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.26em] text-[#7dd3fc]">
                Системи сім’ї
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-bold chrome-text tracking-[-0.02em]">
                Усі розділи та міні-ігри
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#8d9cb8] max-w-sm">
              Стріми, бонусні коди та дві інтерактивні міні-ігри з таблицею рекордів STAR famQ.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {quickSystems.map((sys) => {
              const Icon = sys.icon;
              return (
                <TiltCard
                  key={sys.id}
                  liteMode={effectiveLite3D}
                  maxTilt={5}
                  className="mono-glass rounded-2xl frost-card-edge group"
                >
                  <button
                    type="button"
                    onClick={sys.action}
                    className="relative w-full h-full text-left p-6 flex flex-col cursor-pointer"
                  >
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b ${sys.accent} opacity-70 group-hover:opacity-100 transition-opacity`}
                    />
                    <div className="relative flex items-center justify-between mb-6">
                      <span className="w-11 h-11 rounded-xl border border-[#bad4ff]/18 bg-[#0b1124]/80 flex items-center justify-center text-[#e0f2fe] group-hover:border-[#7dd3fc]/50 group-hover:text-[#7dd3fc] transition-colors">
                        <Icon className="w-5 h-5" />
                      </span>
                      <span className="font-mono-tabular text-xs text-[#6c7a99] group-hover:text-[#7dd3fc] transition-colors">
                        {sys.code}
                      </span>
                    </div>
                    <h3 className="relative text-base font-bold text-white group-hover:text-[#e0f2fe] transition-colors">
                      {sys.title}
                    </h3>
                    <p className="relative text-xs sm:text-[13px] text-[#a6b2cc] leading-relaxed mt-2 flex-1">
                      {sys.description}
                    </p>
                    <div className="relative mt-5 pt-4 border-t border-[#bad4ff]/10 flex items-center gap-1.5 text-xs font-medium text-[#8d9cb8] group-hover:text-[#7dd3fc] transition-colors">
                      <span>Відкрити</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                    </div>
                  </button>
                </TiltCard>
              );
            })}
          </div>
        </motion.section>

        {/* 4. Actual Server NG Block */}
        <NgServerBlock animationsDisabled={animationsDisabled} />

        {/* 5. Application Form Section (100% preserved logic & Firestore integration) */}
        <motion.section
          id="apply"
          initial={animationsDisabled ? false : { opacity: 0, y: 26 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.08 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-10"
        >
          <div className="border-b border-[#bad4ff]/12 pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2.5 max-w-2xl">
              <p className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.26em] text-[#7dd3fc]">
                Вступ у сім’ю
              </p>
              <h2 className="font-display text-3xl sm:text-5xl font-bold chrome-text tracking-[-0.02em] leading-[1.06]">
                Подати заявку
              </h2>
              <p className="text-sm sm:text-base text-[#a6b2cc] leading-relaxed">
                Заповни коротку анкету — вона одразу надійде адміністрації у панель та Discord.
                Чернетка зберігається автоматично.
              </p>
            </div>
            {hasDraftContent && !submittedReceipt && (
              <button
                type="button"
                onClick={handleResetDraft}
                className="mono-outline-btn px-4 py-2.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 self-start md:self-auto cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Очистити форму</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Requirements Column */}
            <div className="lg:col-span-4 space-y-4">
              {JOIN_REQUIREMENTS.map((req) => {
                const Icon = req.icon;
                return (
                  <div
                    key={req.title}
                    className="mono-glass rounded-2xl p-5 frost-card-edge flex items-start gap-4 hover:border-[#7dd3fc]/28 transition-colors"
                  >
                    <div className="w-10 h-10 rounded-xl border border-[#7dd3fc]/20 bg-[#7dd3fc]/[0.06] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-[#7dd3fc]" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-white">{req.title}</h3>
                      <p className="text-xs text-[#a6b2cc] leading-relaxed mt-1">{req.detail}</p>
                    </div>
                  </div>
                );
              })}

              {settings.announcement && (
                <div className="mono-glass rounded-2xl p-5 border-[#7dd3fc]/25 space-y-1.5">
                  <p className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.2em] text-[#7dd3fc]">
                    Оголошення
                  </p>
                  <p className="text-xs text-[#e2e9f8] leading-relaxed">{settings.announcement}</p>
                </div>
              )}
            </div>

            {/* Form / Receipt Column */}
            <div className="lg:col-span-8">
              {!settings.recruitmentOpen ? (
                <div className="mono-glass rounded-[1.75rem] p-8 sm:p-12 text-center space-y-4 frost-card-edge">
                  <AlertCircle className="w-9 h-9 text-[#7dd3fc] mx-auto" />
                  <h3 className="font-display text-2xl sm:text-3xl font-bold text-white">
                    Набір тимчасово закрито
                  </h3>
                  <p className="text-sm text-[#a6b2cc] max-w-md mx-auto leading-relaxed">
                    Слідкуйте за новинами у нашому Discord-сервері — ми повідомимо, щойно відкриємо
                    прийом нових заявок.
                  </p>
                </div>
              ) : submittedReceipt ? (
                <div className="mono-glass rounded-[1.75rem] p-8 sm:p-12 frost-card-edge text-center space-y-6">
                  <div className="w-16 h-16 mx-auto rounded-full bg-gradient-to-br from-white to-[#bae6fd] text-[#050814] flex items-center justify-center shadow-[0_0_32px_rgba(125,211,252,0.45)]">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <div className="space-y-2">
                    <p className="font-mono-tabular text-xs uppercase tracking-[0.24em] text-[#7dd3fc]">
                      Заявку надіслано
                    </p>
                    <h3 className="font-display text-3xl sm:text-4xl font-bold chrome-text">
                      Дякуємо, {submittedReceipt.nickname}
                    </h3>
                    <p className="text-sm text-[#a6b2cc] max-w-md mx-auto leading-relaxed">
                      Адміністрація розгляне твою анкету та напише у Discord (
                      {submittedReceipt.discord}).
                    </p>
                  </div>

                  <div className="inline-flex items-center gap-3 rounded-xl border border-[#7dd3fc]/25 bg-[#060914] px-4 py-2.5">
                    <span className="font-mono-tabular text-xs text-white select-all">
                      {submittedReceipt.applicationId}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyReceiptId}
                      className="text-[#a6b2cc] hover:text-[#7dd3fc] cursor-pointer transition-colors"
                      aria-label="Скопіювати ID заявки"
                    >
                      {copiedReceiptId ? (
                        <Check className="w-4 h-4 text-[#7dd3fc]" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setSubmittedReceipt(null)}
                      className="mono-outline-btn px-6 py-3 rounded-xl text-sm font-medium cursor-pointer"
                    >
                      Повернутись до форми
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit}
                  noValidate
                  className="mono-glass rounded-[1.75rem] p-6 sm:p-9 frost-card-edge space-y-6"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                    <div className="space-y-1.5">
                      <label htmlFor="nickname" className="text-xs font-medium text-[#e2e9f8]">
                        Ігровий нікнейм *
                      </label>
                      <input
                        id="nickname"
                        type="text"
                        maxLength={BLUEPRINT_LIMITS.nickname.max}
                        value={form.nickname}
                        onChange={(e) => updateField('nickname', e.target.value)}
                        placeholder="Наприклад: Kirlo_Star"
                        className="mono-input px-4 py-3 text-sm"
                      />
                      {fieldErrors.nickname && (
                        <p className="text-xs text-[#93c5fd]">{fieldErrors.nickname}</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="realName" className="text-xs font-medium text-[#e2e9f8]">
                        Реальне ім’я *
                      </label>
                      <input
                        id="realName"
                        type="text"
                        maxLength={BLUEPRINT_LIMITS.realName.max}
                        value={form.realName}
                        onChange={(e) => updateField('realName', e.target.value)}
                        placeholder="Як до тебе звертатися"
                        className="mono-input px-4 py-3 text-sm"
                      />
                      {fieldErrors.realName && (
                        <p className="text-xs text-[#93c5fd]">{fieldErrors.realName}</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="staticId" className="text-xs font-medium text-[#e2e9f8]">
                        Статичний ID *
                      </label>
                      <input
                        id="staticId"
                        type="text"
                        maxLength={BLUEPRINT_LIMITS.staticId.max}
                        value={form.staticId}
                        onChange={(e) => updateField('staticId', e.target.value)}
                        placeholder="Наприклад: #12345"
                        className="mono-input px-4 py-3 text-sm font-mono-tabular"
                      />
                      {fieldErrors.staticId && (
                        <p className="text-xs text-[#93c5fd]">{fieldErrors.staticId}</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="age" className="text-xs font-medium text-[#e2e9f8]">
                        Вік *
                      </label>
                      <input
                        id="age"
                        type="number"
                        inputMode="numeric"
                        min={BLUEPRINT_LIMITS.age.min}
                        max={BLUEPRINT_LIMITS.age.max}
                        value={form.age}
                        onChange={(e) => updateField('age', e.target.value)}
                        placeholder="Твій вік"
                        className="mono-input px-4 py-3 text-sm font-mono-tabular"
                      />
                      {fieldErrors.age && (
                        <p className="text-xs text-[#93c5fd]">{fieldErrors.age}</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="hoursInGame" className="text-xs font-medium text-[#e2e9f8]">
                        Годин у грі *
                      </label>
                      <input
                        id="hoursInGame"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={BLUEPRINT_LIMITS.hoursInGame.max}
                        value={form.hoursInGame}
                        onChange={(e) => updateField('hoursInGame', e.target.value)}
                        placeholder="Наприклад: 250"
                        className="mono-input px-4 py-3 text-sm font-mono-tabular"
                      />
                      {fieldErrors.hoursInGame && (
                        <p className="text-xs text-[#93c5fd]">{fieldErrors.hoursInGame}</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="discord" className="text-xs font-medium text-[#e2e9f8]">
                        Discord *
                      </label>
                      <input
                        id="discord"
                        type="text"
                        maxLength={BLUEPRINT_LIMITS.discord.max}
                        value={form.discord}
                        onChange={(e) => updateField('discord', e.target.value)}
                        placeholder="username"
                        className="mono-input px-4 py-3 text-sm"
                      />
                      {fieldErrors.discord && (
                        <p className="text-xs text-[#93c5fd]">{fieldErrors.discord}</p>
                      )}
                    </div>
                  </div>

                  {/* Family Directions */}
                  <div className="space-y-2.5">
                    <p className="text-xs font-medium text-[#e2e9f8]">
                      Напрямок у сім’ї (можна обрати обидва) *
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {FAMILY_DIRECTION_OPTIONS.map((opt) => {
                        const Icon = opt.icon;
                        const selected = form.familyDirections.includes(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => toggleDirection(opt.id)}
                            aria-pressed={selected}
                            className={`text-left rounded-xl p-4 border transition-all cursor-pointer active:scale-[0.99] ${
                              selected
                                ? 'bg-gradient-to-br from-[#f8fbff] to-[#dbeafe] text-[#050814] border-white shadow-[0_0_24px_rgba(125,211,252,0.28)]'
                                : 'bg-[#060a16]/85 text-white border-[#bad4ff]/14 hover:border-[#7dd3fc]/42 hover:bg-[#0d1428]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-2 text-sm font-semibold">
                                <Icon className="w-4 h-4" />
                                {opt.title}
                              </span>
                              {selected && <Check className="w-4 h-4" />}
                            </div>
                            <p
                              className={`text-xs mt-1.5 leading-relaxed ${
                                selected ? 'text-[#1e293b]' : 'text-[#a6b2cc]'
                              }`}
                            >
                              {opt.hint}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                    {fieldErrors.familyDirections && (
                      <p className="text-xs text-[#93c5fd]">{fieldErrors.familyDirections}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="rpExperience" className="text-xs font-medium text-[#e2e9f8]">
                      Досвід у GTA 5 RP (необов’язково)
                    </label>
                    <textarea
                      id="rpExperience"
                      rows={2}
                      maxLength={BLUEPRINT_LIMITS.rpExperience.max}
                      value={form.rpExperience}
                      onChange={(e) => updateField('rpExperience', e.target.value)}
                      placeholder="У яких сім’ях чи фракціях грав раніше..."
                      className="mono-input px-4 py-3 text-sm resize-y"
                    />
                  </div>

                  <div className="space-y-2.5">
                    <label htmlFor="whyUs" className="text-xs font-medium text-[#e2e9f8]">
                      Чому хочеш до STAR famQ? *
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {MOTIVATION_CHIPS.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => updateField('whyUs', chip)}
                          className="text-left text-[11px] text-[#a6b2cc] hover:text-[#e0f2fe] border border-[#bad4ff]/14 hover:border-[#7dd3fc]/42 bg-[#060a16]/80 rounded-lg px-3 py-1.5 transition-colors cursor-pointer"
                        >
                          + {chip}
                        </button>
                      ))}
                    </div>
                    <textarea
                      id="whyUs"
                      rows={3}
                      maxLength={BLUEPRINT_LIMITS.whyUs.max}
                      value={form.whyUs}
                      onChange={(e) => updateField('whyUs', e.target.value)}
                      placeholder="Напиши кілька слів про себе та мотивацію..."
                      className="mono-input px-4 py-3 text-sm resize-y"
                    />
                    {fieldErrors.whyUs && (
                      <p className="text-xs text-[#93c5fd]">{fieldErrors.whyUs}</p>
                    )}
                  </div>

                  {submitError && (
                    <div className="rounded-xl border border-[#7dd3fc]/32 bg-[#7dd3fc]/[0.08] px-4 py-3 flex items-start gap-2.5 text-sm text-white">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#7dd3fc]" />
                      <span>{submitError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="mono-cta w-full sm:w-auto px-9 py-4 min-h-[52px] rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>{submitting ? 'Надсилаємо...' : 'Надіслати заявку'}</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </motion.section>
      </main>

      {/* Flagship Minimal Footer */}
      <footer className="relative z-10 border-t border-[#bad4ff]/12 bg-[#04060d]/85 backdrop-blur-xl py-10 pb-[max(2.5rem,env(safe-area-inset-bottom))] mt-8">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 flex flex-col lg:flex-row items-center justify-between gap-6 text-sm text-[#a6b2cc]">
          <div className="flex items-center gap-3">
            <img
              src={STAR_LOGO_SRC}
              alt="STAR famQ"
              draggable={false}
              referrerPolicy="no-referrer"
              className="w-10 h-7 object-contain contrast-125 drop-shadow-[0_0_10px_rgba(125,211,252,0.3)]"
            />
            <span className="font-display text-lg font-bold chrome-text">STAR famQ</span>
            <span aria-hidden="true" className="text-[#4c5b7a]">·</span>
            <span className="font-mono-tabular text-xs text-[#6c7a99]">GTA 5 RP</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2.5 text-xs sm:text-sm">
            <a href="#apply" className="hover:text-[#7dd3fc] transition-colors">
              Подати заявку
            </a>
            <button
              type="button"
              onClick={onOpenMedia}
              className="hover:text-[#7dd3fc] transition-colors cursor-pointer"
            >
              Медіа STAR famQ
            </button>
            <button
              type="button"
              onClick={onOpenPromo}
              className="hover:text-[#7dd3fc] transition-colors cursor-pointer"
            >
              Промокоди
            </button>
            {onOpenDrift && (
              <button
                type="button"
                onClick={onOpenDrift}
                className="hover:text-[#7dd3fc] transition-colors cursor-pointer"
              >
                Зимовий дрифт
              </button>
            )}
            {onOpenAim && (
              <button
                type="button"
                onClick={onOpenAim}
                className="hover:text-[#7dd3fc] transition-colors cursor-pointer"
              >
                Aim Trainer
              </button>
            )}
            <a
              href={discordInvite}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#7dd3fc] transition-colors"
            >
              Discord сім’ї
            </a>
            {onToggleLiteMode && (
              <button
                type="button"
                onClick={onToggleLiteMode}
                className="hover:text-[#7dd3fc] transition-colors cursor-pointer"
              >
                {effectiveLite3D ? '3D: Легкий' : '3D: Повний'}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAdmin}
              aria-label="Вхід в адмін-панель"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl mono-cta text-xs font-semibold cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Адмін-панель</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
