import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Link2,
  Pause,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Tv,
  Video,
} from 'lucide-react';
import {
  AdminUserRecord,
  MediaMemberRecord,
  MediaStreamRecord,
  STREAM_PLATFORMS,
  StreamPlatform,
  TRACKED_PLATFORMS,
  TrackedPlatform,
  TrackedStreamerRecord,
  TrackedStreamerRuntimeStatus,
} from '../../types';
import {
  createMediaStream,
  createTrackedStreamer,
  deleteMediaStream,
  deleteTrackedStreamer,
  fetchTrackedStreamersStatus,
  sendDiscordMediaTestNotification,
  sendTrackedStreamerTestAnnouncement,
  subscribeTrackedStreamers,
  TrackedStreamersMonitorSnapshot,
  triggerTrackedStreamersCheckNow,
  updateTrackedStreamer,
} from '../../services/firestoreService';
import {
  BLUEPRINT_LIMITS,
  detectStreamPlatform,
  formatUkDateTime,
  getTrackedChannelUrl,
  isValidHttpsStreamUrl,
  parsePlatformHandleInput,
} from '../../utils/validation';

interface AdminMediaViewProps {
  currentUserUid: string;
  currentUserEmail: string;
  currentUserDisplayName: string;
  admins: AdminUserRecord[];
  mediaMembers: MediaMemberRecord[];
  mediaStreams: MediaStreamRecord[];
  onOpenMediaPage: () => void;
}

const PLATFORM_BADGE_CLASSES: Record<TrackedPlatform, string> = {
  Twitch: 'border-purple-500/40 bg-purple-500/10 text-purple-200',
  YouTube: 'border-red-500/40 bg-red-500/10 text-red-200',
  Kick: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200',
  TikTok: 'border-pink-500/40 bg-pink-500/10 text-pink-200',
};

function renderStatusBadge(runtime: TrackedStreamerRuntimeStatus | undefined, active: boolean) {
  if (!active) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-zinc-400">
        Пауза
      </span>
    );
  }
  if (!runtime || runtime.status === 'pending') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-zinc-300">
        Очікує перевірки
      </span>
    );
  }
  if (runtime.status === 'live') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-red-500/60 bg-red-500/20 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-red-200">
        <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
        LIVE
      </span>
    );
  }
  if (runtime.status === 'offline') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-zinc-300">
        Офлайн
      </span>
    );
  }
  if (runtime.status === 'blocked') {
    return (
      <span
        title={runtime.error}
        className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-200"
      >
        Обмежено
      </span>
    );
  }
  return (
    <span
      title={runtime.error}
      className="inline-flex items-center gap-1 rounded-md border border-zinc-600 bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-zinc-300"
    >
      Помилка
    </span>
  );
}

export function AdminMediaView({
  currentUserUid,
  currentUserDisplayName,
  mediaStreams,
  onOpenMediaPage,
}: AdminMediaViewProps) {
  // Tracked streamers state (automatic Discord notifications)
  const [trackedStreamers, setTrackedStreamers] = useState<TrackedStreamerRecord[]>([]);
  const [trackedLoading, setTrackedLoading] = useState(true);
  const [monitorSnapshot, setMonitorSnapshot] = useState<TrackedStreamersMonitorSnapshot | null>(
    null
  );
  const [checkingNow, setCheckingNow] = useState(false);
  const [testingGlobal, setTestingGlobal] = useState(false);
  const [testingStreamerId, setTestingStreamerId] = useState<string | null>(null);
  const [checkMessage, setCheckMessage] = useState<string | null>(null);

  const [newPlatform, setNewPlatform] = useState<TrackedPlatform>('Twitch');
  const [newHandleInput, setNewHandleInput] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newPromoCode, setNewPromoCode] = useState('');
  const [trackedError, setTrackedError] = useState<string | null>(null);
  const [trackedSuccess, setTrackedSuccess] = useState<string | null>(null);
  const [savingTracked, setSavingTracked] = useState(false);
  const [confirmDeleteTrackedId, setConfirmDeleteTrackedId] = useState<string | null>(null);

  // Optional manual publish stream section (collapsible)
  const [showManualPublish, setShowManualPublish] = useState(false);
  const [streamerName, setStreamerName] = useState(currentUserDisplayName || 'Kirlo_Star');
  const [platform, setPlatform] = useState<StreamPlatform>('Twitch');
  const [platformManual, setPlatformManual] = useState(false);
  const [title, setTitle] = useState('');
  const [streamUrl, setStreamUrl] = useState('');
  const [contentType, setContentType] = useState<'stream' | 'video'>('stream');
  const [contentTypeManual, setContentTypeManual] = useState(false);
  const [description, setDescription] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [streamError, setStreamError] = useState<string | null>(null);
  const [streamSuccess, setStreamSuccess] = useState<'discord' | 'site' | null>(null);
  const [publishingStream, setPublishingStream] = useState(false);

  const [deletingStreamId, setDeletingStreamId] = useState<string | null>(null);
  const [confirmDeleteStreamId, setConfirmDeleteStreamId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeTrackedStreamers((items) => {
      setTrackedStreamers(items);
      setTrackedLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    let active = true;
    const loadStatus = async () => {
      const snap = await fetchTrackedStreamersStatus();
      if (active && snap) {
        setMonitorSnapshot(snap);
      }
    };
    void loadStatus();
    const timer = setInterval(() => {
      void loadStatus();
    }, 30_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const statusById = useMemo(() => {
    const map = new Map<string, TrackedStreamerRuntimeStatus>();
    for (const s of monitorSnapshot?.statuses || []) {
      map.set(s.id, s);
    }
    return map;
  }, [monitorSnapshot]);

  const handleAddTrackedStreamer = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackedError(null);
    setTrackedSuccess(null);

    const parsed = parsePlatformHandleInput(newPlatform, newHandleInput);
    if ('error' in parsed) {
      setTrackedError(parsed.error);
      return;
    }

    const duplicate = trackedStreamers.some(
      (s) =>
        s.platform === parsed.platform &&
        s.handle.toLowerCase() === parsed.handle.toLowerCase()
    );
    if (duplicate) {
      setTrackedError(`Канал ${parsed.platform} @${parsed.handle} вже додано до списку.`);
      return;
    }

    const displayName = (newDisplayName.trim() || parsed.handle).slice(
      0,
      BLUEPRINT_LIMITS.trackedStreamerDisplayName.max
    );
    if (displayName.length < BLUEPRINT_LIMITS.trackedStreamerDisplayName.min) {
      setTrackedError('Ім’я стрімера має містити мінімум 2 символи.');
      return;
    }

    setSavingTracked(true);
    try {
      await createTrackedStreamer({
        platform: parsed.platform,
        handle: parsed.handle,
        displayName,
        promoCode: newPromoCode.trim(),
        addedByUid: currentUserUid,
      });
      setNewHandleInput('');
      setNewDisplayName('');
      setNewPromoCode('');
      setNewPlatform(parsed.platform);
      setTrackedSuccess(
        `Канал ${parsed.platform} @${parsed.handle} додано! Сервер автоматично перевірить ефір і надішле анонс у Discord.`
      );
    } catch {
      setTrackedError('Не вдалося зберегти стрімера. Перевірте права адміністратора.');
    } finally {
      setSavingTracked(false);
    }
  };

  const handleToggleTrackedActive = async (streamer: TrackedStreamerRecord) => {
    setSavingTracked(true);
    setTrackedError(null);
    try {
      await updateTrackedStreamer({
        streamerId: streamer.id,
        platform: streamer.platform,
        handle: streamer.handle,
        displayName: streamer.displayName,
        promoCode: streamer.promoCode,
        active: !streamer.active,
      });
    } catch {
      setTrackedError('Не вдалося змінити статус відстеження.');
    } finally {
      setSavingTracked(false);
    }
  };

  const handleDeleteTracked = async (streamerId: string) => {
    setSavingTracked(true);
    setTrackedError(null);
    try {
      await deleteTrackedStreamer(streamerId);
      setConfirmDeleteTrackedId(null);
    } catch {
      setTrackedError('Не вдалося видалити стрімера.');
    } finally {
      setSavingTracked(false);
    }
  };

  const handleCheckNow = async () => {
    setCheckingNow(true);
    setCheckMessage(null);
    setTrackedError(null);
    try {
      const result = await triggerTrackedStreamersCheckNow();
      setMonitorSnapshot(result);
      const checked = result.checkedCount ?? 0;
      const notified = result.notifiedCount ?? 0;
      setCheckMessage(
        notified > 0
          ? `Перевірено каналів: ${checked}. Надіслано нових анонсів у Discord: ${notified}!`
          : `Перевірено каналів: ${checked}. Нових запусків ефірів наразі немає.`
      );
    } catch {
      setTrackedError('Не вдалося виконати перевірку прямо зараз. Спробуйте трохи пізніше.');
    } finally {
      setCheckingNow(false);
    }
  };

  const handleSendGlobalTest = async () => {
    setTestingGlobal(true);
    setCheckMessage(null);
    setTrackedError(null);
    try {
      await sendDiscordMediaTestNotification();
      setCheckMessage('Тестовий анонс успішно надіслано у Discord канал MEDIA STAR!');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'MEDIA_WEBHOOK_NOT_CONFIGURED') {
        setTrackedError('Спершу додайте DISCORD_MEDIA_WEBHOOK_URL у панель Secrets.');
      } else {
        setTrackedError('Не вдалося надіслати тестовий анонс у Discord. Перевірте вебхук.');
      }
    } finally {
      setTestingGlobal(false);
    }
  };

  const handleSendStreamerTest = async (streamer: TrackedStreamerRecord) => {
    setTestingStreamerId(streamer.id);
    setCheckMessage(null);
    setTrackedError(null);
    try {
      await sendTrackedStreamerTestAnnouncement({
        platform: streamer.platform,
        handle: streamer.handle,
        displayName: streamer.displayName,
        promoCode: streamer.promoCode,
      });
      setCheckMessage(
        `Тестовий анонс для ${streamer.displayName} (${streamer.platform}) надіслано у Discord!`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'WEBHOOK_NOT_CONFIGURED') {
        setTrackedError('Спершу додайте DISCORD_MEDIA_WEBHOOK_URL у панель Secrets.');
      } else {
        setTrackedError(
          `Не вдалося надіслати тест для ${streamer.displayName}. Перевірте вебхук у Secrets.`
        );
      }
    } finally {
      setTestingStreamerId(null);
    }
  };

  const handleStreamUrlChange = (val: string) => {
    setStreamUrl(val);
    setStreamError(null);
    setStreamSuccess(null);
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
    setStreamError(null);
    setStreamSuccess(null);

    const cleanName = streamerName.trim();
    const cleanTitle = title.trim();
    const cleanUrl = streamUrl.trim();
    const cleanDesc = description.trim();

    if (
      cleanName.length < BLUEPRINT_LIMITS.streamerName.min ||
      cleanName.length > BLUEPRINT_LIMITS.streamerName.max
    ) {
      setStreamError('Вкажіть нікнейм стрімера (2–40 символів).');
      return;
    }

    if (
      cleanTitle.length < BLUEPRINT_LIMITS.streamTitle.min ||
      cleanTitle.length > BLUEPRINT_LIMITS.streamTitle.max
    ) {
      setStreamError('Вкажіть назву трансляції або відео (2–80 символів).');
      return;
    }

    if (!isValidHttpsStreamUrl(cleanUrl)) {
      setStreamError('Посилання має починатися з https:// і вести на коректний сайт.');
      return;
    }

    setPublishingStream(true);
    try {
      const result = await createMediaStream({
        authorUid: currentUserUid,
        streamerName: cleanName,
        platform,
        title: cleanTitle,
        streamUrl: cleanUrl,
        description: cleanDesc,
        promoCode: promoCode.trim(),
        contentType,
      });
      setTitle('');
      setStreamUrl('');
      setDescription('');
      setPlatformManual(false);
      setContentTypeManual(false);
      setStreamSuccess(result.discordDelivered ? 'discord' : 'site');
    } catch {
      setStreamError('Не вдалося опублікувати матеріал. Спробуйте ще раз.');
    } finally {
      setPublishingStream(false);
    }
  };

  const handleDeleteStream = async (streamId: string) => {
    setDeletingStreamId(streamId);
    try {
      await deleteMediaStream(streamId);
      setConfirmDeleteStreamId(null);
    } finally {
      setDeletingStreamId(null);
    }
  };

  const activeCount = trackedStreamers.filter((s) => s.active).length;
  const liveCount = trackedStreamers.filter(
    (s) => s.active && statusById.get(s.id)?.status === 'live'
  ).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-[0.18em] uppercase text-zinc-400">
            Авто-стріми у Discord
          </p>
          <h1 className="mt-1 font-gothic text-3xl sm:text-4xl font-bold chrome-text">
            Відстеження стрімерів
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-zinc-400 max-w-2xl">
            Просто додавайте нікнейми платформ (Twitch, YouTube, Kick, TikTok) або посилання на
            канали — без жодної ролі «Медіа». Коли стрімер запускає ефір, анонс з{' '}
            <span className="font-mono-tabular text-zinc-200">@everyone</span> автоматично летить у
            Discord.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenMediaPage}
          className="chrome-outline-button w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium min-h-[42px] shrink-0 cursor-pointer"
        >
          <Tv className="w-4 h-4" />
          Сторінка Медіа STAR famQ
          <ExternalLink className="w-3.5 h-3.5 opacity-75" />
        </button>
      </div>

      {/* Primary Section: Automatic Stream Tracking */}
      <section className="chrome-surface border border-zinc-800 p-5 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-zinc-800 pb-4">
          <div className="space-y-1">
            <h2 className="font-gothic text-2xl font-bold chrome-text inline-flex items-center gap-2">
              <Radio className="w-5 h-5 text-zinc-200" />
              Канали для авто-перевірки ({activeCount})
            </h2>
            <p className="text-xs text-zinc-400">
              Перевірка кожні{' '}
              <span className="font-mono-tabular text-zinc-200">
                {monitorSnapshot ? Math.max(1, Math.round(monitorSnapshot.pollIntervalSec / 60)) : 2}
              </span>{' '}
              хв.
              {liveCount > 0 ? ` · Зараз в ефірі: ${liveCount}` : ''}
              {monitorSnapshot?.lastPollAt
                ? ` · Остання перевірка: ${formatUkDateTime(new Date(monitorSnapshot.lastPollAt))}`
                : ''}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <button
              type="button"
              disabled={testingGlobal}
              onClick={() => void handleSendGlobalTest()}
              className="chrome-button w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold min-h-[40px] disabled:opacity-50 cursor-pointer"
            >
              <Send className={`w-3.5 h-3.5 ${testingGlobal ? 'animate-pulse' : ''}`} />
              {testingGlobal ? 'Надсилаємо...' : 'Тест анонсу у Discord'}
            </button>

            <button
              type="button"
              disabled={checkingNow || trackedStreamers.length === 0}
              onClick={() => void handleCheckNow()}
              className="chrome-outline-button w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold min-h-[40px] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checkingNow ? 'animate-spin' : ''}`} />
              {checkingNow ? 'Перевіряємо...' : 'Перевірити зараз'}
            </button>
          </div>
        </div>

        {monitorSnapshot && !monitorSnapshot.webhookConfigured && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-100">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Секрет <span className="font-mono-tabular font-semibold">DISCORD_MEDIA_WEBHOOK_URL</span>{' '}
              не налаштований — статуси перевіряються на сайті, але повідомлення у Discord не
              відправлятимуться.
            </span>
          </div>
        )}

        <form
          onSubmit={handleAddTrackedStreamer}
          className="bg-[#070709] border border-zinc-800 p-4 space-y-4"
        >
          {trackedError && (
            <div className="flex items-start gap-2 rounded-xl border border-zinc-600 bg-zinc-900/90 p-3 text-xs text-zinc-100">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{trackedError}</span>
            </div>
          )}

          {trackedSuccess && (
            <div className="flex items-start gap-2 rounded-xl border border-zinc-600 bg-white/[0.06] p-3 text-xs text-white">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{trackedSuccess}</span>
            </div>
          )}

          {checkMessage && (
            <div className="flex items-start gap-2 rounded-xl border border-zinc-600 bg-white/[0.06] p-3 text-xs text-white">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{checkMessage}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <select
              value={newPlatform}
              onChange={(e) => setNewPlatform(e.target.value as TrackedPlatform)}
              className="rounded-xl bg-[#050506] border border-zinc-800 focus:border-zinc-300 focus:outline-none px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm text-zinc-100"
            >
              {TRACKED_PLATFORMS.map((p) => (
                <option key={p} value={p} className="bg-[#09090b] text-white">
                  {p}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={newHandleInput}
              onChange={(e) => {
                setNewHandleInput(e.target.value);
                setTrackedError(null);
              }}
              placeholder="Нікнейм або посилання на канал"
              className="lg:col-span-2 rounded-xl bg-[#050506] border border-zinc-800 focus:border-zinc-300 focus:outline-none px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm text-zinc-100 placeholder:text-zinc-600"
            />

            <input
              type="text"
              value={newDisplayName}
              maxLength={BLUEPRINT_LIMITS.trackedStreamerDisplayName.max}
              onChange={(e) => setNewDisplayName(e.target.value)}
              placeholder="Ім’я (необов’язково)"
              className="rounded-xl bg-[#050506] border border-zinc-800 focus:border-zinc-300 focus:outline-none px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm text-zinc-100 placeholder:text-zinc-600"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <input
              type="text"
              value={newPromoCode}
              maxLength={BLUEPRINT_LIMITS.promoCode.max}
              onChange={(e) => setNewPromoCode(e.target.value)}
              placeholder="Промокод стрімера (необов’язково)"
              className="sm:w-64 rounded-xl bg-[#050506] border border-zinc-800 focus:border-zinc-300 focus:outline-none px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm text-zinc-100 placeholder:text-zinc-600"
            />

            <button
              type="submit"
              disabled={savingTracked}
              className="chrome-button w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold disabled:opacity-50 min-h-[44px] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {savingTracked ? 'Збереження...' : 'Додати канал'}
            </button>
          </div>
        </form>

        {/* Tracked Streamers List */}
        <div className="divide-y divide-zinc-800/80 border border-zinc-800 bg-[#070709]">
          {trackedLoading ? (
            <div className="p-6 text-center text-sm text-zinc-400">Завантаження списку...</div>
          ) : trackedStreamers.length === 0 ? (
            <div className="p-6 text-center text-sm text-zinc-400 space-y-1">
              <p>Поки що жодного каналу не додано.</p>
              <p className="text-xs text-zinc-500">
                Введіть нікнейм (наприклад, <span className="font-mono-tabular">kirlo_star</span>) або
                вставте посилання на канал вище.
              </p>
            </div>
          ) : (
            trackedStreamers.map((streamer) => {
              const runtime = statusById.get(streamer.id);
              const channelUrl =
                runtime?.status === 'live' && runtime.streamUrl
                  ? runtime.streamUrl
                  : getTrackedChannelUrl(streamer.platform, streamer.handle);
              return (
                <div
                  key={streamer.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${PLATFORM_BADGE_CLASSES[streamer.platform]}`}
                      >
                        {streamer.platform}
                      </span>
                      <span className="font-semibold text-zinc-100 break-words">
                        {streamer.displayName}
                      </span>
                      <span className="text-xs font-mono-tabular text-zinc-400">
                        @{streamer.handle}
                      </span>
                      {renderStatusBadge(runtime, streamer.active)}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
                      {streamer.promoCode && (
                        <span>
                          Промокод:{' '}
                          <span className="font-mono-tabular text-zinc-200">
                            {streamer.promoCode}
                          </span>
                        </span>
                      )}
                      {runtime?.status === 'live' && runtime.title && (
                        <span className="text-zinc-200 truncate max-w-md">{runtime.title}</span>
                      )}
                      {runtime?.error && runtime.status !== 'live' && (
                        <span className="text-amber-300/90">{runtime.error}</span>
                      )}
                      {runtime?.lastNotifiedAt && (
                        <span className="text-zinc-500">
                          Анонс у Discord: {formatUkDateTime(new Date(runtime.lastNotifiedAt))}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={testingStreamerId === streamer.id}
                      onClick={() => void handleSendStreamerTest(streamer)}
                      className="chrome-outline-button inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium min-h-[36px] disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                      {testingStreamerId === streamer.id ? '...' : 'Тест'}
                    </button>

                    <a
                      href={channelUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="chrome-outline-button inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium min-h-[36px]"
                    >
                      Канал
                      <ExternalLink className="w-3 h-3" />
                    </a>

                    <button
                      type="button"
                      disabled={savingTracked}
                      onClick={() => void handleToggleTrackedActive(streamer)}
                      className="chrome-outline-button inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium min-h-[36px] cursor-pointer"
                    >
                      {streamer.active ? (
                        <>
                          <Pause className="w-3.5 h-3.5" /> Пауза
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" /> Увімкнути
                        </>
                      )}
                    </button>

                    {confirmDeleteTrackedId === streamer.id ? (
                      <button
                        type="button"
                        disabled={savingTracked}
                        onClick={() => void handleDeleteTracked(streamer.id)}
                        className="chrome-button px-3 py-1.5 text-xs font-bold min-h-[36px] cursor-pointer"
                      >
                        Підтвердити
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={savingTracked}
                        onClick={() => setConfirmDeleteTrackedId(streamer.id)}
                        aria-label={`Видалити канал ${streamer.displayName}`}
                        className="border border-zinc-800 bg-zinc-950 hover:border-zinc-500 text-zinc-400 hover:text-white p-2 min-h-[36px] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <p className="text-[11px] text-zinc-500 leading-relaxed">
          Підказка: Twitch та YouTube перевіряються стабільно без ключів. Kick і TikTok іноді
          обмежують автоматичні запити з серверних IP — у такому разі статус відображається як
          «Обмежено», без хибних сповіщень.
        </p>
      </section>

      {/* Collapsible Manual Publish Stream Form */}
      <section className="chrome-surface border border-zinc-800 p-5 sm:p-7 space-y-4">
        <button
          type="button"
          onClick={() => setShowManualPublish((prev) => !prev)}
          className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div>
            <h2 className="font-gothic text-2xl font-bold chrome-text">
              Опублікувати стрім або відео вручну
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Для разових анонсів, відео-хайлайтів або якщо платформа тимчасово обмежила
              авто-перевірку.
            </p>
          </div>
          <span className="shrink-0 p-2 rounded-lg border border-zinc-800 bg-[#070709] text-zinc-300">
            {showManualPublish ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </span>
        </button>

        {showManualPublish && (
          <form onSubmit={handlePublishStream} className="space-y-4 pt-3 border-t border-zinc-800">
            {streamError && (
              <div className="flex items-start gap-2 rounded-xl border border-zinc-600 bg-zinc-900/90 p-3 text-xs text-zinc-100">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{streamError}</span>
              </div>
            )}

            {streamSuccess && (
              <div className="flex items-center gap-2 rounded-xl border border-zinc-600 bg-white/[0.06] p-3 text-xs text-white">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {streamSuccess === 'discord'
                    ? 'Опубліковано на сторінці Медіа та надіслано анонс з @everyone у Discord!'
                    : 'Опубліковано на сторінці Медіа STAR famQ! (Для авто-анонсу в Discord налаштуйте DISCORD_MEDIA_WEBHOOK_URL)'}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-zinc-400 mr-1">Формат:</span>
              <button
                type="button"
                onClick={() => {
                  setContentType('stream');
                  setContentTypeManual(true);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold min-h-[34px] cursor-pointer ${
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
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold min-h-[34px] cursor-pointer ${
                  contentType === 'video'
                    ? 'chrome-button'
                    : 'chrome-outline-button text-zinc-300'
                }`}
              >
                Відео / Хайлайт
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={streamerName}
                maxLength={BLUEPRINT_LIMITS.streamerName.max}
                onChange={(e) => setStreamerName(e.target.value)}
                placeholder="Нікнейм стрімера"
                className="rounded-xl bg-[#050506] border border-zinc-800 focus:border-zinc-300 focus:outline-none px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm text-zinc-100 placeholder:text-zinc-600"
              />
              <select
                value={platform}
                onChange={(e) => {
                  setPlatformManual(true);
                  setPlatform(e.target.value as StreamPlatform);
                }}
                className="rounded-xl bg-[#050506] border border-zinc-800 focus:border-zinc-300 focus:outline-none px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm text-zinc-100"
              >
                {STREAM_PLATFORMS.map((p) => (
                  <option key={p} value={p} className="bg-[#09090b] text-white">
                    {p}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={title}
                maxLength={BLUEPRINT_LIMITS.streamTitle.max}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Назва трансляції"
                className="rounded-xl bg-[#050506] border border-zinc-800 focus:border-zinc-300 focus:outline-none px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm text-zinc-100 placeholder:text-zinc-600"
              />
            </div>

            <div className="relative">
              <Link2 className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="url"
                value={streamUrl}
                maxLength={BLUEPRINT_LIMITS.streamUrl.max}
                onChange={(e) => handleStreamUrlChange(e.target.value)}
                placeholder="https://www.twitch.tv/..."
                className="w-full rounded-xl bg-[#050506] border border-zinc-800 focus:border-zinc-300 focus:outline-none pl-10 pr-3.5 py-2.5 min-h-[44px] text-base sm:text-sm text-zinc-100 placeholder:text-zinc-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={description}
                maxLength={BLUEPRINT_LIMITS.streamDescription.max}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Короткий опис ефіру (необов’язково)"
                className="sm:col-span-2 rounded-xl bg-[#050506] border border-zinc-800 focus:border-zinc-300 focus:outline-none px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm text-zinc-100 placeholder:text-zinc-600"
              />
              <input
                type="text"
                value={promoCode}
                maxLength={BLUEPRINT_LIMITS.promoCode.max}
                onChange={(e) => setPromoCode(e.target.value)}
                placeholder="Промокод стрімера (напр. STAR)"
                className="rounded-xl bg-[#050506] border border-zinc-800 focus:border-zinc-300 focus:outline-none px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm text-zinc-100 placeholder:text-zinc-600"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={publishingStream}
                className="chrome-button w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold disabled:opacity-50 min-h-[44px] cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                {publishingStream ? 'Публікація...' : 'Опублікувати стрім'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Active Streams Moderation */}
      {mediaStreams.length > 0 && (
        <section className="chrome-surface border border-zinc-800 p-5 sm:p-7 space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-zinc-800 pb-4">
            <h2 className="font-gothic text-2xl font-bold chrome-text">
              Вручну опубліковані стріми ({mediaStreams.length})
            </h2>
          </div>

          <div className="divide-y divide-zinc-800/80 border border-zinc-800 bg-[#070709]">
            {mediaStreams.map((stream) => (
              <div
                key={stream.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-mono-tabular px-2 py-0.5 border border-zinc-700 bg-zinc-900 text-zinc-200">
                      <Video className="w-3 h-3" />
                      {stream.platform}
                    </span>
                    <span className="font-semibold text-zinc-100 break-words">{stream.title}</span>
                  </div>
                  <p className="text-xs text-zinc-400 truncate">
                    Стрімер: <span className="text-zinc-200">{stream.streamerName}</span> ·{' '}
                    {formatUkDateTime(stream.createdAt)}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {stream.streamUrl.startsWith('https://') && (
                    <a
                      href={stream.streamUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="chrome-outline-button inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium min-h-[36px]"
                    >
                      Відкрити
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}

                  {confirmDeleteStreamId === stream.id ? (
                    <button
                      type="button"
                      disabled={deletingStreamId === stream.id}
                      onClick={() => handleDeleteStream(stream.id)}
                      className="chrome-button px-3 py-1.5 text-xs font-bold min-h-[36px] cursor-pointer"
                    >
                      {deletingStreamId === stream.id ? '...' : 'Підтвердити'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteStreamId(stream.id)}
                      aria-label={`Видалити стрім ${stream.title}`}
                      className="border border-zinc-800 bg-zinc-950 hover:border-zinc-500 text-zinc-400 hover:text-white p-2 min-h-[36px] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
